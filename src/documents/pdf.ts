import { normalizeArxiv, normalizeDoi, uniqueNonEmpty } from "../search/identity.ts";
import { retrievalTokens } from "../evidence/retrieval.ts";
import { type DocumentPage, type PaperIdentityInput, type ParsedDocument } from "../types.ts";

export function normalizeEvidenceText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function evidenceTokens(text: string): string[] {
  const ascii = text.toLowerCase().match(/[a-z0-9][a-z0-9_-]{2,}/g) || [];
  const cjk = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  return [...new Set([...ascii, ...cjk])].filter((token) => token.length >= 2);
}

export async function parsePdfDocument(filePath: string): Promise<ParsedDocument> {
  const { readFile } = await import("fs/promises");
  const { createHash } = await import("crypto");
  const buffer = await readFile(filePath);
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error(`SOURCE_PDF_INVALID: ${filePath} is not a PDF file`);
  }

  const module: any = await import("pdf-parse");
  const pdfParse = module.default || module;
  const pages: DocumentPage[] = [];
  let pageNumber = 0;
  const result = await pdfParse(buffer, {
    pagerender: async (pageData: any) => {
      pageNumber += 1;
      const content = await pageData.getTextContent({
        normalizeWhitespace: true,
        disableCombineTextItems: false,
      });
      const text = normalizeEvidenceText(
        (content.items || []).map((item: any) => item.str || "").join(" ")
      );
      pages.push({ page_number: pageNumber, text });
      return text;
    },
  });

  if (!pages.length && result?.text) {
    pages.push({ page_number: 1, text: normalizeEvidenceText(result.text) });
  }
  const usefulChars = pages.reduce((sum, page) => sum + page.text.length, 0);
  if (usefulChars < 200) {
    throw new Error(`SOURCE_PDF_TEXT_UNAVAILABLE: extracted only ${usefulChars} characters; OCR may be required`);
  }
  return {
    file_path: filePath,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    page_count: Number(result?.numpages || pages.length),
    pages,
  };
}

export function extractDocumentDois(text: string): string[] {
  return uniqueNonEmpty(
    [...text.matchAll(/10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi)]
      .map((match) => normalizeDoi(match[0])),
  );
}

export function extractDocumentArxivIds(text: string): string[] {
  return uniqueNonEmpty(
    [...text.matchAll(/(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?/gi)]
      .map((match) => normalizeArxiv(match[1])),
  );
}

export function expectedTitleCoverage(expectedTitle: string, documentText: string): number {
  const expectedTokens = [...new Set(retrievalTokens(expectedTitle).filter((token) => token.length >= 3))];
  if (!expectedTokens.length) return 1;
  const documentTokens = new Set(retrievalTokens(documentText));
  return expectedTokens.filter((token) => documentTokens.has(token)).length / expectedTokens.length;
}

export function validateDownloadedDocumentIdentity(
  document: ParsedDocument,
  expected: PaperIdentityInput,
): { valid: boolean; reason: string } {
  const frontMatter = document.pages.slice(0, 2).map((page) => page.text).join("\n");
  const expectedDoi = normalizeDoi(expected.doi);
  const expectedArxiv = normalizeArxiv(expected.arxiv_id || expected.doi);
  const foundDois = extractDocumentDois(frontMatter);
  const foundArxivIds = extractDocumentArxivIds(frontMatter);

  if (expectedDoi && foundDois.length > 0 && !foundDois.includes(expectedDoi)) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected DOI ${expectedDoi}, PDF front matter contains ${foundDois.join(", ")}`,
    };
  }
  if (expectedArxiv && foundArxivIds.length > 0 && !foundArxivIds.includes(expectedArxiv)) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected arXiv ${expectedArxiv}, PDF front matter contains ${foundArxivIds.join(", ")}`,
    };
  }

  const expectedTitle = String(expected.title || "").trim();
  const titleCoverage = expectedTitle ? expectedTitleCoverage(expectedTitle, frontMatter) : 1;
  const identifierMatched = Boolean(
    (expectedDoi && foundDois.includes(expectedDoi))
    || (expectedArxiv && foundArxivIds.includes(expectedArxiv))
  );
  if (expectedTitle && titleCoverage < 0.58 && !identifierMatched) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected title "${expectedTitle}" has only ${(titleCoverage * 100).toFixed(0)}% token coverage in the PDF front matter`,
    };
  }
  return {
    valid: true,
    reason: `Identity verified by ${identifierMatched ? "identifier and title" : "front-matter title"} (${(titleCoverage * 100).toFixed(0)}% title coverage)`,
  };
}

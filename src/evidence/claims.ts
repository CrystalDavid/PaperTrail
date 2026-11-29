import { callLLM } from "./model.ts";
import { expectedTitleCoverage, extractDocumentArxivIds, extractDocumentDois } from "../documents/pdf.ts";
import {
  extractArxivId,
  extractDOI,
  extractTitle,
  normalizeArxiv,
  normalizeDoi,
  normalizeTitleForMatch,
  titleSimilarity,
} from "../search/identity.ts";
import {
  type Citation,
  type CitationSourceType,
  type EvidenceSession,
  type VerificationVerdict,
} from "../types.ts";

function extractNumericDetails(text: string): string[] {
  return [...text.matchAll(/(?<![\p{L}\d.])\d+(?:,\d{3})*(?:\.\d+)?(?:\s*%(?!\d)|(?![\d.]))/gu)]
    .map((match) => match[0].replace(/[,\s]/g, "").toLowerCase());
}

export function applyDeterministicEvidenceRules(
  claim: string,
  citedSource: string,
  paperAbstract: string,
  paperTitle: string,
  result: { verdict: VerificationVerdict; reason: string; confidence: number }
): { verdict: VerificationVerdict; reason: string; confidence: number } {
  const claimLower = claim.toLowerCase();
  const sourceLower = `${citedSource}\n${paperTitle}\n${paperAbstract}`.toLowerCase();
  const claimNumbers = extractNumericDetails(claim);
  const sourceNumbers = new Set(extractNumericDetails(sourceLower));
  const missingNumbers = [...new Set(claimNumbers)]
    .filter((number) => !sourceNumbers.has(number));

  const unsupportedStrength = /(outperform|state[- ]of[- ]the[- ]art|sota|prove|guarantee|significant|substantial|大幅|显著|证明|保证|必然|性能预期|优于)/i;

  if (result.verdict === "GREEN" && unsupportedStrength.test(claim) && !unsupportedStrength.test(sourceLower)) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: possible Overclaim. The claim uses strong performance/proof language that is not directly present in the available source text. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.6),
    };
  }

  if (result.verdict === "GREEN" && missingNumbers.length > 0) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: exact numeric details were not found in the audited full-text evidence (${missingNumbers.join(", ")}). The source may support a weaker qualitative version only. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.65),
    };
  }

  if (result.verdict === "GREEN" && /new idea|proposed|we propose|我提出|新的研究|科研 idea/i.test(claimLower)) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: new research ideas can be supported by prior work only indirectly unless the exact idea has been tested in the cited source. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.6),
    };
  }

  return result;
}
function normalizeClaimForReplacement(claim: string): string {
  return claim
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateCitationReplacement(original: Citation, replacement: Citation): string | null {
  if (original.source_type !== replacement.source_type) {
    return "source_type cannot change";
  }
  if (normalizeClaimForReplacement(original.claim) !== normalizeClaimForReplacement(replacement.claim)) {
    return "claim text cannot change";
  }

  const originalDoi = extractDOI(`${original.cited_source} ${original.source_url || ""}`)?.toLowerCase();
  const replacementDoi = extractDOI(`${replacement.cited_source} ${replacement.source_url || ""}`)?.toLowerCase();
  if (originalDoi && replacementDoi && originalDoi !== replacementDoi) {
    return "DOI identifies a different paper";
  }

  const originalArxiv = extractArxivId(`${original.cited_source} ${original.source_url || ""}`)?.toLowerCase();
  const replacementArxiv = extractArxivId(`${replacement.cited_source} ${replacement.source_url || ""}`)?.toLowerCase();
  if (originalArxiv && replacementArxiv && originalArxiv !== replacementArxiv) {
    return "arXiv ID identifies a different paper";
  }

  const originalTitle = extractTitle(original.cited_source);
  const replacementTitle = extractTitle(replacement.cited_source);
  if (
    originalTitle
    && replacementTitle
    && titleSimilarity(originalTitle, replacementTitle) < 0.72
  ) {
    return "title identifies a different paper";
  }

  return null;
}
export function classifyErrorType(reason: string): string {
  const lowerReason = reason.toLowerCase();

  // 1. Unsupported Claim: no material supports the conclusion
  if (lowerReason.includes("abstract not available") ||
      lowerReason.includes("cannot confirm") ||
      lowerReason.includes("no content") ||
      lowerReason.includes("llm verification failed")) {
    return "Unsupported Claim";
  }

  // 2. Contradiction: conclusion conflicts with material
  if (lowerReason.includes("contradict") ||
      lowerReason.includes("opposite") ||
      lowerReason.includes("conflicts with") ||
      lowerReason.includes("does not support")) {
    return "Contradiction";
  }

  // 3. Overclaim: material supports weaker conclusion
  if (lowerReason.includes("abstract only") ||
      lowerReason.includes("lacks sufficient detail") ||
      lowerReason.includes("cannot be fully verified") ||
      lowerReason.includes("likely accurate for the full paper") ||
      lowerReason.includes("does not explicitly")) {
    return "Overclaim";
  }

  // 4. Mis-citation: related but doesn't support specific conclusion
  if (lowerReason.includes("relevant") ||
      lowerReason.includes("related") ||
      lowerReason.includes("does not specifically") ||
      lowerReason.includes("general claim")) {
    return "Mis-citation";
  }

  // Default: Unsupported Claim
  return "Unsupported Claim";
}

export function citationContainsMultiplePapers(citedSource: string): boolean {
  const dois = new Set(
    [...citedSource.matchAll(/10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi)]
      .map((match) => normalizeDoi(match[0]))
      .filter(Boolean),
  );
  const arxivIds = new Set(
    [...citedSource.matchAll(/(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/)(\d{4}\.\d{4,5})(?:v\d+)?/gi)]
      .map((match) => normalizeArxiv(match[1]))
      .filter(Boolean),
  );
  const quotedTitles = [...citedSource.matchAll(/["“](.{12,220}?)[”"]/g)]
    .map((match) => normalizeTitleForMatch(match[1]))
    .filter(Boolean);
  return dois.size > 1
    || arxivIds.size > 1
    || new Set(quotedTitles).size > 1
    || /;\s*[^;]{8,}\b(?:19|20)\d{2}\b/.test(citedSource);
}

function deterministicAtomicClaimFallback(claim: string): string[] {
  const sentencePieces = claim
    .split(/(?<=[。！？.!?;；])\s+|[;；]+/u)
    .map((piece) => piece.trim().replace(/[。；;]+$/, ""))
    .filter((piece) => piece.length >= 8);
  if (sentencePieces.length > 1) return sentencePieces;

  const subject = claim.match(/^(.{1,48}?)(?=使用|采用|提出|通过|利用|将|在|证明|表明|报告|显示|构造|实现)/u)?.[1]?.trim();
  const conjunctionPieces = claim
    .split(/(?:，|,)?\s*(?:并且|并在|并通过|并利用|并将|同时|此外|而且|以及|且还|因此|从而| and | while | whereas | therefore | thereby )/iu)
    .map((piece) => piece.trim().replace(/[。；;]+$/, ""))
    .filter((piece) => piece.length >= 6)
    .map((piece, index) => (
      index > 0 && subject && !piece.startsWith(subject)
        ? `${subject}${piece}`
        : piece
    ));
  return conjunctionPieces.length > 1 ? conjunctionPieces : [claim.trim()];
}

export async function splitAtomicClaims(claim: string): Promise<string[]> {
  const normalized = claim.trim();
  const likelyCompound = normalized.length > 90
    || /[;；。]\s*\S{8,}/u.test(normalized)
    || /(?:并且|并在|并通过|并利用|并将|同时|此外|而且|以及|且还|因此|从而|并可| and | while | whereas | therefore | thereby )/iu.test(normalized)
    || /[，,]\s*\S{8,}(?:可以|能够|导致|提高|降低|支持|证明|表明|shows?|improves?|reduces?|causes?|supports?)/iu.test(normalized);
  if (!likelyCompound) return [normalized];
  try {
    const response = await callLLM(`Split the following scientific statement into minimal atomic claims.
Each output claim must contain exactly one independently verifiable proposition.
Preserve names, numbers, qualifiers, negations, and causal direction.
Do not add facts and do not rewrite one proposition into several stylistic variants.
Return JSON only: {"claims":["...", "..."]}.

Statement: ${normalized}`, 0);
    const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
    if (!match) return deterministicAtomicClaimFallback(normalized);
    const parsed = JSON.parse(match[0]);
    const claims: string[] = Array.isArray(parsed.claims)
      ? parsed.claims.map((item: any) => String(item).trim()).filter((item: string) => item.length >= 8)
      : [];
    if (claims.length > 1) return [...new Set(claims)].slice(0, 8);
    return deterministicAtomicClaimFallback(normalized);
  } catch {
    return deterministicAtomicClaimFallback(normalized);
  }
}

export function normalizePageHints(value: unknown, context = ""): number[] {
  const explicit = Array.isArray(value)
    ? value.map(Number).filter((page) => Number.isInteger(page) && page > 0)
    : [];
  const contextual = [...context.matchAll(/(?:page|pages|p\.|第)\s*(\d{1,4})/gi)]
    .map((match) => Number(match[1]))
    .filter((page) => Number.isInteger(page) && page > 0);
  return [...new Set([...explicit, ...contextual])].slice(0, 12);
}

export function resolveCitationSourceType(
  requestedType: CitationSourceType,
  citedSource: string,
  session: EvidenceSession,
): { source_type: CitationSourceType; corrected: boolean; reason?: string } {
  if (requestedType !== "uploaded_pdf" || !session.source_document) {
    return { source_type: requestedType, corrected: false };
  }
  const sourceFrontMatter = session.source_document.pages.slice(0, 2).map((page) => page.text).join("\n");
  const sourceIdentityText = `${session.source_paper}\n${sourceFrontMatter}`;
  const citedDoi = normalizeDoi(extractDOI(citedSource) || undefined);
  const citedArxiv = normalizeArxiv(extractArxivId(citedSource) || undefined);
  const sourceDois = extractDocumentDois(sourceIdentityText);
  const sourceArxivIds = extractDocumentArxivIds(sourceIdentityText);
  if (citedDoi && sourceDois.length > 0 && !sourceDois.includes(citedDoi)) {
    return {
      source_type: "external_literature",
      corrected: true,
      reason: `source_type corrected: cited DOI ${citedDoi} differs from uploaded PDF identity`,
    };
  }
  if (citedArxiv && sourceArxivIds.length > 0 && !sourceArxivIds.includes(citedArxiv)) {
    return {
      source_type: "external_literature",
      corrected: true,
      reason: `source_type corrected: cited arXiv ${citedArxiv} differs from uploaded PDF identity`,
    };
  }
  const quotedTitle = citedSource.match(/["“](.{12,220}?)[”"]/)?.[1]?.trim();
  const standaloneTitle = !/[;,；]/.test(citedSource)
    && !/(?:19|20)\d{2}|https?:\/\/|doi:|arxiv:/i.test(citedSource)
    && citedSource.trim().length >= 12
      ? citedSource.trim()
      : undefined;
  const citedTitle = quotedTitle
    || standaloneTitle
    || extractTitle(citedSource)?.trim();
  if (citedTitle) {
    const declaredSourceTitle = String(session.source_paper || "").trim();
    const declaredLooksLikeTitle = declaredSourceTitle.length >= 12
      && !/[\\/]/.test(declaredSourceTitle)
      && !/\.pdf$/i.test(declaredSourceTitle);
    if (declaredLooksLikeTitle && titleSimilarity(citedTitle, declaredSourceTitle) < 0.55) {
      return {
        source_type: "external_literature",
        corrected: true,
        reason: `source_type corrected: cited title differs from declared uploaded-paper title`,
      };
    }
    const coverage = expectedTitleCoverage(citedTitle, sourceFrontMatter);
    if (coverage < 0.58) {
      return {
        source_type: "external_literature",
        corrected: true,
        reason: `source_type corrected: cited title has only ${(coverage * 100).toFixed(0)}% coverage in uploaded PDF front matter`,
      };
    }
  }
  return { source_type: requestedType, corrected: false };
}

import { applyDeterministicEvidenceRules } from "./claims.ts";
import { callLLM } from "./model.ts";
import { normalizeEvidenceText } from "../documents/pdf.ts";
import { stableTextHash } from "../search/identity.ts";
import { type EvidenceExcerpt, type ParsedDocument, type VerificationVerdict } from "../types.ts";

export interface RetrievalHints {
  page_hint?: number[];
  section_hint?: string;
}

interface DocumentChunk {
  chunk_id: string;
  page_number: number;
  text: string;
  tokens: string[];
}

export function retrievalTokens(text: string): string[] {
  const normalized = normalizeEvidenceText(text).toLowerCase();
  const words = normalized.match(/[a-z0-9][a-z0-9_.-]{1,}/g) || [];
  const cjkRuns = normalized.match(/[\u4e00-\u9fff]{2,}/g) || [];
  const cjkNgrams = cjkRuns.flatMap((run) => {
    const grams: string[] = [];
    for (let size = 2; size <= 3; size += 1) {
      for (let index = 0; index <= run.length - size; index += 1) {
        grams.push(run.slice(index, index + size));
      }
    }
    return grams;
  });
  return [...words, ...cjkNgrams];
}

function buildDocumentChunks(document: ParsedDocument): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  const targetLength = 1400;
  const overlap = 280;
  for (const page of document.pages) {
    const text = normalizeEvidenceText(page.text);
    if (!text) continue;
    if (text.length <= targetLength) {
      chunks.push({
        chunk_id: `${page.page_number}:0`,
        page_number: page.page_number,
        text,
        tokens: retrievalTokens(text),
      });
      continue;
    }
    let start = 0;
    let chunkIndex = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + targetLength);
      if (end < text.length) {
        const boundary = Math.max(
          text.lastIndexOf(". ", end),
          text.lastIndexOf("。", end),
          text.lastIndexOf("; ", end),
          text.lastIndexOf("；", end),
        );
        if (boundary > start + 700) end = boundary + 1;
      }
      const chunkText = text.slice(start, end).trim();
      if (chunkText) {
        chunks.push({
          chunk_id: `${page.page_number}:${chunkIndex}`,
          page_number: page.page_number,
          text: chunkText,
          tokens: retrievalTokens(chunkText),
        });
      }
      if (end >= text.length) break;
      start = Math.max(start + 1, end - overlap);
      chunkIndex += 1;
    }
  }
  return chunks;
}

function bm25Scores(chunks: DocumentChunk[], queryTokens: string[]): Map<string, number> {
  const scores = new Map<string, number>();
  if (!chunks.length || !queryTokens.length) return scores;
  const uniqueQuery = [...new Set(queryTokens)];
  const averageLength = chunks.reduce((sum, chunk) => sum + chunk.tokens.length, 0) / chunks.length || 1;
  const documentFrequency = new Map<string, number>();
  for (const token of uniqueQuery) {
    documentFrequency.set(token, chunks.filter((chunk) => chunk.tokens.includes(token)).length);
  }
  const k1 = 1.5;
  const b = 0.75;
  for (const chunk of chunks) {
    const frequencies = new Map<string, number>();
    for (const token of chunk.tokens) frequencies.set(token, (frequencies.get(token) || 0) + 1);
    let score = 0;
    for (const token of uniqueQuery) {
      const tf = frequencies.get(token) || 0;
      if (!tf) continue;
      const df = documentFrequency.get(token) || 0;
      const idf = Math.log(1 + (chunks.length - df + 0.5) / (df + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * chunk.tokens.length / averageLength)));
    }
    if (score > 0) scores.set(chunk.chunk_id, score);
  }
  return scores;
}

function hashedVector(tokens: string[], dimensions = 384): Float64Array {
  const vector = new Float64Array(dimensions);
  for (const token of tokens) {
    const hash = Number.parseInt(stableTextHash(token), 16) >>> 0;
    const index = hash % dimensions;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vector[index] += sign * (1 + Math.min(token.length, 12) / 12);
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  for (let index = 0; index < vector.length; index += 1) vector[index] /= norm;
  return vector;
}

function cosineSimilarity(left: Float64Array, right: Float64Array): number {
  let score = 0;
  for (let index = 0; index < left.length; index += 1) score += left[index] * right[index];
  return score;
}

async function expandClaimForRetrieval(claim: string, sectionHint?: string): Promise<string[]> {
  try {
    const response = await callLLM(`Expand this scientific claim into retrieval concepts for full-text search.
Return JSON only: {"terms":["short term", "..."]}.
Include synonyms, abbreviations, method names, variables, and likely wording in the source paper.
Do not add claims or facts.

Claim: ${claim}
Section hint: ${sectionHint || "N/A"}`, 0);
    const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed.terms)
      ? parsed.terms.map((term: any) => String(term).trim()).filter(Boolean).slice(0, 24)
      : [];
  } catch {
    return [];
  }
}

async function findEvidenceExcerpts(
  document: ParsedDocument,
  claim: string,
  hints: RetrievalHints = {},
  limit = 12,
): Promise<EvidenceExcerpt[]> {
  const chunks = buildDocumentChunks(document);
  if (!chunks.length) return [];
  const expandedTerms = await expandClaimForRetrieval(claim, hints.section_hint);
  const queryText = [claim, hints.section_hint, ...expandedTerms].filter(Boolean).join(" ");
  const queryTokens = retrievalTokens(queryText);
  const claimTokens = retrievalTokens(claim);
  const numericTokens = [...new Set(
    [...claim.matchAll(/(?<![\p{L}\d])\d+(?:\.\d+)?%?/gu)].map((match) => match[0].toLowerCase())
  )];
  const bm25 = bm25Scores(chunks, queryTokens);
  const queryVector = hashedVector(queryTokens);
  const vectorScores = new Map<string, number>(
    chunks.map((chunk) => [chunk.chunk_id, cosineSimilarity(queryVector, hashedVector(chunk.tokens))]),
  );
  const pageHints = new Set((hints.page_hint || []).filter((page) => Number.isFinite(page) && page > 0));
  const sectionTerms = retrievalTokens(hints.section_hint || "");
  const rankedLists: Array<{ name: string; ids: string[] }> = [
    {
      name: "bm25",
      ids: [...bm25.entries()].sort((left, right) => right[1] - left[1]).slice(0, 14).map(([id]) => id),
    },
    {
      name: "vector",
      ids: [...vectorScores.entries()].sort((left, right) => right[1] - left[1]).slice(0, 14).map(([id]) => id),
    },
    {
      name: "hint",
      ids: chunks
        .filter((chunk) =>
          pageHints.has(chunk.page_number)
          || (sectionTerms.length > 0 && sectionTerms.some((term) => chunk.tokens.includes(term)))
        )
        .slice(0, 14)
        .map((chunk) => chunk.chunk_id),
    },
    {
      name: "numeric",
      ids: numericTokens.length
        ? chunks.filter((chunk) => numericTokens.some((number) => chunk.text.toLowerCase().includes(number))).slice(0, 14).map((chunk) => chunk.chunk_id)
        : [],
    },
  ];
  const fused = new Map<string, { score: number; sources: string[] }>();
  for (const list of rankedLists) {
    list.ids.forEach((id, rank) => {
      const current = fused.get(id) || { score: 0, sources: [] };
      current.score += 1 / (60 + rank + 1);
      current.sources.push(list.name);
      fused.set(id, current);
    });
  }
  return [...fused.entries()]
    .sort((left, right) => right[1].score - left[1].score)
    .slice(0, limit)
    .map(([id, fusedScore]) => {
      const chunk = chunks.find((item) => item.chunk_id === id)!;
      const matchedClaimTokens = [...new Set(claimTokens)].filter((token) => chunk.tokens.includes(token));
      const lexicalScore = claimTokens.length ? matchedClaimTokens.length / new Set(claimTokens).size : 0;
      const hintScore = pageHints.has(chunk.page_number)
        || (sectionTerms.length > 0 && sectionTerms.some((term) => chunk.tokens.includes(term)))
        ? 1
        : 0;
      return {
        page_number: chunk.page_number,
        text: chunk.text,
        lexical_score: lexicalScore,
        bm25_score: bm25.get(id) || 0,
        vector_score: vectorScores.get(id) || 0,
        hint_score: hintScore,
        retrieval_sources: fusedScore.sources,
      };
    });
}

export async function verifyAgainstFullText(
  claim: string,
  citedSource: string,
  document: ParsedDocument,
  ideaTitle?: string,
  hints: RetrievalHints = {},
): Promise<{ verdict: VerificationVerdict; reason: string; confidence: number; excerpts: EvidenceExcerpt[] }> {
  const excerpts = await findEvidenceExcerpts(document, claim, hints, 12);
  if (!excerpts.length) {
    return {
      verdict: "RED",
      reason: "Unsupported Claim: the claim's key terms could not be located anywhere in the parsed full text.",
      confidence: 0.92,
      excerpts: [],
    };
  }

  const evidenceBlock = excerpts
    .map((excerpt, index) => `[${index + 1}] Page ${excerpt.page_number}; BM25 ${Number(excerpt.bm25_score || 0).toFixed(2)}; vector ${(Number(excerpt.vector_score || 0) * 100).toFixed(0)}%; hint ${excerpt.hint_score ? "yes" : "no"}; routes ${(excerpt.retrieval_sources || []).join("+")}:\n${excerpt.text}`)
    .join("\n\n");
  const response = await callLLM(`You are a strict scientific full-text entailment auditor.

Claim: ${claim}
Cited source: ${citedSource}
Research idea context: ${ideaTitle || "N/A"}

The following excerpts were retrieved from the actual PDF using BM25, vector recall, numeric matching, and page/section hints. Judge only from them:
${evidenceBlock}

ENTAILMENT = the exact atomic claim is directly stated or demonstrated.
PARTIAL = the excerpts support only a weaker part, analogy, method transfer, or reasonable inference.
CONTRADICTION = the source conflicts with the claim.
NOT_FOUND = the retrieved full-text evidence does not support the claim.

Return JSON only:
{"relation":"ENTAILMENT|PARTIAL|CONTRADICTION|NOT_FOUND","reason":"specific Chinese explanation citing page numbers","confidence":0.0}`, 0.1);
  const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
  if (!match) throw new Error("FULLTEXT_AUDIT_INVALID_JSON");
  const parsed = JSON.parse(match[0]);
  const relation = String(parsed.relation || "").toUpperCase();
  const mappedVerdict: VerificationVerdict = relation === "ENTAILMENT"
    ? "GREEN"
    : relation === "PARTIAL"
      ? "YELLOW"
      : "RED";
  const result = applyDeterministicEvidenceRules(claim, citedSource, evidenceBlock, citedSource, {
    verdict: mappedVerdict,
    reason: parsed.reason,
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence))),
  });
  return { ...result, excerpts };
}

import {
  type LiteratureRegistryRecord,
  type PaperIdentityInput,
  type SearchResult,
  type VerifiedCitation,
} from "../types.ts";

// Extract DOI from citation string
export function extractDOI(citation: string): string | null {
  const doiPattern = /10\.\d{4,}\/[^\s,)]+/;
  const match = citation.match(doiPattern);
  return match ? match[0].replace(/[,.]$/, '') : null;
}

// Extract arXiv ID from citation string
export function extractArxivId(citation: string): string | null {
  // Only accept IDs explicitly marked as arXiv. Do not treat bare numbers
  // such as 2206.14864 as arXiv IDs, because models often hallucinate them.
  const arxivPattern = /(?:arXiv\s*:\s*|arxiv\.org\/abs\/)(\d{4}\.\d{4,5})(?:v\d+)?/i;
  const match = citation.match(arxivPattern);
  return match ? match[1] : null;
}

function normalizeSourceTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(?:doi|arxiv|url)\s*:\s*\S+/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function externalSourceIdentity(
  citation: VerifiedCitation,
  registry: LiteratureRegistryRecord[] = [],
): string {
  const sourceText = [
    citation.cited_source,
    citation.source_url,
    citation.actual_source_title,
    citation.actual_source_url,
  ].filter(Boolean).join(" ");
  const doi = extractDOI(sourceText);
  const arxivId = extractArxivId(sourceText);
  const title = citation.actual_source_title || extractTitle(citation.cited_source) || citation.cited_source;
  const matchedRecord = registry.find(record => papersReferToSameWork(record, {
    title,
    doi: doi || undefined,
    arxiv_id: arxivId || undefined,
  }));
  if (matchedRecord) return matchedRecord.canonical_id;
  if (doi) return `doi:${doi.toLowerCase()}`;
  if (arxivId) return `arxiv:${arxivId.toLowerCase()}`;
  const normalizedTitle = normalizeSourceTitle(title);
  return `title:${normalizedTitle}`;
}
export function sourceUrlFromText(text: string): string | undefined {
  const doi = extractDOI(text);
  if (doi) return `https://doi.org/${doi}`;

  const arxivId = extractArxivId(text);
  if (arxivId) return `https://arxiv.org/abs/${arxivId}`;

  const urlMatch = text.match(/https?:\/\/\S+/i);
  return urlMatch ? urlMatch[0].replace(/[),.]+$/, "") : undefined;
}

// Extract author and year from citation string
export function extractAuthorYear(citation: string): { author: string; year: string } | null {
  // Pattern: "Author et al., Year" or "Author et al. (Year)"
  const pattern1 = /([A-Z][a-z]+(?:\s+et\s+al\.?)?)[,\s]+(\d{4})/;
  const match1 = citation.match(pattern1);
  if (match1) {
    return { author: match1[1].replace(/\s+et\s+al\.?/, ''), year: match1[2] };
  }

  // Pattern: "(Author et al., Year)"
  const pattern2 = /\(([A-Z][a-z]+(?:\s+et\s+al\.?)?)[,\s]+(\d{4})\)/;
  const match2 = citation.match(pattern2);
  if (match2) {
    return { author: match2[1].replace(/\s+et\s+al\.?/, ''), year: match2[2] };
  }

  return null;
}

function cleanTitleCandidate(candidate: string): string {
  return candidate
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, "")
    .replace(/\s+(?:arXiv|doi|DOI|URL):.*$/i, "")
    .replace(/\s+(?:Referenced as|Reference \[\d+\]|Relevant work|Source)\b[\s\S]*$/i, "")
    .replace(/\s+(?:bioRxiv|medRxiv|arXiv|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|Nature|Science|Cell)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;,]+$/, "")
    .trim();
}

function isGenericTitleCandidate(candidate: string): boolean {
  const normalized = normalizeTitleForMatch(candidate);
  if (!normalized) return true;
  if (normalized.length < 12) return true;
  if (/^(relevant work|reference|referenced as|source|url|doi|arxiv|section|figure|table)\b/i.test(candidate.trim())) {
    return true;
  }
  if (/^(bioRxiv|medRxiv|arXiv|DOI|URL)\b/i.test(candidate.trim())) {
    return true;
  }
  return false;
}

function maybeTitle(candidate: string): string | null {
  const cleaned = cleanTitleCandidate(candidate);
  return isGenericTitleCandidate(cleaned) ? null : cleaned;
}

// Extract title from citation string (improved heuristic)
export function extractTitle(citation: string): string | null {
  const citationBeforeLocation = citation
    .replace(/\s+(?:Section|Sec\.?|Figure|Fig\.?|Table|Appendix|Eq\.?|Equation)\b[\s\S]*$/i, "")
    .replace(/\s+URL:\s*\S+.*$/i, "")
    .replace(/\s+https?:\/\/\S+.*$/i, "")
    .trim();

  // Common format: "Author et al., Paper Title, bioRxiv/arXiv/Venue 2024".
  // This avoids treating trailing labels such as "Relevant work:" as titles.
  const titleBeforeVenueMatch = citationBeforeLocation.match(
    /^[^,]+,\s*([^,]+?(?:[:：][^,]+?)?),\s*(?:bioRxiv|medRxiv|arXiv|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|Nature|Science|Cell|\d{4})\b/i
  );
  if (titleBeforeVenueMatch) {
    const title = maybeTitle(titleBeforeVenueMatch[1]);
    if (title) return title;
  }

  // APA-like format: "Author, A. (2024). Paper Title. arXiv:..."
  // Run this before comma splitting because author initials contain commas.
  const apaMatch = citationBeforeLocation.match(/\(\d{4}\)\.\s*([^.;]+(?:[:][^.;]+)?)/i);
  if (apaMatch) {
    const title = maybeTitle(apaMatch[1]);
    if (title) return title;
  }

  // Sentence-style bibliography:
  // "Authors. Full paper title. Journal/Venue 2024. DOI: ..."
  // This must run before comma splitting because many scientific titles
  // contain commas that are not author separators.
  const sentenceStyleMatch = citationBeforeLocation.match(
    /^[^.]{2,180}\.\s+(.+?)\.\s+(?:Journal|Proceedings|Transactions|Nature|Science|Cell|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|bioRxiv|medRxiv|arXiv|\d{4}\b)/i
  );
  if (sentenceStyleMatch) {
    const title = maybeTitle(sentenceStyleMatch[1]);
    if (title) return title;
  }

  // Look for quoted title only when the quote appears in the bibliographic
  // part, not in a section-specific evidence snippet.
  const quotedPattern = /"([^"]+)"/;
  const match = citationBeforeLocation.match(quotedPattern);
  if (match) {
    const title = maybeTitle(match[1]);
    if (title) return title;
  }

  // Look for title after comma (common format: "Author et al., Year, Title")
  const parts = citationBeforeLocation.split(',');
  if (parts.length >= 3) {
    let potentialTitle = parts.slice(2).join(',').trim();

    // Remove arXiv ID, DOI, and other metadata from title
    potentialTitle = potentialTitle
      .replace(/,?\s*arXiv:\d+\.\d+/gi, '')
      .replace(/,?\s*doi:\S+/gi, '')
      .replace(/,?\s*pp?\.\s*\d+/gi, '')
      .replace(/,?\s*vol\.\s*\d+/gi, '')
      .trim();

    // Filter out if it's too short or looks like metadata
    const title = maybeTitle(potentialTitle);
    if (title && !title.match(/^\d+$|^pp?\.|^vol\./i)) {
      return title;
    }
  }

  if (parts.length >= 2) {
    const title = maybeTitle(parts[1]);
    if (title && !/^\d{4}$/.test(title)) {
      return title;
    }
  }

  // Look for capitalized phrase that might be a title (at least 3 words)
  const titlePattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){2,})/;
  const titleMatch = citation.match(titlePattern);
  if (titleMatch && titleMatch[1].length > 20) {
    const title = maybeTitle(titleMatch[1]);
    if (title) return title;
  }

  return null;
}

// Calculate title similarity using Jaccard index
export function normalizeTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleSimilarity(title1: string, title2: string): number {
  const t1 = normalizeTitleForMatch(title1);
  const t2 = normalizeTitleForMatch(title2);

  const words1 = new Set(t1.split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(t2.split(/\s+/).filter(w => w.length > 2));

  const intersection = new Set([...words1].filter(w => words2.has(w)));
  const union = new Set([...words1, ...words2]);

  return union.size > 0 ? intersection.size / union.size : 0;
}

export function citationTitleCompatible(citedSource: string, foundTitle: string, minSimilarity = 0.45): { compatible: boolean; reason: string; similarity: number } {
  const citedTitle = extractTitle(citedSource);
  if (!citedTitle || citedTitle.length < 12 || !foundTitle) {
    return { compatible: true, reason: "No explicit cited title available for strict title check", similarity: 1 };
  }

  const citedNorm = normalizeTitleForMatch(citedTitle);
  const foundNorm = normalizeTitleForMatch(foundTitle);
  if (citedNorm && foundNorm && (foundNorm.includes(citedNorm) || citedNorm.includes(foundNorm))) {
    return {
      compatible: true,
      reason: `Cited title "${citedTitle}" is compatible with found title "${foundTitle}"`,
      similarity: 1
    };
  }

  const similarity = titleSimilarity(citedTitle, foundTitle);
  return {
    compatible: similarity >= minSimilarity,
    reason: `Cited title "${citedTitle}" vs found title "${foundTitle}" similarity ${(similarity * 100).toFixed(0)}%`,
    similarity
  };
}

// Validate citation exists using free APIs (with retry)
export function normalizeDoi(value?: string): string | undefined {
  const doi = String(value || "")
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi\s*:\s*/i, "")
    .trim()
    .replace(/[),.;]+$/, "");
  return doi ? doi.toLowerCase() : undefined;
}

export function normalizeArxiv(value?: string): string | undefined {
  const match = String(value || "").match(
    /(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?/i,
  );
  return match?.[1]?.toLowerCase();
}

export function preferredDoi(...values: Array<string | undefined>): string | undefined {
  const dois = uniqueNonEmpty(values.map(normalizeDoi));
  return dois.find(doi => !doi.startsWith("10.48550/arxiv.")) || dois[0];
}

export function stableTextHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function canonicalIdForPaper(paper: PaperIdentityInput): string {
  const doi = normalizeDoi(paper.doi);
  const arxivId = normalizeArxiv(paper.arxiv_id || doi);
  if (doi && !doi.startsWith("10.48550/arxiv.")) return `doi:${doi}`;
  if (arxivId) return `arxiv:${arxivId}`;
  if (doi) return `doi:${doi}`;
  if (paper.pmid) return `pmid:${String(paper.pmid).trim()}`;
  if (paper.pmcid) return `pmcid:${String(paper.pmcid).replace(/^PMC/i, "").trim()}`;
  const normalizedTitle = normalizeTitleForMatch(String(paper.title || ""));
  return `title:${stableTextHash(normalizedTitle)}`;
}

export function paperIdentityConflict(
  left: PaperIdentityInput,
  right: PaperIdentityInput,
): string | null {
  const leftDoi = normalizeDoi(left.doi);
  const rightDoi = normalizeDoi(right.doi);
  if (leftDoi && rightDoi && leftDoi !== rightDoi) {
    return `DOI conflict: ${leftDoi} != ${rightDoi}`;
  }

  const leftArxiv = normalizeArxiv(left.arxiv_id || leftDoi);
  const rightArxiv = normalizeArxiv(right.arxiv_id || rightDoi);
  if (leftArxiv && rightArxiv && leftArxiv !== rightArxiv) {
    return `arXiv conflict: ${leftArxiv} != ${rightArxiv}`;
  }

  if (left.pmid && right.pmid && String(left.pmid) !== String(right.pmid)) {
    return `PMID conflict: ${left.pmid} != ${right.pmid}`;
  }
  if (left.pmcid && right.pmcid) {
    const leftPmcid = String(left.pmcid).replace(/^PMC/i, "");
    const rightPmcid = String(right.pmcid).replace(/^PMC/i, "");
    if (leftPmcid !== rightPmcid) return `PMCID conflict: ${leftPmcid} != ${rightPmcid}`;
  }
  return null;
}

function hasStrongPaperIdentity(paper: PaperIdentityInput): boolean {
  return Boolean(
    normalizeDoi(paper.doi)
    || normalizeArxiv(paper.arxiv_id || paper.doi)
    || paper.pmid
    || paper.pmcid
  );
}

export function uniqueNonEmpty(values: Array<string | undefined>): string[] {
  return [...new Set(values.map(value => String(value || "").trim()).filter(Boolean))];
}

export function papersReferToSameWork(
  left: PaperIdentityInput,
  right: PaperIdentityInput,
): boolean {
  if (paperIdentityConflict(left, right)) return false;
  const leftDoi = normalizeDoi(left.doi);
  const rightDoi = normalizeDoi(right.doi);
  if (leftDoi && rightDoi && leftDoi === rightDoi) return true;
  const leftArxiv = normalizeArxiv(left.arxiv_id || leftDoi);
  const rightArxiv = normalizeArxiv(right.arxiv_id || rightDoi);
  if (leftArxiv && rightArxiv) return leftArxiv === rightArxiv;
  if (left.pmid && right.pmid) return String(left.pmid) === String(right.pmid);
  if (left.pmcid && right.pmcid) {
    return String(left.pmcid).replace(/^PMC/i, "") === String(right.pmcid).replace(/^PMC/i, "");
  }
  // Never bridge two independently identified records using title alone.
  // A later provider result carrying both identifiers can safely connect them.
  if (hasStrongPaperIdentity(left) && hasStrongPaperIdentity(right)) return false;
  const leftTitle = normalizeTitleForMatch(String(left.title || ""));
  const rightTitle = normalizeTitleForMatch(String(right.title || ""));
  if (!leftTitle || !rightTitle) return false;
  const yearsCompatible = !left.year || !right.year || Number(left.year) === Number(right.year);
  return yearsCompatible && (leftTitle === rightTitle || titleSimilarity(leftTitle, rightTitle) >= 0.94);
}

export function mergeSearchResult(target: SearchResult, incoming: SearchResult): SearchResult {
  const providers = uniqueNonEmpty([
    ...(target.providers || []),
    target.provider,
    ...(incoming.providers || []),
    incoming.provider,
  ]);
  return {
    ...target,
    abstract: target.abstract || incoming.abstract,
    citations: Math.max(target.citations ?? 0, incoming.citations ?? 0),
    title: target.title.length >= incoming.title.length ? target.title : incoming.title,
    url: target.url || incoming.url,
    snippet: target.snippet.length >= incoming.snippet.length ? target.snippet : incoming.snippet,
    score: Math.max(target.score || 0, incoming.score || 0),
    provider: providers[0],
    providers,
    doi: preferredDoi(target.doi, incoming.doi),
    arxiv_id: normalizeArxiv(target.arxiv_id || incoming.arxiv_id || target.doi || incoming.doi),
    pmid: target.pmid || incoming.pmid,
    pmcid: target.pmcid || incoming.pmcid,
    authors: uniqueNonEmpty([...(target.authors || []), ...(incoming.authors || [])]),
    year: target.year || incoming.year,
    venue: target.venue || incoming.venue,
    pdf_url: target.pdf_url || incoming.pdf_url,
  };
}

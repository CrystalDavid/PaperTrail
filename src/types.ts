export type VerificationVerdict = "GREEN" | "YELLOW" | "RED";
export type VerificationStatus = "VERIFIED" | "BLOCKED" | "IDENTITY_CONFLICT";
export type CitationSourceType = "uploaded_pdf" | "external_literature";

export interface DocumentPage {
  page_number: number;
  text: string;
}

export interface ParsedDocument {
  file_path: string;
  sha256: string;
  page_count: number;
  pages: DocumentPage[];
}

export interface EvidenceExcerpt {
  page_number: number;
  text: string;
  lexical_score: number;
  bm25_score?: number;
  vector_score?: number;
  hint_score?: number;
  retrieval_sources?: string[];
}

export interface Citation {
  citation_id: string;
  claim: string; // The claim/statement being made
  cited_source: string; // What the agent cited (title, author, etc.)
  context: string; // Context where this citation appears
  source_type: CitationSourceType;
  source_url?: string;
  page_hint?: number[];
  section_hint?: string;
  atomic_parent_id?: string;
  recorded_at: string;
}

export interface VerifiedCitation extends Citation {
  verdict: VerificationVerdict | null;
  verdict_emoji: string;
  verification_reason: string;
  actual_source_title?: string;
  actual_source_url?: string;
  support_level: number; // 0-1 score
  verification_status?: VerificationStatus;
  evidence_excerpts?: EvidenceExcerpt[];
  fulltext_path?: string;
}

export interface EvidenceSession {
  session_id: string;
  source_paper: string;
  idea_title: string;
  started_at: string;
  citations: Citation[];
  verified_citations: VerifiedCitation[];
  source_document?: ParsedDocument;
  is_active: boolean;
}
export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  citations?: number;
  abstract?: string;
  score: number;
  provider?: string;
  providers?: string[];
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  authors?: string[];
  year?: number;
  venue?: string;
  pdf_url?: string;
  canonical_id?: string;
}

interface LiteratureProviderObservation {
  status: "FOUND" | "NOT_FOUND" | "ERROR";
  checked_at: string;
  query?: string;
  url?: string;
  error?: string;
}

interface LiteratureDownloadAttempt {
  url: string;
  status: "SUCCESS" | "FAILED";
  attempted_at: string;
  error?: string;
  fulltext_path?: string;
}

export interface LiteratureRegistryRecord {
  canonical_id: string;
  title: string;
  normalized_title: string;
  authors: string[];
  year?: number;
  venue?: string;
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  urls: string[];
  pdf_urls: string[];
  providers: Record<string, LiteratureProviderObservation>;
  search_queries: string[];
  download_attempts: LiteratureDownloadAttempt[];
  fulltext_path?: string;
  fulltext_sha256?: string;
  identity_conflicts?: Array<{
    detected_at: string;
    reason: string;
    fulltext_path?: string;
    url?: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface LiteratureSearchRun {
  session_id?: string;
  query: string;
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  canonical_ids: string[];
  provider_results: Record<string, string[]>;
  searched_at: string;
}

export interface PaperIdentityInput {
  title?: string;
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  year?: number;
}

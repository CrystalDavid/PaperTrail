import { abstractFromOpenAlex } from "../search/providers.ts";
import { applyDeterministicEvidenceRules } from "./claims.ts";
import { callLLM } from "./model.ts";
import {
  citationTitleCompatible,
  extractArxivId,
  extractAuthorYear,
  extractDOI,
  extractTitle,
  normalizeArxiv,
  normalizeDoi,
  sourceUrlFromText,
  titleSimilarity,
} from "../search/identity.ts";
import { discoverExternalPdfCandidates, downloadFirstValidPdf } from "../documents/download.ts";
import { fetchArxivMetadata } from "../search/metadata.ts";
import { fetchWithRetry } from "../search/http.ts";
import { registerResolvedCitation } from "../storage/registry.ts";
import {
  type EvidenceExcerpt,
  type PaperIdentityInput,
  type SearchResult,
  type VerificationStatus,
  type VerificationVerdict,
} from "../types.ts";
import { type RetrievalHints, verifyAgainstFullText } from "./retrieval.ts";

async function validateCitationExists(
  citedSource: string
): Promise<{ exists: boolean; metadata: any; doi?: string; sourceUrl?: string; reason?: string }> {

  const doi = extractDOI(citedSource);
  const arxivId = extractArxivId(citedSource);
  const title = extractTitle(citedSource);
  const authorYear = extractAuthorYear(citedSource);

  console.log(`[validateCitationExists] Checking: "${citedSource}"`);
  console.log(`  - DOI: ${doi || 'none'}`);
  console.log(`  - arXiv: ${arxivId || 'none'}`);
  console.log(`  - Title: ${title || 'none'}`);
  console.log(`  - Author+Year: ${authorYear ? `${authorYear.author} ${authorYear.year}` : 'none'}`);

  const userAgent = { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0 (mailto:12312405@mail.sustech.edu.cn)' };

  // Helper function to retry API calls
  async function retryFetch(url: string, options: any, maxRetries = 2): Promise<Response> {
    for (let i = 0; i <= maxRetries; i++) {
      try {
        const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
        return response;
      } catch (err) {
        if (i === maxRetries) throw err;
        console.log(`  Retry ${i + 1}/${maxRetries} after error:`, err);
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1))); // exponential backoff
      }
    }
    throw new Error('Max retries exceeded');
  }

  // ========================================
  // STRATEGY 1: Use arXiv ID if available (highest priority)
  // ========================================
  if (arxivId) {
    console.log(`  [Strategy 1] Using arXiv ID: ${arxivId}`);

    // 1a. Try arXiv API directly (fast, authoritative)
    try {
      console.log(`    arXiv.org API/page...`);
      const arxivMetadata = await fetchArxivMetadata(arxivId, retryFetch);
      if (arxivMetadata?.title) {
        const titleCheck = citationTitleCompatible(citedSource, arxivMetadata.title, 0.45);
        if (!titleCheck.compatible) {
          console.log(`  arXiv title mismatch: ${titleCheck.reason}`);
          throw new Error(`arXiv:${arxivId} title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  Found via arXiv: ${arxivMetadata.title}`);
        return {
          exists: true,
          metadata: arxivMetadata,
          doi: null,
          sourceUrl: `https://arxiv.org/abs/${arxivId}`
        };
      }
    } catch (err) {
      console.error('    arXiv metadata failed:', err);
    }

    // 1b. Try Semantic Scholar with arXiv ID
    try {
      console.log(`    Semantic Scholar (arXiv:${arxivId})...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/arXiv:${arxivId}?fields=title,abstract,authors,year,citationCount,fieldsOfStudy,paperId,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        const titleCheck = citationTitleCompatible(citedSource, data.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  Semantic Scholar arXiv title mismatch: ${titleCheck.reason}`);
          throw new Error(`Semantic Scholar arXiv title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }
        console.log(`  Found via Semantic Scholar (arXiv): ${data.title}`);
        return {
          exists: true,
          metadata: { ...data, url: data.url || `https://arxiv.org/abs/${arxivId}` },
          doi: data.externalIds?.DOI || doi,
          sourceUrl: data.url || `https://arxiv.org/abs/${arxivId}`
        };
      }
    } catch (err) {
      console.error('    Semantic Scholar (arXiv) failed:', err);
    }

    // If arXiv ID search failed, continue to DOI/title search
    console.log(`  arXiv ID search failed, trying other methods...`);
  }

  // ========================================
  // STRATEGY 2: Use DOI if available (second priority)
  // ========================================
  if (doi) {
    console.log(`  [Strategy 2] Using DOI: ${doi}`);

    // 2a. Try CrossRef API
    try {
      console.log(`    CrossRef...`);
      const response = await retryFetch(`https://api.crossref.org/works/${doi}`, { headers: userAgent });
      if (response.ok) {
        const data = await response.json();
        const crossrefMetadata = {
          title: data.message.title?.[0],
          abstract: data.message.abstract,
          authors: data.message.author,
          year: data.message.published?.['date-parts']?.[0]?.[0],
          fieldsOfStudy: data.message.subject || []
        };

        const titleCheck = citationTitleCompatible(citedSource, crossrefMetadata.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  CrossRef DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`CrossRef DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  Found via CrossRef: ${crossrefMetadata.title}`);

        // If CrossRef has abstract, return immediately
        if (crossrefMetadata.abstract) {
          return {
            exists: true,
            metadata: { ...crossrefMetadata, url: `https://doi.org/${doi}` },
            doi,
            sourceUrl: `https://doi.org/${doi}`
          };
        }

        // Otherwise, try Semantic Scholar for abstract
        console.log(`    CrossRef has no abstract, trying OpenAlex/Semantic Scholar...`);
        try {
          const openAlexResponse = await retryFetch(
            `https://api.openalex.org/works/https://doi.org/${doi}`,
            { headers: userAgent }
          );
          if (openAlexResponse.ok) {
            const openAlexData = await openAlexResponse.json();
            if (!crossrefMetadata.abstract && openAlexData.abstract_inverted_index) {
              crossrefMetadata.abstract = abstractFromOpenAlex(openAlexData.abstract_inverted_index);
            }
            crossrefMetadata.fieldsOfStudy = crossrefMetadata.fieldsOfStudy.length > 0
              ? crossrefMetadata.fieldsOfStudy
              : (openAlexData.concepts || []).map((c: any) => c.display_name).filter(Boolean);
          }
        } catch (openAlexErr) {
          console.error(`    OpenAlex DOI abstract fetch failed:`, openAlexErr);
        }

        try {
          const s2Response = await retryFetch(
            `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=abstract`,
            { headers: userAgent }
          );
          if (s2Response.ok) {
            const s2Data = await s2Response.json();
            if (s2Data.abstract) {
              console.log(`  Found abstract via Semantic Scholar`);
              crossrefMetadata.abstract = s2Data.abstract;
            }
          }
        } catch (s2Err) {
          console.error(`    Semantic Scholar abstract fetch failed:`, s2Err);
        }

        // Return CrossRef metadata (with or without abstract from S2)
        return {
          exists: true,
          metadata: { ...crossrefMetadata, url: `https://doi.org/${doi}` },
          doi,
          sourceUrl: `https://doi.org/${doi}`
        };
      }
    } catch (err) {
      console.error('    CrossRef failed:', err);
    }

    // 2b. Try OpenAlex with DOI. This is often more stable for publisher
    // pages where direct URL fetching is blocked by the gateway.
    try {
      console.log(`    OpenAlex (DOI)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works/https://doi.org/${doi}`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        const metadata = {
          title: data.display_name,
          abstract: data.abstract_inverted_index ? abstractFromOpenAlex(data.abstract_inverted_index) : "",
          authors: data.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
          year: data.publication_year,
          fieldsOfStudy: (data.concepts || []).map((c: any) => c.display_name).filter(Boolean),
          url: data.doi || data.id,
        };

        const titleCheck = citationTitleCompatible(citedSource, metadata.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  OpenAlex DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`OpenAlex DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  Found via OpenAlex DOI: ${metadata.title}`);
        return {
          exists: true,
          metadata,
          doi,
          sourceUrl: metadata.url || `https://doi.org/${doi}`,
        };
      }
    } catch (err) {
      console.error('    OpenAlex (DOI) failed:', err);
    }

    // 2c. Try Semantic Scholar with DOI
    try {
      console.log(`    Semantic Scholar (DOI)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=title,abstract,authors,year,citationCount,fieldsOfStudy,paperId,externalIds`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        const titleCheck = citationTitleCompatible(citedSource, data.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  Semantic Scholar DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`Semantic Scholar DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }
        console.log(`  Found via Semantic Scholar (DOI): ${data.title}`);
        return {
          exists: true,
          metadata: { ...data, url: data.url || `https://doi.org/${doi}` },
          doi,
          sourceUrl: data.url || `https://doi.org/${doi}`
        };
      }
    } catch (err) {
      console.error('    Semantic Scholar (DOI) failed:', err);
    }

    console.log(`  DOI search failed, trying title search...`);
  }

  // ========================================
  // STRATEGY 3: Fallback to title search (lowest priority)
  // ========================================
  if (title && title.length > 10) {
    console.log(`  [Strategy 3] Using title search: "${title}"`);

    // 3a. Try Semantic Scholar title search
    try {
      console.log(`    Semantic Scholar (title)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(title)}&limit=3&fields=title,abstract,authors,year,paperId,fieldsOfStudy,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          // Find best title match
          for (const paper of data.data) {
            const similarity = titleSimilarity(title, paper.title);
            console.log(`      - "${paper.title}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
            if (similarity > 0.6) {
              console.log(`  Found via title match`);
              return {
                exists: true,
                metadata: paper,
                doi: paper.externalIds?.DOI,
                sourceUrl: paper.url || (paper.externalIds?.DOI ? `https://doi.org/${paper.externalIds.DOI}` : undefined)
              };
            }
          }
        }
      }
    } catch (err) {
      console.error('    Semantic Scholar (title) failed:', err);
    }

    // 3b. Try OpenAlex title search
    try {
      console.log(`    OpenAlex (title)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(title)}&per-page=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const work of data.results || []) {
          const paperTitle = work.display_name || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via OpenAlex title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index) : "",
                authors: work.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
                year: work.publication_year,
                fieldsOfStudy: (work.concepts || []).map((c: any) => c.display_name).filter(Boolean),
                url: work.doi || work.id,
                doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
                best_oa_location: work.best_oa_location,
                primary_location: work.primary_location,
                locations: work.locations,
              },
              doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
              sourceUrl: work.doi || work.id,
            };
          }
        }
      }
    } catch (err) {
      console.error('    OpenAlex (title) failed:', err);
    }

    // 3c. Try CrossRef title search
    try {
      console.log(`    CrossRef (title)...`);
      const response = await retryFetch(
        `https://api.crossref.org/works?query.title=${encodeURIComponent(title)}&rows=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const item of data.message?.items || []) {
          const paperTitle = item.title?.[0] || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via CrossRef title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: item.abstract || "",
                authors: item.author || [],
                year: item.published?.['date-parts']?.[0]?.[0],
                fieldsOfStudy: item.subject || [],
                url: item.DOI ? `https://doi.org/${item.DOI}` : item.URL,
              },
              doi: item.DOI,
              sourceUrl: item.DOI ? `https://doi.org/${item.DOI}` : item.URL,
            };
          }
        }
      }
    } catch (err) {
      console.error('    CrossRef (title) failed:', err);
    }

    // 3d. Try Europe PMC title search. Useful for biomedical papers and
    // preprints where publisher pages are blocked.
    try {
      console.log(`    Europe PMC (title)...`);
      const response = await retryFetch(
        `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(`"${title}"`)}&format=json&pageSize=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const result of data.resultList?.result || []) {
          const paperTitle = result.title || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via Europe PMC title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: result.abstractText || "",
                authors: result.authorString ? [{ name: result.authorString }] : [],
                year: result.pubYear ? parseInt(result.pubYear) : undefined,
                fieldsOfStudy: ["Biomedical literature"],
                url: result.doi ? `https://doi.org/${result.doi}` : (result.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${result.pmid}` : undefined),
              },
              doi: result.doi,
              sourceUrl: result.doi ? `https://doi.org/${result.doi}` : (result.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${result.pmid}` : undefined),
            };
          }
        }
      }
    } catch (err) {
      console.error('    Europe PMC (title) failed:', err);
    }

    // 3e. Try DBLP title search
    try {
      console.log(`    DBLP (title)...`);
      const response = await retryFetch(
        `https://dblp.org/search/publ/api?q=${encodeURIComponent(title)}&format=json&h=3`,
        {}
      );
      if (response.ok) {
        const data = await response.json();
        if (data.result?.hits?.hit && data.result.hits.hit.length > 0) {
          for (const hit of data.result.hits.hit) {
            const paperTitle = hit.info?.title || '';
            const similarity = titleSimilarity(title, paperTitle);
            console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
            if (similarity > 0.6) {
              console.log(`  Found via DBLP title match`);
              return {
                exists: true,
                metadata: {
                  title: paperTitle,
                  authors: hit.info?.authors?.author || [],
                  year: hit.info?.year,
                  venue: hit.info?.venue
                },
                doi: hit.info?.doi,
                sourceUrl: hit.info?.url || (hit.info?.doi ? `https://doi.org/${hit.info.doi}` : undefined)
              };
            }
          }
        }
      }
    } catch (err) {
      console.error('    DBLP (title) failed:', err);
    }

    console.log(`  Title search failed, trying author+year...`);
  }

  // ========================================
  // STRATEGY 4: Last resort - author + year search
  // ========================================
  if (authorYear) {
    console.log(`  [Strategy 4] Using author+year: ${authorYear.author} ${authorYear.year}`);

    try {
      const query = `${authorYear.author} ${authorYear.year}`;
      console.log(`    Semantic Scholar (author+year)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&year=${authorYear.year}&limit=5&fields=title,abstract,authors,year,paperId,fieldsOfStudy,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          // Find paper with matching author surname and year
          for (const paper of data.data) {
            const hasMatchingAuthor = paper.authors?.some((a: any) =>
              a.name?.toLowerCase().includes(authorYear.author.toLowerCase())
            );
            if (hasMatchingAuthor && paper.year === parseInt(authorYear.year)) {
              console.log(`  Found via author+year: ${paper.title}`);
              return {
                exists: true,
                metadata: paper,
                doi: paper.externalIds?.DOI,
                sourceUrl: paper.url || (paper.externalIds?.DOI ? `https://doi.org/${paper.externalIds.DOI}` : undefined)
              };
            }
          }
          // If no exact match, return the first result from that year
          const firstMatch = data.data.find((p: any) => p.year === parseInt(authorYear.year));
          if (firstMatch) {
            console.log(`  Found via year match: ${firstMatch.title}`);
            return {
              exists: true,
              metadata: firstMatch,
              doi: firstMatch.externalIds?.DOI
            };
          }
        }
      }
    } catch (err) {
      console.error('    Semantic Scholar (author+year) failed:', err);
    }

    try {
      const query = `${authorYear.author} ${authorYear.year} ${title || ""}`.trim();
      console.log(`    OpenAlex (author+year)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(query)}&filter=from_publication_date:${authorYear.year}-01-01,to_publication_date:${authorYear.year}-12-31&per-page=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const work of data.results || []) {
          const paperTitle = work.display_name || "";
          const authors = work.authorships?.map((a: any) => a.author?.display_name || "").join(" ").toLowerCase() || "";
          if (authors.includes(authorYear.author.toLowerCase())) {
            console.log(`  Found via OpenAlex author+year: ${paperTitle}`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index) : "",
                authors: work.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
                year: work.publication_year,
                fieldsOfStudy: (work.concepts || []).map((c: any) => c.display_name).filter(Boolean),
                url: work.doi || work.id,
              },
              doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
              sourceUrl: work.doi || work.id,
            };
          }
        }
      }
    } catch (err) {
      console.error('    OpenAlex (author+year) failed:', err);
    }
  }

  // ========================================
  // All strategies failed
  // ========================================
  console.log(`  Citation not found in any database`);
  return {
    exists: false,
    metadata: null,
    reason: `Citation not found after checking configured authoritative sources: arXiv, DOI/CrossRef, OpenAlex, Semantic Scholar, CrossRef title search, Europe PMC, DBLP, and author-year search.`
  };
}

// Calculate keyword-based similarity
function calculateKeywordSimilarity(claim: string, abstract: string): number {
  const normalize = (s: string) => s.toLowerCase().replace(/[^\w\s]/g, '');
  const claimWords = new Set(
    normalize(claim).split(/\s+/).filter(w => w.length > 3)
  );
  const abstractWords = new Set(
    normalize(abstract).split(/\s+/).filter(w => w.length > 3)
  );

  const intersection = new Set([...claimWords].filter(w => abstractWords.has(w)));
  const union = new Set([...claimWords, ...abstractWords]);

  return union.size > 0 ? intersection.size / union.size : 0;
}

// Check if paper is relevant for cross-disciplinary research
function checkCrossDisciplinaryRelevance(
  paperFields: string[],
  ideaTitle?: string
): boolean {
  if (!ideaTitle) return false;

  const crossDisciplinaryKeywords = [
    'cross-modal', 'multi-modal', 'multimodal', 'interdisciplinary',
    'cross-disciplinary', 'transfer', 'application', 'inspired by',
    'adapted from', 'apply', 'extend'
  ];

  const ideaLower = ideaTitle.toLowerCase();
  const hasCrossDisciplinaryIntent = crossDisciplinaryKeywords.some(
    kw => ideaLower.includes(kw)
  );

  if (hasCrossDisciplinaryIntent && paperFields && paperFields.length > 0) {
    const relatedFields = [
      'Computer Science', 'Engineering', 'Mathematics', 'Physics',
      'Biology', 'Medicine', 'Chemistry', 'Materials Science'
    ];
    return paperFields.some(field =>
      relatedFields.some(rf => field.includes(rf))
    );
  }

  return false;
}

// Normalize support level to 0-1 range
function normalizeSupportLevel(rawScore: number): number {
  return Math.min(1.0, Math.max(0.0, rawScore));
}
export async function verifyCitation(
  claim: string,
  citedSource: string,
  searchResults: SearchResult[],
  ideaTitle?: string,
  citationId = "external",
  hints: RetrievalHints = {},
): Promise<{
  verdict: VerificationVerdict | null;
  reason: string;
  support_level: number;
  actual_source_title?: string;
  actual_source_url?: string;
  verification_status?: VerificationStatus;
  evidence_excerpts?: EvidenceExcerpt[];
  fulltext_path?: string;
}> {

  // STEP 1: Validate citation exists
  const citationValidation = await validateCitationExists(citedSource);

  if (!citationValidation.exists) {
    return {
      verdict: "RED",
      reason: citationValidation.reason || "Citation does not exist or cannot be verified in academic databases",
      support_level: 0.0
    };
  }

  const paperTitle = citationValidation.metadata.title || citedSource;
  const paperUrl = citationValidation.sourceUrl || citationValidation.metadata.url || sourceUrlFromText(citedSource);
  try {
    const registryRecord = await registerResolvedCitation(citedSource, citationValidation.metadata);
    const candidates = await discoverExternalPdfCandidates(citedSource, citationValidation.metadata);
    const expectedIdentity: PaperIdentityInput = {
      title: paperTitle,
      doi: normalizeDoi(citationValidation.doi || citationValidation.metadata?.doi || extractDOI(citedSource)),
      arxiv_id: normalizeArxiv(
        citationValidation.metadata?.externalIds?.ArXiv
        || citationValidation.metadata?.external_ids?.ArXiv
        || citationValidation.metadata?.arxiv_id
        || extractArxivId(citedSource)
      ),
      pmid: citationValidation.metadata?.pmid,
      pmcid: citationValidation.metadata?.pmcid,
      year: Number(citationValidation.metadata?.year) || undefined,
    };
    const document = await downloadFirstValidPdf(candidates, citationId, registryRecord.canonical_id, expectedIdentity);
    const fullTextVerdict = await verifyAgainstFullText(claim, citedSource, document, ideaTitle, hints);
    return {
      verdict: fullTextVerdict.verdict,
      reason: `外部论文身份已通过多源检索确认，并从实际全文逐页核验。${fullTextVerdict.reason}`,
      support_level: fullTextVerdict.confidence,
      actual_source_title: paperTitle,
      actual_source_url: paperUrl,
      verification_status: "VERIFIED",
      evidence_excerpts: fullTextVerdict.excerpts,
      fulltext_path: document.file_path,
    };
  } catch (error: any) {
    const identityConflict = String(error.message || "").includes("IDENTITY_CONFLICT");
    return {
      verdict: identityConflict ? "RED" : null,
      reason: identityConflict
        ? `下载文件与目标论文身份冲突，已删除污染缓存：${error.message}`
        : `全文获取阻塞，不对 claim 内容作真实性裁决：${error.message}`,
      support_level: 0,
      actual_source_title: paperTitle,
      actual_source_url: paperUrl,
      verification_status: identityConflict ? "IDENTITY_CONFLICT" : "BLOCKED",
    };
  }

  // STEP 2: Get paper metadata
  let paperAbstract = citationValidation.metadata.abstract || "";
  const fallbackPaperTitle = citationValidation.metadata.title || "";
  const paperFields = citationValidation.metadata.fieldsOfStudy || [];
  const fallbackPaperUrl = citationValidation.sourceUrl || citationValidation.metadata.url || (citationValidation.doi
    ? `https://doi.org/${citationValidation.doi}`
    : undefined);

  // If no abstract, try to fetch from alternative sources
  if (!paperAbstract) {
    console.log(`  No abstract from primary source, trying alternatives...`);

    // Try Semantic Scholar if we have DOI or arXiv ID
    const doi = extractDOI(citedSource);
    const arxivId = extractArxivId(citedSource);

    if (doi) {
      try {
        console.log(`    Semantic Scholar (DOI) for abstract...`);
        const response = await fetch(
          `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=abstract`,
          { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' }, signal: AbortSignal.timeout(10000) }
        );
        if (response.ok) {
          const data = await response.json();
          if (data.abstract) {
            console.log(`  Found abstract via Semantic Scholar`);
            paperAbstract = data.abstract;
          }
        }
      } catch (err) {
        console.error(`    Semantic Scholar abstract fetch failed:`, err);
      }
    }

    if (!paperAbstract && arxivId) {
      try {
        console.log(`    arXiv.org for abstract...`);
        const retryForArxiv = async (url: string, options: any, maxRetries = 1) => fetchWithRetry(url, options, maxRetries, 8000);
        const arxivMetadata = await fetchArxivMetadata(arxivId, retryForArxiv);
        if (arxivMetadata?.abstract) {
          paperAbstract = arxivMetadata.abstract;
          console.log(`  Found abstract via arXiv`);
        }
      } catch (err) {
        console.error(`    arXiv abstract fetch failed:`, err);
      }
    }
  }

  // If still no abstract after all attempts, return YELLOW
  if (!paperAbstract) {
    return {
      verdict: "YELLOW",
      reason: "Citation exists but abstract not available for verification - cannot confirm claim support",
      support_level: 0.5,
      actual_source_title: fallbackPaperTitle,
      actual_source_url: fallbackPaperUrl
    };
  }

  // STEP 3: Let LLM handle ALL semantic verification
  // No more keyword similarity filtering - LLM is better at understanding cross-disciplinary connections
  const llmVerdict = await verifyWithLLM(claim, citedSource, paperAbstract, fallbackPaperTitle, ideaTitle);

  return {
    verdict: llmVerdict.verdict,
    reason: llmVerdict.reason,
    support_level: llmVerdict.confidence,
    actual_source_title: fallbackPaperTitle,
    actual_source_url: fallbackPaperUrl
  };
}

// LLM-based verification with strict prompt
async function verifyWithLLM(
  claim: string,
  citedSource: string,
  paperAbstract: string,
  paperTitle: string,
  ideaTitle?: string
): Promise<{ verdict: "GREEN" | "YELLOW" | "RED"; reason: string; confidence: number }> {

  const contextNote = ideaTitle
    ? `\n**Research Context**: This citation is used in a cross-disciplinary research idea titled "${ideaTitle}". Consider whether the cited paper provides foundational concepts, methods, or evidence that logically support the claim, even if from a different field.`
    : "";

  const prompt = `You are a strict scientific evidence auditor. Evaluate whether the claim is supported by the resolved source. Prioritize correctness, real URLs, and traceability over creativity.

**Claim**: "${claim}"

**Cited Source**: "${citedSource}"

**Resolved Paper Title**: "${paperTitle}"

**Resolved Paper Abstract**:
${paperAbstract.slice(0, 1500)}
${contextNote}

Verdict boundaries:
- GREEN: the resolved source directly supports the exact claim. The citation title/identifier matches the resolved source, and the claim is not stronger than the evidence.
- YELLOW: the source is real and relevant, but support is indirect, partial, inferential, method-transfer/analogy based, or the claim is a mild overclaim that needs stronger evidence.
- RED: Unsupported Claim, severe Overclaim, Mis-citation, Contradiction, wrong source/title-ID mismatch, hallucinated identifier, missing source, or no evidence.

Error class definitions:
- Unsupported Claim: no input material or verified source supports the conclusion.
- Overclaim: the source supports a weaker claim but the report states a stronger/broader one.
- Mis-citation: the source is related but does not support this specific claim.
- Contradiction: the claim conflicts with the source.
- Wrong Source: DOI/arXiv/URL resolves to a different paper than cited.

Strict requirements:
1. Never mark GREEN because a paper is famous or generally related.
2. If title/identifier mismatch is visible, mark RED.
3. If support requires reading beyond the available abstract, mark YELLOW unless the abstract already proves it.
4. If the claim is a new proposed idea, prior work can be GREEN only for the prior-work fact, not for the untested new idea.
5. Mention the error class in the reason when verdict is YELLOW or RED.

Respond with ONLY a JSON object (no markdown, no code blocks):
{
  "verdict": "GREEN" | "YELLOW" | "RED",
  "reason": "Specific explanation including evidence found/missing and error class if applicable",
  "confidence": 0.0-1.0
}`;

  try {
    const response = await callLLM(prompt, 0.2);
    const match = response.match(/\{[\s\S]*\}/);
    if (match) {
      const result = JSON.parse(match[0]);
      return applyDeterministicEvidenceRules(claim, citedSource, paperAbstract, paperTitle, {
        verdict: result.verdict,
        reason: result.reason,
        confidence: result.confidence
      });
    }
  } catch (err: any) {
    console.error("LLM verification failed:", err);
    // If LLM call fails, return YELLOW with error message
    return {
      verdict: "YELLOW",
      reason: `LLM verification failed: ${err.message}. Manual review required.`,
      confidence: 0.3
    };
  }

  // Fallback: if response parsing fails, return YELLOW
  return {
    verdict: "YELLOW",
    reason: "LLM returned unexpected format. Manual review recommended.",
    confidence: 0.5
  };
}

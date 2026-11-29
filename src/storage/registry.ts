import {
  canonicalIdForPaper,
  extractArxivId,
  extractDOI,
  extractTitle,
  normalizeArxiv,
  normalizeDoi,
  normalizeTitleForMatch,
  paperIdentityConflict,
  papersReferToSameWork,
  preferredDoi,
  sourceUrlFromText,
  uniqueNonEmpty,
} from "../search/identity.ts";
import { type LiteratureRegistryRecord, type LiteratureSearchRun, type SearchResult } from "../types.ts";
import { workspaceFile } from "./workspace.ts";

function mergeRegistryRecords(
  target: LiteratureRegistryRecord,
  incoming: LiteratureRegistryRecord,
): LiteratureRegistryRecord {
  const identityConflict = paperIdentityConflict(target, incoming);
  if (identityConflict) {
    throw new Error(`REGISTRY_IDENTITY_CONFLICT: ${identityConflict}`);
  }
  const mergedDoi = preferredDoi(target.doi, incoming.doi);
  const mergedArxiv = normalizeArxiv(target.arxiv_id || incoming.arxiv_id || target.doi || incoming.doi);
  const merged: LiteratureRegistryRecord = {
    ...target,
    canonical_id: canonicalIdForPaper({
      title: target.title.length >= incoming.title.length ? target.title : incoming.title,
      doi: mergedDoi,
      arxiv_id: mergedArxiv,
      pmid: target.pmid || incoming.pmid,
      pmcid: target.pmcid || incoming.pmcid,
      year: target.year || incoming.year,
    }),
    title: target.title.length >= incoming.title.length ? target.title : incoming.title,
    normalized_title: "",
    authors: uniqueNonEmpty([...target.authors, ...incoming.authors]),
    year: target.year || incoming.year,
    venue: target.venue && target.venue !== "arXiv" ? target.venue : (incoming.venue || target.venue),
    doi: mergedDoi,
    arxiv_id: mergedArxiv,
    pmid: target.pmid || incoming.pmid,
    pmcid: target.pmcid || incoming.pmcid,
    urls: uniqueNonEmpty([...target.urls, ...incoming.urls]),
    pdf_urls: uniqueNonEmpty([...target.pdf_urls, ...incoming.pdf_urls]),
    providers: { ...target.providers, ...incoming.providers },
    search_queries: uniqueNonEmpty([...target.search_queries, ...incoming.search_queries]).slice(-30),
    download_attempts: [...target.download_attempts, ...incoming.download_attempts].slice(-80),
    fulltext_path: target.fulltext_path || incoming.fulltext_path,
    fulltext_sha256: target.fulltext_sha256 || incoming.fulltext_sha256,
    identity_conflicts: [...(target.identity_conflicts || []), ...(incoming.identity_conflicts || [])].slice(-40),
    created_at: target.created_at < incoming.created_at ? target.created_at : incoming.created_at,
    updated_at: target.updated_at > incoming.updated_at ? target.updated_at : incoming.updated_at,
  };
  merged.normalized_title = normalizeTitleForMatch(merged.title);
  return merged;
}

function compactLiteratureRegistry(records: LiteratureRegistryRecord[]): LiteratureRegistryRecord[] {
  const compacted: LiteratureRegistryRecord[] = [];
  for (const record of records) {
    const existingIndex = compacted.findIndex(existing => papersReferToSameWork(existing, record));
    if (existingIndex >= 0) {
      compacted[existingIndex] = mergeRegistryRecords(compacted[existingIndex], record);
    } else {
      compacted.push(record);
    }
  }
  return compacted;
}

export async function loadLiteratureRegistry(): Promise<LiteratureRegistryRecord[]> {
  const { readFile, writeFile } = await import("fs/promises");
  try {
    const content = await readFile(workspaceFile("literature_registry.jsonl"), "utf-8");
    const records = content
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line))
      .filter(record => record?.canonical_id && record?.title);
    const compacted = compactLiteratureRegistry(records);
    if (compacted.length !== records.length) {
      await writeFile(
        workspaceFile("literature_registry.jsonl"),
        `${compacted.sort((left, right) => left.canonical_id.localeCompare(right.canonical_id)).map(record => JSON.stringify(record)).join("\n")}\n`,
        "utf-8",
      );
    }
    return compacted;
  } catch {
    return [];
  }
}

export async function saveLiteratureRegistry(records: LiteratureRegistryRecord[]): Promise<void> {
  const { mkdir, writeFile } = await import("fs/promises");
  const { dirname } = await import("path");
  await mkdir(dirname(workspaceFile("literature_registry.jsonl")), { recursive: true });
  const compacted = compactLiteratureRegistry(records)
    .sort((left, right) => left.canonical_id.localeCompare(right.canonical_id))
    .map(record => JSON.stringify(record))
    .join("\n");
  await writeFile(workspaceFile("literature_registry.jsonl"), compacted ? `${compacted}\n` : "", "utf-8");
}

async function recordLiteratureSearchRun(run: {
  session_id: string;
  query: string;
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  canonical_ids: string[];
  provider_results: Record<string, string[]>;
}): Promise<void> {
  const { mkdir, readFile, writeFile } = await import("fs/promises");
  const { dirname } = await import("path");
  await mkdir(dirname(workspaceFile("literature_search_runs.jsonl")), { recursive: true });
  let lines: string[] = [];
  try {
    lines = (await readFile(workspaceFile("literature_search_runs.jsonl"), "utf-8")).split(/\r?\n/).filter(Boolean);
  } catch {}
  lines.push(JSON.stringify({ ...run, searched_at: new Date().toISOString() }));
  await writeFile(workspaceFile("literature_search_runs.jsonl"), `${lines.slice(-200).join("\n")}\n`, "utf-8");
}

export async function loadLiteratureSearchRuns(): Promise<LiteratureSearchRun[]> {
  const { readFile } = await import("fs/promises");
  try {
    return (await readFile(workspaceFile("literature_search_runs.jsonl"), "utf-8"))
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line))
      .filter(run => run?.query && run?.searched_at);
  } catch {
    return [];
  }
}

export function registryRecordToSearchResult(record: LiteratureRegistryRecord): SearchResult {
  const providers = Object.entries(record.providers)
    .filter(([, observation]) => observation.status === "FOUND")
    .map(([provider]) => provider);
  return {
    title: record.title,
    url: record.urls[0] || (record.doi ? `https://doi.org/${record.doi}` : ""),
    snippet: [record.authors.join(", "), record.venue, record.year].filter(Boolean).join(" "),
    score: Math.min(1, 0.55 + providers.length * 0.08),
    provider: providers[0],
    providers,
    doi: record.doi,
    arxiv_id: record.arxiv_id,
    pmid: record.pmid,
    pmcid: record.pmcid,
    authors: record.authors,
    year: record.year,
    venue: record.venue,
    pdf_url: record.pdf_urls[0],
    canonical_id: record.canonical_id,
  };
}

export async function persistSearchResults(
  sessionId: string,
  query: string,
  results: SearchResult[],
  providersTried: string[],
  providersSucceeded: string[],
  errors: string[],
): Promise<SearchResult[]> {
  const registry = await loadLiteratureRegistry();
  const now = new Date().toISOString();
  const canonicalResults: SearchResult[] = [];

  for (const result of results) {
    let record = registry.find(existing => papersReferToSameWork(existing, result));
    if (!record) {
      record = {
        canonical_id: canonicalIdForPaper(result),
        title: result.title,
        normalized_title: normalizeTitleForMatch(result.title),
        authors: [],
        urls: [],
        pdf_urls: [],
        providers: {},
        search_queries: [],
        download_attempts: [],
        created_at: now,
        updated_at: now,
      };
      registry.push(record);
    }

    record.title = result.title.length >= record.title.length ? result.title : record.title;
    record.normalized_title = normalizeTitleForMatch(record.title);
    record.authors = uniqueNonEmpty([...record.authors, ...(result.authors || [])]);
    record.year = record.year || result.year;
    record.venue = record.venue || result.venue;
    record.doi = preferredDoi(record.doi, result.doi);
    record.arxiv_id = normalizeArxiv(record.arxiv_id || result.arxiv_id || record.doi || result.doi);
    record.pmid = record.pmid || result.pmid;
    record.pmcid = record.pmcid || result.pmcid;
    record.urls = uniqueNonEmpty([...record.urls, result.url]);
    record.pdf_urls = uniqueNonEmpty([...record.pdf_urls, result.pdf_url]);
    record.search_queries = uniqueNonEmpty([...record.search_queries, query]).slice(-30);
    record.updated_at = now;
    for (const provider of uniqueNonEmpty([...(result.providers || []), result.provider])) {
      record.providers[provider] = {
        status: "FOUND",
        checked_at: now,
        query,
        url: result.url || undefined,
      };
    }
    result.canonical_id = record.canonical_id;
    result.providers = Object.keys(record.providers).filter(provider => record?.providers[provider]?.status === "FOUND");
    canonicalResults.push(result);
  }

  await saveLiteratureRegistry(registry);
  await recordLiteratureSearchRun({
    session_id: sessionId,
    query,
    providers_tried: providersTried,
    providers_succeeded: providersSucceeded,
    errors,
    canonical_ids: uniqueNonEmpty(canonicalResults.map(result => result.canonical_id)),
    provider_results: Object.fromEntries(
      providersTried.map(provider => [
        provider,
        uniqueNonEmpty(
          canonicalResults
            .filter(result => result.providers?.includes(provider))
            .map(result => result.canonical_id),
        ),
      ]),
    ),
  });
  return canonicalResults;
}

export async function registerResolvedCitation(citedSource: string, metadata: any): Promise<LiteratureRegistryRecord> {
  const registry = await loadLiteratureRegistry();
  const now = new Date().toISOString();
  const candidate: SearchResult = {
    title: String(metadata?.title || extractTitle(citedSource) || citedSource).trim(),
    url: String(metadata?.url || sourceUrlFromText(citedSource) || ""),
    snippet: String(metadata?.abstract || ""),
    score: 1,
    provider: "CitationResolver",
    doi: normalizeDoi(metadata?.doi || extractDOI(citedSource)),
    arxiv_id: normalizeArxiv(
      metadata?.externalIds?.ArXiv
      || metadata?.external_ids?.ArXiv
      || metadata?.arxiv_id
      || extractArxivId(citedSource),
    ),
    pmid: metadata?.pmid,
    pmcid: metadata?.pmcid,
    authors: uniqueNonEmpty((metadata?.authors || []).map((author: any) => typeof author === "string" ? author : author?.name)),
    year: Number(metadata?.year) || undefined,
    venue: metadata?.venue || metadata?.journal || undefined,
    pdf_url: metadata?.openAccessPdf?.url
      || metadata?.best_oa_location?.pdf_url
      || metadata?.primary_location?.pdf_url
      || undefined,
  };

  let record = registry.find(existing => papersReferToSameWork(existing, candidate));
  if (!record) {
    record = {
      canonical_id: canonicalIdForPaper(candidate),
      title: candidate.title,
      normalized_title: normalizeTitleForMatch(candidate.title),
      authors: [],
      urls: [],
      pdf_urls: [],
      providers: {},
      search_queries: [],
      download_attempts: [],
      created_at: now,
      updated_at: now,
    };
    registry.push(record);
  }
  record.title = candidate.title.length >= record.title.length ? candidate.title : record.title;
  record.normalized_title = normalizeTitleForMatch(record.title);
  record.authors = uniqueNonEmpty([...record.authors, ...(candidate.authors || [])]);
  record.year = record.year || candidate.year;
  record.venue = record.venue || candidate.venue;
  record.doi = preferredDoi(record.doi, candidate.doi);
  record.arxiv_id = normalizeArxiv(record.arxiv_id || candidate.arxiv_id || record.doi || candidate.doi);
  record.pmid = record.pmid || candidate.pmid;
  record.pmcid = record.pmcid || candidate.pmcid;
  record.urls = uniqueNonEmpty([...record.urls, candidate.url, sourceUrlFromText(citedSource)]);
  record.pdf_urls = uniqueNonEmpty([...record.pdf_urls, candidate.pdf_url]);
  record.providers.CitationResolver = {
    status: "FOUND",
    checked_at: now,
    url: candidate.url || undefined,
  };
  record.updated_at = now;
  await saveLiteratureRegistry(registry);
  return record;
}
export async function clearEvidenceFulltextCache(): Promise<{ deleted_files: number; cleared_records: number }> {
  const { readdir, unlink } = await import("fs/promises");
  const { join, resolve, sep } = await import("path");
  const cacheDir = workspaceFile("evidence-cache");
  let deletedFiles = 0;
  try {
    for (const entry of await readdir(cacheDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const target = resolve(join(cacheDir, entry.name));
      if (!target.startsWith(`${cacheDir}${sep}`)) continue;
      await unlink(target).catch(() => undefined);
      deletedFiles += 1;
    }
  } catch {
    // An absent cache directory is already clean.
  }

  const registry = await loadLiteratureRegistry();
  let clearedRecords = 0;
  for (const record of registry) {
    if (!record.fulltext_path) continue;
    const fulltextPath = resolve(record.fulltext_path);
    if (fulltextPath === cacheDir || fulltextPath.startsWith(`${cacheDir}${sep}`)) {
      record.fulltext_path = undefined;
      record.fulltext_sha256 = undefined;
      record.updated_at = new Date().toISOString();
      record.download_attempts = record.download_attempts.map((attempt) => ({
        ...attempt,
        fulltext_path: undefined,
      }));
      clearedRecords += 1;
    }
  }
  if (clearedRecords > 0) await saveLiteratureRegistry(registry);
  return { deleted_files: deletedFiles, cleared_records: clearedRecords };
}

import {
  arxivSearch,
  crossRefSearch,
  dblpSearch,
  europePmcSearch,
  openAlexSearch,
  pubMedSearch,
  semanticScholarSearch,
} from "./providers.ts";
import {
  mergeSearchResult,
  normalizeTitleForMatch,
  papersReferToSameWork,
  uniqueNonEmpty,
} from "./identity.ts";
import { type SearchResult } from "../types.ts";

export const sourceNames = {
  arxiv: "arXiv", pubmed: "PubMed", semantic: "Semantic Scholar", openalex: "OpenAlex",
  crossref: "CrossRef", europepmc: "Europe PMC", dblp: "DBLP",
} as const;
export type Source = keyof typeof sourceNames;
export const evidenceSources: Source[] = ["arxiv", "pubmed", "semantic", "openalex", "crossref", "europepmc", "dblp"];

export type SemanticCache = Map<string, { expires: number; results: SearchResult[] }>;

export async function querySources(query: string, limit: number, sources: Source[], apiKey?: string, start?: number, end?: number, cache?: SemanticCache) {
  const providers: Record<Source, () => Promise<SearchResult[]>> = {
    arxiv: () => arxivSearch(query, limit),
    pubmed: () => pubMedSearch(query, limit),
    semantic: async () => {
      const key = JSON.stringify([query, limit, start, end]);
      const cached = cache?.get(key);
      if (cached && cached.expires > Date.now()) return cached.results;
      const results = await semanticScholarSearch(query, limit, apiKey, start, end);
      if (cache) {
        for (const [k, v] of cache) if (v.expires <= Date.now()) cache.delete(k);
        cache.set(key, { expires: Date.now() + 3_600_000, results });
      }
      return results;
    },
    openalex: () => openAlexSearch(query, limit),
    crossref: () => crossRefSearch(query, limit),
    europepmc: () => europePmcSearch(query, limit),
    dblp: () => dblpSearch(query, limit),
  };
  const selected = [...new Set(sources)];
  const settled = await Promise.allSettled(selected.map(source => providers[source]()));
  const results: SearchResult[] = [];
  const succeeded: string[] = [];
  const errors: string[] = [];
  settled.forEach((outcome, index) => {
    const name = sourceNames[selected[index]];
    if (outcome.status === "rejected") {
      errors.push(`${name}: ${String(outcome.reason)}`);
      return;
    }
    succeeded.push(name);
    for (const item of outcome.value) {
      if (start && (!item.year || item.year < start) || end && (!item.year || item.year > end)) continue;
      const hit = { ...item, providers: uniqueNonEmpty([...(item.providers || []), name]) };
      const i = results.findIndex(existing => papersReferToSameWork(existing, hit));
      if (i >= 0) results[i] = mergeSearchResult(results[i], hit);
      else if (normalizeTitleForMatch(hit.title)) results.push(hit);
    }
  });
  return { results, succeeded, errors, tried: selected.map(source => sourceNames[source]) };
}

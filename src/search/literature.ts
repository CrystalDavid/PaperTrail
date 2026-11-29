import { evidenceSources, querySources } from "./discovery.ts";
import {
  loadLiteratureRegistry,
  loadLiteratureSearchRuns,
  persistSearchResults,
  registryRecordToSearchResult,
} from "../storage/registry.ts";
import { type LiteratureRegistryRecord, type SearchResult } from "../types.ts";

export async function searchLiteratureDetailed(sessionId: string, query: string, topK = 10, apiKey?: string): Promise<{
  results: SearchResult[];
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  cache_hit: boolean;
}> {
  const registry = await loadLiteratureRegistry();
  const runs = await loadLiteratureSearchRuns();
  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, " ");
  const cachedRun = [...runs].reverse().find(run =>
    run.session_id === sessionId
    &&
    run.query.trim().toLowerCase().replace(/\s+/g, " ") === normalizedQuery
    && run.canonical_ids?.length > 0,
  );
  if (cachedRun) {
    const cachedResults = cachedRun.canonical_ids
      .map(canonicalId => registry.find(record => record.canonical_id === canonicalId))
      .filter(Boolean)
      .map(record => registryRecordToSearchResult(record as LiteratureRegistryRecord))
      .slice(0, topK);
    if (cachedResults.length > 0) {
      return {
        results: cachedResults,
        providers_tried: cachedRun.providers_tried,
        providers_succeeded: cachedRun.providers_succeeded,
        errors: cachedRun.errors,
        cache_hit: true,
      };
    }
  }

  const { results: merged, succeeded: providersSucceeded, errors, tried } = await querySources(query, topK, evidenceSources, apiKey);
  const persisted = await persistSearchResults(
    sessionId,
    query,
    merged,
    tried,
    providersSucceeded,
    errors,
  );

  return {
    results: persisted
      .sort((left, right) => (right.providers?.length || 0) - (left.providers?.length || 0) || right.score - left.score)
      .slice(0, topK),
    providers_tried: tried,
    providers_succeeded: providersSucceeded,
    errors,
    cache_hit: false,
  };
}

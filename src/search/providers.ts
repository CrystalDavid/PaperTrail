import { fetchWithRateLimit, smartLimiter } from "./rateLimit.ts";
import { fetchWithRetry } from "./http.ts";
import { normalizeArxiv, uniqueNonEmpty } from "./identity.ts";
import { type SearchResult } from "../types.ts";

export function abstractFromOpenAlex(invertedIndex: Record<string, number[]>): string {
  const words: Array<{ word: string; position: number }> = [];
  for (const [word, positions] of Object.entries(invertedIndex || {})) {
    for (const position of positions) {
      words.push({ word, position });
    }
  }
  return words
    .sort((a, b) => a.position - b.position)
    .map((item) => item.word)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
export async function arxivSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0" },
  }, 1, 10000);
  if (!resp.ok) throw new Error(`arXiv API error: ${resp.status}`);
  const xml = await resp.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries.map((match) => {
    const entry = match[1];
    const idUrl = entry.match(/<id>(.*?)<\/id>/s)?.[1]?.trim() || "";
    const arxivId = idUrl.match(/(\d{4}\.\d{4,5})(?:v\d+)?$/)?.[1] || "";
    const title = entry.match(/<title>(.*?)<\/title>/s)?.[1]?.replace(/\s+/g, " ").trim() || "(No title)";
    const abstract = entry.match(/<summary>(.*?)<\/summary>/s)?.[1]?.replace(/\s+/g, " ").trim();
    const authors = [...entry.matchAll(/<author>[\s\S]*?<name>(.*?)<\/name>[\s\S]*?<\/author>/g)]
      .map(author => author[1].replace(/\s+/g, " ").trim());
    const published = entry.match(/<published>(\d{4})-/)?.[1];
    return {
      title,
      url: arxivId ? `https://arxiv.org/abs/${arxivId}` : idUrl,
      snippet: abstract || title,
      abstract,
      score: 0.8,
      provider: "arXiv",
      arxiv_id: arxivId || undefined,
      authors,
      year: published ? Number(published) : undefined,
      venue: "arXiv",
      pdf_url: arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : undefined,
    };
  });
}

export async function pubMedSearch(query: string, topK: number): Promise<SearchResult[]> {
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${topK}&term=${encodeURIComponent(query)}`;
  const searchResp = await fetchWithRetry(searchUrl, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" },
  }, 1, 10000);
  if (!searchResp.ok) throw new Error(`PubMed search error: ${searchResp.status}`);
  const ids = (await searchResp.json())?.esearchresult?.idlist || [];
  if (ids.length === 0) return [];
  const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`;
  const summaryResp = await fetchWithRetry(summaryUrl, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" },
  }, 1, 10000);
  if (!summaryResp.ok) throw new Error(`PubMed summary error: ${summaryResp.status}`);
  const data = await summaryResp.json();
  return ids.map((pmid: string) => {
    const item = data?.result?.[pmid] || {};
    const doi = (item.articleids || []).find((id: any) => id.idtype === "doi")?.value;
    const pmcid = (item.articleids || []).find((id: any) => id.idtype === "pmc")?.value;
    return {
      title: item.title || "(No title)",
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      snippet: [item.sortfirstauthor, item.fulljournalname, item.pubdate].filter(Boolean).join(" "),
      score: 0.75,
      provider: "PubMed",
      doi,
      pmid,
      pmcid,
      authors: uniqueNonEmpty((item.authors || []).map((author: any) => author?.name)),
      year: Number(String(item.pubdate || "").match(/\d{4}/)?.[0]) || undefined,
      venue: item.fulljournalname || item.source || undefined,
      pdf_url: pmcid ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/pdf/` : undefined,
    };
  });
}
export async function crossRefSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0" },
  });

  if (!resp.ok) throw new Error(`CrossRef API error: ${resp.status}`);

  const data = await resp.json();
  const items = data.message?.items ?? [];

  return items.map((item: any) => ({
    title: item.title?.[0] ?? "(No title)",
    url: item.DOI ? `https://doi.org/${item.DOI}` : "",
    snippet: item.abstract ?? item.title?.[0] ?? "",
    score: item.score ?? 0.5,
    provider: "CrossRef",
    doi: item.DOI,
    authors: uniqueNonEmpty((item.author || []).map((author: any) => [author?.given, author?.family].filter(Boolean).join(" "))),
    year: Number(item.published?.["date-parts"]?.[0]?.[0] || item.issued?.["date-parts"]?.[0]?.[0]) || undefined,
    venue: item["container-title"]?.[0] || item.publisher || undefined,
    pdf_url: (item.link || []).find((link: any) => /pdf/i.test(link?.["content-type"] || ""))?.URL,
  }));
}

export async function semanticScholarSearch(query: string, topK: number, apiKey?: string, startYear?: number, endYear?: number): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    query, limit: String(topK), fields: "title,abstract,url,citationCount,externalIds,authors,year,venue,openAccessPdf"
  });
  if (startYear || endYear) params.set("year", `${startYear ?? ""}-${endYear ?? ""}`);
  const headers: Record<string, string> = { "User-Agent": "PaperTrail" };
  if (apiKey) headers["x-api-key"] = apiKey;
  smartLimiter.setHasApiKey(Boolean(apiKey));
  const resp = await fetchWithRateLimit(
    `https://api.semanticscholar.org/graph/v1/paper/search?${params}`, headers, Boolean(apiKey), apiKey ? 2 : 0
  );
  if (!resp.ok) throw new Error(`Semantic Scholar API error: ${resp.status}`);

  const data = await resp.json();
  const papers = data.data ?? [];

  return papers.map((paper: any) => ({
    title: paper.title ?? "(No title)",
    url: paper.url ?? "",
    snippet: paper.abstract ?? paper.title ?? "",
    abstract: paper.abstract ?? undefined,
    citations: paper.citationCount ?? 0,
    score: Math.min(1.0, (paper.citationCount ?? 0) / 100),
    provider: "Semantic Scholar",
    doi: paper.externalIds?.DOI,
    arxiv_id: paper.externalIds?.ArXiv,
    authors: uniqueNonEmpty((paper.authors || []).map((author: any) => author?.name)),
    year: Number(paper.year) || undefined,
    venue: paper.venue || undefined,
    pdf_url: paper.openAccessPdf?.url,
  }));
}

export async function openAlexSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0 (mailto:12312405@mail.sustech.edu.cn)" },
  });
  if (!resp.ok) throw new Error(`OpenAlex API error: ${resp.status}`);
  const data = await resp.json();
  const works = data.results ?? [];
  return works.map((work: any) => ({
    title: work.display_name ?? "(No title)",
    url: work.doi ? work.doi : (work.id ?? ""),
    snippet: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index).slice(0, 500) : (work.display_name ?? ""),
    score: work.relevance_score ? Math.min(1.0, work.relevance_score / 1000) : 0.5,
    provider: "OpenAlex",
    doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
    authors: uniqueNonEmpty((work.authorships || []).map((authorship: any) => authorship?.author?.display_name)),
    year: Number(work.publication_year) || undefined,
    venue: work.primary_location?.source?.display_name || undefined,
    pdf_url: work.best_oa_location?.pdf_url || work.primary_location?.pdf_url || undefined,
    arxiv_id: work.ids?.arxiv ? normalizeArxiv(work.ids.arxiv) : undefined,
  }));
}

export async function europePmcSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(query)}&format=json&pageSize=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0 (mailto:12312405@mail.sustech.edu.cn)" },
  });
  if (!resp.ok) throw new Error(`Europe PMC API error: ${resp.status}`);
  const data = await resp.json();
  const results = data.resultList?.result ?? [];
  return results.map((item: any) => ({
    title: item.title ?? "(No title)",
    url: item.doi ? `https://doi.org/${item.doi}` : (item.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${item.pmid}` : ""),
    snippet: item.abstractText || [item.authorString, item.journalTitle, item.pubYear].filter(Boolean).join(" "),
    score: 0.7,
    provider: "Europe PMC",
    doi: item.doi,
    pmid: item.pmid,
    pmcid: item.pmcid,
    authors: uniqueNonEmpty(String(item.authorString || "").split(/,\s*|\s+and\s+/i)),
    year: Number(item.pubYear) || undefined,
    venue: item.journalTitle || undefined,
    pdf_url: item.pmcid ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${item.pmcid}/pdf/` : undefined,
  }));
}

export async function dblpSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://dblp.org/search/publ/api?q=${encodeURIComponent(query)}&format=json&h=${topK}`;
  const resp = await fetchWithRetry(url, { headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0" } });
  if (!resp.ok) throw new Error(`DBLP API error: ${resp.status}`);
  const data = await resp.json();
  const hits = data.result?.hits?.hit ?? [];
  return hits.map((hit: any) => ({
    title: hit.info?.title ?? "(No title)",
    url: hit.info?.url || (hit.info?.doi ? `https://doi.org/${hit.info.doi}` : ""),
    snippet: [hit.info?.authors?.author, hit.info?.venue, hit.info?.year].flat().filter(Boolean).join(" "),
    score: 0.65,
    provider: "DBLP",
    doi: hit.info?.doi,
    authors: uniqueNonEmpty(
      [hit.info?.authors?.author].flat().map((author: any) => typeof author === "string" ? author : author?.text),
    ),
    year: Number(hit.info?.year) || undefined,
    venue: hit.info?.venue || undefined,
  }));
}

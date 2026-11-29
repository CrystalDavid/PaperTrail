import {
  extractArxivId,
  extractDOI,
  normalizeArxiv,
  stableTextHash,
  titleSimilarity,
  uniqueNonEmpty,
} from "../search/identity.ts";
import { loadLiteratureRegistry, saveLiteratureRegistry } from "../storage/registry.ts";
import { parsePdfDocument, validateDownloadedDocumentIdentity } from "./pdf.ts";
import { type PaperIdentityInput, type ParsedDocument } from "../types.ts";
import { workspaceFile } from "../storage/workspace.ts";

export async function discoverExternalPdfCandidates(citedSource: string, metadata: any): Promise<string[]> {
  const candidates = new Set<string>();
  const addCandidate = (rawUrl?: string | null) => {
    if (!rawUrl) return;
    const url = String(rawUrl).trim().replace(/[,.]+$/, "");
    if (!/^https?:\/\//i.test(url)) return;
    candidates.add(url);

    // Derive stable PDF endpoints from common open academic landing pages.
    const openReviewId = url.match(/openreview\.net\/(?:forum|attachment)\?id=([^&#]+)/i)?.[1];
    if (openReviewId) candidates.add(`https://openreview.net/pdf?id=${openReviewId}`);

    const acl = url.match(/^(https?:\/\/aclanthology\.org\/[^?#/]+)\/?(?:[?#].*)?$/i)?.[1];
    if (acl) candidates.add(`${acl}.pdf`);

    const pmlr = url.match(/^(https?:\/\/proceedings\.mlr\.press\/v\d+\/[^?#.]+)\.html/i)?.[1];
    if (pmlr) candidates.add(`${pmlr}.pdf`);

    if (/openaccess\.thecvf\.com\/content\//i.test(url) && /\/html\/.+\.html/i.test(url)) {
      candidates.add(url.replace(/\/html\//i, "/papers/").replace(/\.html(?:[?#].*)?$/i, "_paper.pdf"));
    }

    if (/papers\.nips\.cc\/paper_files\/paper\//i.test(url) && /-Abstract-(?:Conference|Datasets_and_Benchmarks)\.html/i.test(url)) {
      candidates.add(url.replace(/-Abstract-(Conference|Datasets_and_Benchmarks)\.html/i, "-Paper-$1.pdf"));
    }
  };

  const direct = [
    ...(citedSource.match(/https?:\/\/[^\s)]+/gi) || []),
    metadata?.url,
  ];
  for (const url of direct) addCandidate(url);

  const arxivId = extractArxivId(citedSource)
    || metadata?.externalIds?.ArXiv
    || metadata?.external_ids?.ArXiv
    || metadata?.arxiv_id;
  if (arxivId) {
    addCandidate(`https://arxiv.org/pdf/${arxivId}.pdf`);
    addCandidate(`https://export.arxiv.org/pdf/${arxivId}.pdf`);
  }
  for (const url of [
    metadata?.openAccessPdf?.url,
    metadata?.best_oa_location?.pdf_url,
    metadata?.primary_location?.pdf_url,
    ...(metadata?.locations || []).map((location: any) => location?.pdf_url),
  ]) {
    addCandidate(url);
  }

  const title = String(metadata?.title || "").trim();
  if (title) {
    const headers = { "User-Agent": "OpenClaw-Evidence-Tracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" };
    const titleRequests = [
      fetch(`https://api.openalex.org/works?search=${encodeURIComponent(title)}&per-page=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(title)}&limit=5&fields=title,externalIds,openAccessPdf`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.crossref.org/works?query.title=${encodeURIComponent(title)}&rows=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE:%22${encodeURIComponent(title)}%22&format=json&pageSize=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.archives-ouvertes.fr/search/?q=title_t:%22${encodeURIComponent(title)}%22&fl=title_s,fileMain_s,uri_s,doiId_s&rows=5&wt=json`, { headers, signal: AbortSignal.timeout(15000) }),
    ];
    const titleResults = await Promise.allSettled(titleRequests);
    for (const item of titleResults) {
      if (item.status !== "fulfilled" || !item.value.ok) continue;
      const data: any = await item.value.json().catch(() => null);
      const records = data?.results
        || data?.data
        || data?.message?.items
        || data?.resultList?.result
        || data?.response?.docs
        || [];
      for (const record of records) {
        const candidateTitle = String(
          Array.isArray(record?.title) ? record.title[0] : record?.title || record?.display_name || record?.title_s?.[0] || ""
        ).trim();
        if (!candidateTitle || titleSimilarity(title, candidateTitle) < 0.82) continue;
        const discoveredArxiv = record?.externalIds?.ArXiv || record?.external_ids?.ArXiv;
        if (discoveredArxiv) {
          addCandidate(`https://arxiv.org/pdf/${discoveredArxiv}.pdf`);
          addCandidate(`https://export.arxiv.org/pdf/${discoveredArxiv}.pdf`);
        }
        for (const url of [
          record?.openAccessPdf?.url,
          record?.best_oa_location?.pdf_url,
          record?.primary_location?.pdf_url,
          ...(record?.locations || []).map((location: any) => location?.pdf_url),
          ...(record?.link || [])
            .filter((link: any) => /pdf/i.test(link?.["content-type"] || ""))
            .map((link: any) => link?.URL),
          record?.fileMain_s,
          record?.uri_s,
        ]) addCandidate(url);

        const pmcid = String(record?.pmcid || "").replace(/^PMC/i, "");
        if (pmcid) {
          addCandidate(`https://pmc.ncbi.nlm.nih.gov/articles/PMC${pmcid}/pdf/`);
          addCandidate(`https://europepmc.org/articles/PMC${pmcid}?pdf=render`);
        }
      }
    }
  }

  const doi = extractDOI(citedSource);
  if (doi) {
    const headers = { "User-Agent": "OpenClaw-Evidence-Tracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" };
    const requests = [
      fetch(`https://api.openalex.org/works/https://doi.org/${doi}`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=externalIds,openAccessPdf,url`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.unpaywall.org/v2/${doi}?email=12312405@mail.sustech.edu.cn`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.crossref.org/works/${doi}`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:${encodeURIComponent(doi)}&format=json&pageSize=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.datacite.org/dois/${encodeURIComponent(doi)}`, { headers, signal: AbortSignal.timeout(15000) }),
    ];
    const settled = await Promise.allSettled(requests);
    for (const item of settled) {
      if (item.status !== "fulfilled" || !item.value.ok) continue;
      const data: any = await item.value.json().catch(() => null);
      const discoveredArxiv = normalizeArxiv(
        data?.externalIds?.ArXiv
        || data?.external_ids?.ArXiv
        || data?.ids?.arxiv
        || data?.best_oa_location?.landing_page_url,
      );
      if (discoveredArxiv) {
        addCandidate(`https://arxiv.org/pdf/${discoveredArxiv}.pdf`);
        addCandidate(`https://export.arxiv.org/pdf/${discoveredArxiv}.pdf`);
      }
      for (const url of [
        data?.openAccessPdf?.url,
        data?.url,
        data?.best_oa_location?.url_for_pdf,
        data?.best_oa_location?.pdf_url,
        data?.primary_location?.pdf_url,
        ...(data?.locations || []).map((location: any) => location?.pdf_url),
        ...(data?.oa_locations || []).map((location: any) => location?.url_for_pdf),
        ...(data?.message?.link || [])
          .filter((link: any) => /pdf/i.test(link?.["content-type"] || ""))
          .map((link: any) => link?.URL),
        data?.message?.resource?.primary?.URL,
        data?.message?.URL,
        data?.data?.attributes?.url,
        ...(Array.isArray(data?.data?.attributes?.contentUrl)
          ? data.data.attributes.contentUrl
          : [data?.data?.attributes?.contentUrl]),
      ]) addCandidate(url);

      for (const result of data?.resultList?.result || []) {
        const pmcid = String(result.pmcid || "").replace(/^PMC/i, "");
        if (pmcid) {
          addCandidate(`https://pmc.ncbi.nlm.nih.gov/articles/PMC${pmcid}/pdf/`);
          addCandidate(`https://europepmc.org/articles/PMC${pmcid}?pdf=render`);
        }
      }
    }

    if (/^10\.1101\//i.test(doi)) {
      addCandidate(`https://www.biorxiv.org/content/${doi}.full.pdf`);
      addCandidate(`https://www.medrxiv.org/content/${doi}.full.pdf`);
    }

    // DOI content negotiation sometimes resolves directly to a PDF.
    addCandidate(`https://doi.org/${doi}`);
  }
  return [...candidates];
}

export async function downloadFirstValidPdf(
  candidates: string[],
  citationId: string,
  canonicalId?: string,
  expectedIdentity: PaperIdentityInput = {},
): Promise<ParsedDocument> {
  const { access, mkdir, unlink, writeFile } = await import("fs/promises");
  const { dirname, join, resolve } = await import("path");
  const cacheDir = workspaceFile("evidence-cache");
  await mkdir(cacheDir, { recursive: true });
  const registry = await loadLiteratureRegistry();
  const registryRecord = canonicalId
    ? registry.find(record => record.canonical_id === canonicalId)
    : undefined;
  const errors: string[] = [];
  const identityConflicts: string[] = [];

  if (registryRecord?.fulltext_path) {
    try {
      await access(registryRecord.fulltext_path);
      const cachedDocument = await parsePdfDocument(registryRecord.fulltext_path);
      const identity = validateDownloadedDocumentIdentity(cachedDocument, expectedIdentity);
      if (identity.valid) return cachedDocument;
      identityConflicts.push(identity.reason);
      registryRecord.identity_conflicts = [
        ...(registryRecord.identity_conflicts || []),
        {
          detected_at: new Date().toISOString(),
          reason: identity.reason,
          fulltext_path: registryRecord.fulltext_path,
        },
      ].slice(-40);
      if (dirname(resolve(registryRecord.fulltext_path)) === cacheDir) {
        await unlink(registryRecord.fulltext_path).catch(() => undefined);
      }
      registryRecord.fulltext_path = undefined;
      registryRecord.fulltext_sha256 = undefined;
      registryRecord.download_attempts = registryRecord.download_attempts.map((attempt) =>
        attempt.status === "SUCCESS"
          ? { ...attempt, status: "FAILED" as const, error: identity.reason, fulltext_path: undefined }
          : attempt
      );
      await saveLiteratureRegistry(registry);
    } catch {
      registryRecord.fulltext_path = undefined;
      registryRecord.fulltext_sha256 = undefined;
    }
  }

  const successfulUrls = new Set(
    (registryRecord?.download_attempts || [])
      .filter(attempt => attempt.status === "SUCCESS")
      .map(attempt => attempt.url),
  );
  const failedUrls = new Set(
    (registryRecord?.download_attempts || [])
      .filter(attempt => attempt.status === "FAILED")
      .map(attempt => attempt.url),
  );
  const orderedCandidates = uniqueNonEmpty([
    ...successfulUrls,
    ...(registryRecord?.pdf_urls || []),
    ...candidates.filter(url => !failedUrls.has(url)),
    ...candidates.filter(url => failedUrls.has(url)),
  ]);
  const tryCandidate = async (url: string): Promise<{ url: string; bytes: Buffer } | null> => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(url, {
          redirect: "follow",
          headers: {
            "User-Agent": "Mozilla/5.0 OpenClaw-Evidence-Tracker/2.0",
            "Accept": "application/pdf, application/octet-stream;q=0.9, */*;q=0.1",
          },
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("response is not PDF");
        return { url, bytes };
      } catch (error: any) {
        errors.push(`${url} attempt ${attempt}: ${error.message}`);
        if (registryRecord) {
          registryRecord.download_attempts = [
            ...registryRecord.download_attempts.filter(item => item.url !== url),
            { url, status: "FAILED" as const, attempted_at: new Date().toISOString(), error: error.message },
          ].slice(-80);
          registryRecord.updated_at = new Date().toISOString();
        }
      }
    }
    return null;
  };

  // Probe independent hosts in small parallel batches. This keeps retries
  // thorough without forcing the user to wait for every dead host serially.
  for (let index = 0; index < orderedCandidates.length; index += 4) {
    const batch = orderedCandidates.slice(index, index + 4);
    const results = await Promise.all(batch.map(tryCandidate));
    for (const successful of results.filter((result): result is { url: string; bytes: Buffer } => result !== null)) {
      const fileKey = canonicalId ? `paper-${stableTextHash(canonicalId)}` : citationId;
      const path = join(cacheDir, `${fileKey}.pdf`);
      await writeFile(path, successful.bytes);
      const document = await parsePdfDocument(path);
      const identity = validateDownloadedDocumentIdentity(document, expectedIdentity);
      if (!identity.valid) {
        identityConflicts.push(`${successful.url}: ${identity.reason}`);
        await unlink(path).catch(() => undefined);
        if (registryRecord) {
          registryRecord.identity_conflicts = [
            ...(registryRecord.identity_conflicts || []),
            {
              detected_at: new Date().toISOString(),
              reason: identity.reason,
              url: successful.url,
            },
          ].slice(-40);
          registryRecord.download_attempts = [
            ...registryRecord.download_attempts.filter(item => item.url !== successful.url),
            { url: successful.url, status: "FAILED" as const, attempted_at: new Date().toISOString(), error: identity.reason },
          ].slice(-80);
          registryRecord.updated_at = new Date().toISOString();
          await saveLiteratureRegistry(registry);
        }
        continue;
      }
      if (registryRecord) {
        registryRecord.pdf_urls = uniqueNonEmpty([...registryRecord.pdf_urls, successful.url]);
        registryRecord.download_attempts = [
          ...registryRecord.download_attempts.filter(item => item.url !== successful.url),
          { url: successful.url, status: "SUCCESS" as const, attempted_at: new Date().toISOString(), fulltext_path: path },
        ].slice(-80);
        registryRecord.fulltext_path = path;
        registryRecord.fulltext_sha256 = document.sha256;
        registryRecord.updated_at = new Date().toISOString();
        await saveLiteratureRegistry(registry);
      }
      return document;
    }
  }
  if (registryRecord) await saveLiteratureRegistry(registry);
  if (identityConflicts.length > 0) {
    throw new Error(`IDENTITY_CONFLICT after rejecting mismatched PDF files: ${identityConflicts.slice(-6).join("; ")}`);
  }
  throw new Error(
    `FULLTEXT_DOWNLOAD_BLOCKED after discovery via direct/official URLs, arXiv, OpenAlex, Semantic Scholar, Unpaywall, CrossRef, Europe PMC/PMC, DataCite, HAL, and supported conference repositories: ${errors.slice(-12).join("; ") || "no usable PDF candidates discovered"}`
  );
}

import { fetchWithRetry } from "./http.ts";

export async function fetchArxivMetadata(arxivId: string, _retryFetch: (url: string, options: any, maxRetries?: number) => Promise<Response>): Promise<any | null> {
  const apiUrl = `https://export.arxiv.org/api/query?id_list=${arxivId}&max_results=1`;
  const headers = { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' };

  const stripHtml = (value: string) => value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  const fetchExportApi = async () => {
    const response = await fetchWithRetry(apiUrl, { headers }, 0, 6000);
    if (response.ok) {
      const xmlText = await response.text();
      const entryMatch = xmlText.match(/<entry>([\s\S]*?)<\/entry>/);
      if (entryMatch) {
        const entryXml = entryMatch[1];
        const titleMatch = entryXml.match(/<title>(.*?)<\/title>/s);
        const abstractMatch = entryXml.match(/<summary>(.*?)<\/summary>/s);
        const authorMatch = entryXml.matchAll(/<name>(.*?)<\/name>/g);
        const publishedMatch = entryXml.match(/<published>(.*?)<\/published>/);

        return {
          title: titleMatch ? titleMatch[1].trim().replace(/\s+/g, ' ') : '',
          abstract: abstractMatch ? abstractMatch[1].trim().replace(/\s+/g, ' ') : '',
          authors: Array.from(authorMatch, m => ({ name: m[1].trim() })),
          year: publishedMatch ? parseInt(publishedMatch[1].substring(0, 4)) : null,
          externalIds: { ArXiv: arxivId },
          url: `https://arxiv.org/abs/${arxivId}`,
        };
      }
    }
    return null;
  };

  const fetchAbsPage = async () => {
    const response = await fetchWithRetry(`https://arxiv.org/abs/${arxivId}`, { headers }, 0, 6000);
    if (response.ok) {
      const html = await response.text();
      const titleMatch =
        html.match(/<meta\s+name="citation_title"\s+content="([^"]+)"/i) ||
        html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
        html.match(/<h1 class="title[^"]*">\s*<span[^>]*>Title:<\/span>\s*([^<]+)<\/h1>/i);
      const abstractMatch =
        html.match(/<meta\s+name="citation_abstract"\s+content="([^"]+)"/i) ||
        html.match(/<blockquote class="abstract[^"]*">[\s\S]*?<span[^>]*>Abstract:<\/span>([\s\S]*?)<\/blockquote>/i);
      const authorMatches = Array.from(html.matchAll(/<meta\s+name="citation_author"\s+content="([^"]+)"/gi));
      const dateMatch = html.match(/<meta\s+name="citation_date"\s+content="(\d{4})\//i);

      return {
        title: titleMatch ? stripHtml(titleMatch[1]) : '',
        abstract: abstractMatch ? stripHtml(abstractMatch[1]) : '',
        authors: authorMatches.map(m => ({ name: stripHtml(m[1]) })),
        year: dateMatch ? parseInt(dateMatch[1]) : null,
        externalIds: { ArXiv: arxivId },
        url: `https://arxiv.org/abs/${arxivId}`,
      };
    }
    return null;
  };

  const attempts = [
    fetchAbsPage().catch((err) => {
      console.error('    arXiv abs page failed:', err);
      return null;
    }),
    fetchExportApi().catch((err) => {
      console.error('    arXiv export API failed:', err);
      return null;
    }),
  ];

  const firstValid = await new Promise<any | null>((resolve) => {
    let pending = attempts.length;
    let resolved = false;
    const finish = (metadata: any | null) => {
      if (!resolved && metadata?.title) {
        resolved = true;
        resolve(metadata);
      }
    };

    for (const attempt of attempts) {
      attempt
        .then(finish)
        .finally(() => {
          pending -= 1;
          if (!resolved && pending === 0) {
            resolved = true;
            resolve(null);
          }
        });
    }

    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    }, 7000);
  });

  if (firstValid) {
    return firstValid;
  }

  return null;
}

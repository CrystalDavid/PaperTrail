import { querySources, sourceNames, type SemanticCache, type Source } from "./discovery.ts";

import { Type } from "@sinclair/typebox";

interface ListedPaper {
  title: string;
  authors: string[];
  year: number | null;
  citations: number;
  venue: string | null;
  url: string | null;
  doi: string | null;
  abstract: string | null;
  source?: string;
}

// ===================== 输入校验 =====================
function validateQuery(query: string): string {
  if (!query || query.trim().length < 3) {
    throw new Error("搜索关键词至少需要3个字符");
  }
  return query.trim().slice(0, 200);
}

function normalizeYear(
  startYear?: number,
  endYear?: number,
  yearRange?: string
): { start: number | undefined; end: number | undefined } {
  if (yearRange) {
    const match = yearRange.match(/last(\d+)/);
    if (match) {
      const now = new Date().getFullYear();
      const years = parseInt(match[1], 10);
      if (!isNaN(years) && years > 0) {
        return { start: now - years, end: now };
      }
    }
  }
  return { start: startYear, end: endYear };
}

function formatPapersResponse(
  query: string,
  papers: ListedPaper[],
  error?: string,
  usedApiKey?: boolean
): string {
  let text = `🔍 搜索: "${query}"\n\n`;

  if (error) {
    text += `❌ ${error}\n`;
    return text;
  }

  if (!papers || papers.length === 0) {
    text += "❌ 未找到相关论文\n\n";
    text += "💡 建议：\n";
    text += "1. 尝试使用更具体的关键词\n";
    text += "2. 检查网络连接是否正常\n";
    if (!usedApiKey) {
      text += "\n3. 配置免费 API Key 可获得更高频率限制：\n";
      text += "   `openclaw config set plugins.entries.openclaw-evidence-tracker.config.semanticScholarApiKey \"your-key\"`\n";
      text += "   免费获取: https://www.semanticscholar.org/product/api\n";
    }
    return text;
  }

  if (!usedApiKey) {
    text += "⚠️ 当前使用 Semantic Scholar 公共接口，可能遇到限流。\n\n";
  }

  for (let i = 0; i < Math.min(papers.length, 15); i++) {
    const p = papers[i];
    text += `${i + 1}. **${p.title}**\n`;
    if (p.authors.length > 0) {
      const authorsStr = p.authors.length > 3
        ? `${p.authors.slice(0, 3).join(", ")} 等`
        : p.authors.join(", ");
      text += `   作者: ${authorsStr}\n`;
    }
    text += `   年份: ${p.year || "未知"} | 引用: ${p.citations}\n`;
    if (p.venue) text += `   期刊/会议: ${p.venue}\n`;

    // 显示摘要
    if (p.abstract) {
      const shortAbstract = p.abstract.length > 200
        ? p.abstract.slice(0, 200) + "..."
        : p.abstract;
      text += `   📄 摘要: ${shortAbstract}\n`;
    }

    if (p.doi) text += `   DOI: https://doi.org/${p.doi}\n`;
    text += "\n";
  }

  if (papers.length > 15) {
    text += `... 还有 ${papers.length - 15} 篇论文未显示\n`;
  }

  return text;
}

// ===================== 主搜索 =====================
async function searchPapers(
  query: string,
  maxResults: number,
  apiKey?: string,
  startYear?: number,
  endYear?: number,
  yearRange?: string,
  sources: Source[] = defaultPaperSources,
  cache?: SemanticCache
) {
  const safeQuery = validateQuery(query);
  const { start, end } = normalizeYear(startYear, endYear, yearRange);

  const { results, errors, succeeded } = await querySources(safeQuery, maxResults, sources, apiKey, start, end, cache);
  const ranked = results.slice(0, maxResults).map(result => ({
    title: result.title, authors: result.authors || [], year: result.year ?? null,
    citations: result.citations ?? 0, venue: result.venue ?? null, url: result.url || null,
    doi: result.doi ?? null, abstract: result.abstract ?? null,
    source: sources.find(source => sourceNames[source] === result.provider),
  }));
  const text = formatPapersResponse(safeQuery, ranked, ranked.length === 0 ? errors.join("; ") : undefined, !!apiKey?.trim())
    + (errors.length > 0 ? `\nPartial source failures: ${errors.join("; ")}\n` : "");

  const details = {
    success: ranked.length > 0,
    query: safeQuery,
    total: ranked.length,
    usedApiKey: !!apiKey?.trim(),
    providersSucceeded: sources.filter(source => succeeded.includes(sourceNames[source])),
    providerErrors: errors,
    papers: ranked.slice(0, 50).map(p => ({
      title: p.title,
      authors: p.authors,
      year: p.year,
      citations: p.citations,
      doi: p.doi,
      url: p.url,
      abstract: p.abstract,
      source: p.source
    }))
  };
  return { content: [{ type: "text", text }, { type: "text", text: JSON.stringify(details) }], details };
}

const defaultPaperSources: Source[] = ["semantic", "arxiv", "pubmed"];

export function registerPaperTools(api: any, config: { defaultSources?: Source[]; maxResults?: number; semanticScholarApiKey?: string }) {
  const cache: SemanticCache = new Map();
  const maxResults = Math.max(1, Math.min(config.maxResults ?? 10, 50));
  const apiKey = config.semanticScholarApiKey?.trim();
  const defaultSources = config.defaultSources?.length ? config.defaultSources : defaultPaperSources;

  api.registerTool({
    name: "search_papers",
    label: "Search papers",
    description: "Search academic papers by keywords. Returns title, authors, year, citations, DOI, abstract, and links.",

    parameters: Type.Object({
      query: Type.String({ description: "Search keywords (at least 3 characters)" }),
      startYear: Type.Optional(Type.Number({ description: "Start year filter" })),
      endYear: Type.Optional(Type.Number({ description: "End year filter" })),
      yearRange: Type.Optional(Type.String({ description: "e.g., 'last5' for recent 5 years" }))
    }),

    async execute(_: string, params: { query: string; startYear?: number; endYear?: number; yearRange?: string }) {
      try {
        return await searchPapers(
          params.query,
          maxResults,
          apiKey,
          params.startYear,
          params.endYear,
          params.yearRange,
          defaultSources,
          cache
        );
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : "未知错误";
        return {
          content: [{ type: "text", text: `❌ 搜索失败: ${errorMsg}` }]
        };
      }
    }
  });

  // 新增：基于摘要筛选论文的工具
  api.registerTool({
    name: "filter_papers_by_abstract",
    label: "Filter papers by abstract",
    description: "Filter search results based on abstract content keywords",

    parameters: Type.Object({
      papers: Type.Array(Type.Any(), { description: "Array of paper objects from search results" }),
      keywords: Type.Array(Type.String(), { description: "Keywords to search in abstracts" }),
      matchAll: Type.Optional(Type.Boolean({ description: "Require all keywords (AND) instead of any (OR)" }))
    }),

    async execute(_: string, params: { papers: ListedPaper[]; keywords: string[]; matchAll?: boolean }) {
      const { papers, keywords, matchAll = false } = params;

      const filtered = papers.filter((paper: ListedPaper) => {
        if (!paper.abstract) return false;

        const abstractLower = paper.abstract.toLowerCase();

        if (matchAll) {
          return keywords.every(kw => abstractLower.includes(kw.toLowerCase()));
        } else {
          return keywords.some(kw => abstractLower.includes(kw.toLowerCase()));
        }
      });

      let text = `📊 筛选结果：\n`;
      text += `• 原始论文数：${papers.length}\n`;
      text += `• 筛选后论文数：${filtered.length}\n`;
      text += `• 筛选条件：摘要${matchAll ? '同时包含' : '包含任一'}关键词 "${keywords.join('", "')}"\n\n`;

      if (filtered.length > 0) {
        text += `📄 符合条件的论文：\n\n`;
        filtered.slice(0, 10).forEach((paper: ListedPaper, idx: number) => {
          text += `${idx + 1}. **${paper.title}**\n`;
          if (paper.authors.length > 0) {
            text += `   作者: ${paper.authors.slice(0, 3).join(", ")}\n`;
          }
          text += `   年份: ${paper.year || "未知"} | 引用: ${paper.citations}\n\n`;
        });

        if (filtered.length > 10) {
          text += `... 还有 ${filtered.length - 10} 篇论文\n`;
        }
      }

      const details = {
        originalCount: papers.length,
        filteredCount: filtered.length,
        keywords,
        matchAll,
        papers: filtered.map(p => ({
          title: p.title,
          authors: p.authors,
          year: p.year,
          citations: p.citations,
          doi: p.doi,
          abstract: p.abstract
        }))
      };
      return { content: [{ type: "text", text }, { type: "text", text: JSON.stringify(details) }], details };
    }
  });
}

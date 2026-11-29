import { classifyErrorType } from "../evidence/claims.ts";
import {
  type Citation,
  type EvidenceSession,
  type VerificationVerdict,
  type VerifiedCitation,
} from "../types.ts";

export function verdictBadge(verdict: "GREEN" | "YELLOW" | "RED"): string {
  const styles = {
    GREEN: "color:#15803d;font-weight:700;",
    YELLOW: "color:#a16207;font-weight:700;",
    RED: "color:#b91c1c;font-weight:700;",
  };
  return `<span style="${styles[verdict]}">&#9679; ${verdict}</span>`;
}

function colorizeVerdicts(markdown: string): string {
  const normalized = markdown
    .replace(/<span\b[^>]*>\s*(?:\u25cf|&#9679;)\s*(GREEN|YELLOW|RED)\s*<\/span>/gi, "$1")
    .replace(/(?:\u25cf|&#9679;)\s*(GREEN|YELLOW|RED)\b/g, "$1");
  return normalized.replace(/\b(GREEN|YELLOW|RED)\b/g, (match) => verdictBadge(match as VerificationVerdict));
}
function prepareIdeasMarkdown(ideasMarkdown: string, fallbackTitle: string): { title: string; body: string } {
  let body = ideasMarkdown.trim();
  let title = fallbackTitle.trim() || "证据链追踪报告";

  const h1 = body.match(/^#\s+(.+?)\s*$/m);
  if (h1) {
    title = h1[1].trim();
    body = body.replace(h1[0], "").trim();
  }

  body = body
    .replace(
      /(?:^|\n)###\s*中英文标题\s*\n\*\*.+?\*\*\s*\/\s*\*.+?\*\s*(?=\n|$)/g,
      "\n"
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, body: colorizeVerdicts(body) };
}

function evidenceSourceType(cit: Pick<Citation, "source_type">): "PDF" | "External" {
  return cit.source_type === "uploaded_pdf" ? "PDF" : "External";
}

export function blockedBadge(): string {
  return '<span style="color:#6b7280;font-weight:700;">&#9679; BLOCKED</span>';
}

export function evidenceStatusBadge(citation: VerifiedCitation): string {
  return citation.verification_status === "BLOCKED"
    ? blockedBadge()
    : verdictBadge(citation.verdict || "RED");
}

function synchronizeIdeaVerdicts(markdown: string, citations: VerifiedCitation[]): string {
  const statusByCitation = new Map<string, VerificationVerdict | "BLOCKED">(citations.map((citation) => [
    citation.citation_id,
    citation.verification_status === "BLOCKED" ? "BLOCKED" : (citation.verdict || "RED"),
  ]));
  return markdown
    .split("\n")
    .map((line) => {
      const citationId = line.match(/\bCIT-\d{3}\b/)?.[0];
      const status = citationId ? statusByCitation.get(citationId) : undefined;
      if (!status) return line;
      const badge = status === "BLOCKED" ? blockedBadge() : verdictBadge(status);
      return line
        .replace(/<span\b[^>]*>\s*(?:\u25cf|&#9679;)\s*(?:GREEN|YELLOW|RED|BLOCKED)\s*<\/span>/gi, badge)
        .replace(/\b(?:GREEN|YELLOW|RED|BLOCKED)\b/g, status);
    })
    .join("\n");
}

export function buildEvidenceReport(session: EvidenceSession, ideasMarkdown = ""): string {
  const preparedIdeas = prepareIdeasMarkdown(ideasMarkdown, session.idea_title || session.source_paper);
  preparedIdeas.body = synchronizeIdeaVerdicts(preparedIdeas.body, session.verified_citations);
  const completed = session.verified_citations.filter((c) => c.verification_status !== "BLOCKED");
  const stats = {
    total: session.verified_citations.length,
    green: completed.filter((c) => c.verdict === "GREEN").length,
    yellow: completed.filter((c) => c.verdict === "YELLOW").length,
    red: completed.filter((c) => c.verdict === "RED").length,
    blocked: session.verified_citations.filter((c) => c.verification_status === "BLOCKED").length,
    external: session.verified_citations.filter((c) => evidenceSourceType(c) === "External").length,
    pdf: session.verified_citations.filter((c) => evidenceSourceType(c) === "PDF").length,
  };

  let md = `# ${preparedIdeas.title}\n\n`;
  md += `- **会话 ID**：${session.session_id}\n`;
  md += `- **源论文**：${session.source_paper}\n`;
  md += `- **生成主题**：${session.idea_title}\n`;
  md += `- **开始时间**：${session.started_at}\n\n`;

  md += `## 第一部分：新的 idea 及其证据\n\n`;
  if (preparedIdeas.body) {
    md += `${preparedIdeas.body}\n\n`;
  } else {
    md += `> 本次工具调用未传入第一部分正文。请在调用 generate_evidence_report 时通过 ideas_markdown 参数传入 3 个 idea 的中文说明、关键 claim 与证据表。\n\n`;
  }

  md += `## 第二部分：证据链追踪报告\n\n`;

  md += `### 统计摘要\n\n`;
  md += `- **证据总数**：${stats.total}\n`;
  md += `- ${verdictBadge("GREEN")}（直接支持）：${stats.green}\n`;
  md += `- ${verdictBadge("YELLOW")}（部分支持 / 合理推断）：${stats.yellow}\n`;
  md += `- ${verdictBadge("RED")}（不支持 / 错源 / 矛盾）：${stats.red}\n`;
  md += `- ${blockedBadge()}（多源全文获取或解析仍受阻，未作科学裁决）：${stats.blocked}\n`;
  md += `- **PDF 内证据**：${stats.pdf}\n`;
  md += `- **外部英文文献证据**：${stats.external}\n\n`;

  md += `### 判定边界\n\n`;
  md += `- ${verdictBadge("GREEN")}：来源直接支持该具体 claim，且 claim 强度不超过证据；外部论文真实存在本身不等于 claim 为 GREEN。\n`;
  md += `- ${verdictBadge("YELLOW")}：来源真实且相关，但属于合理推断、方法迁移、类比支持、未测试的新 idea、性能预期、机制猜想，或当前只能验证摘要/元数据。\n`;
  md += `- ${verdictBadge("RED")}：多源检索后仍找不到来源、错源、虚构 DOI/arXiv/URL、严重 overclaim、mis-citation、contradiction，或来源无法支持该 claim。\n\n`;
  md += `- ${blockedBadge()}：插件已轮询配置的开放全文来源并重试，但仍无法取得或解析全文。它是工程状态，不得伪装成 YELLOW/RED，也不得通过更换 claim 或论文来消除。\n\n`;

  md += `### 质量检查\n\n`;
  md += `- **最低证据数要求**：${stats.total >= 15 ? "通过" : "未通过"}（${stats.total}/15）\n`;
  md += `- **外部英文文献要求**：${stats.external >= 6 ? "通过" : "未通过"}（${stats.external}/6）\n`;
  md += `- **是否存在推理性/未验证 claim**：${stats.yellow > 0 ? "有，已标 YELLOW" : "未发现或未记录；若报告包含新假设、预期收益或方法迁移，应复核是否误标 GREEN"}\n\n`;

  md += `### 逐条证据核验\n\n`;

  for (const cit of session.verified_citations) {
    // CHANGE 1: Show full claim instead of truncated preview
    const claimText = cit.claim || "(No claim)";
    md += `#### ${evidenceStatusBadge(cit)} ${cit.citation_id}: ${claimText}\n\n`;
    md += `**引用来源**：${cit.cited_source || "(无来源)"}\n\n`;
    md += `**来源类型**：${evidenceSourceType(cit) === "PDF" ? "上传 PDF 内证据" : "外部英文文献全文"}\n\n`;
    md += `**证据位置 / 上下文**：${cit.context || "(无上下文)"}\n\n`;
    md += `**判定**：${evidenceStatusBadge(cit)}（支持度：${(cit.support_level * 100).toFixed(0)}%）\n\n`;
    md += `**核验状态**：${cit.verification_status || "VERIFIED"}\n\n`;
    if (cit.fulltext_path) md += `**实际核验全文**：\`${cit.fulltext_path}\`\n\n`;
    if (cit.evidence_excerpts?.length) {
      md += `**实际全文证据片段**：\n\n`;
      for (const excerpt of cit.evidence_excerpts) {
        md += `- 第 ${excerpt.page_number} 页（BM25 ${Number(excerpt.bm25_score || 0).toFixed(2)}，向量 ${(Number(excerpt.vector_score || 0) * 100).toFixed(0)}%，召回 ${(excerpt.retrieval_sources || ["lexical"]).join("+")}）：${excerpt.text.replace(/\n/g, " ").slice(0, 500)}\n`;
      }
      md += `\n`;
    }

    // CHANGE 2: Classify non-GREEN citations
    if (cit.verification_status === "BLOCKED") {
      md += `**问题类型**：Full-text retrieval blocked\n\n`;
    } else if (cit.verification_status === "IDENTITY_CONFLICT") {
      md += `**问题类型**：IDENTITY_CONFLICT（下载文件与目标论文身份不一致，污染缓存已删除）\n\n`;
    } else if (cit.verdict !== "GREEN") {
      const errorType = classifyErrorType(cit.verification_reason || "");
      md += `**问题类型**：${errorType}\n\n`;
    }

    md += `**判定理由**：${cit.verification_reason || "(无理由)"}\n\n`;

    if (cit.actual_source_title) {
      md += `**实际核验来源**：[${cit.actual_source_title}](${cit.actual_source_url || "#"})\n\n`;
    }

    md += `---\n\n`;
  }

  // CHANGE 3: Add Evidence Table
  md += `### Evidence Table\n\n`;
  md += `| Case ID | Claim | 来源类型 | Cited Evidence / URL | Verdict | 问题类型 | Explanation |\n`;
  md += `|---------|-------|-------------|----------------|---------|------------|-------------|\n`;

  for (const cit of session.verified_citations) {
    const caseId = cit.citation_id;
    const claim = (cit.claim || "").replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 80) + "...";
    const evidenceText = [cit.cited_source, cit.actual_source_url].filter(Boolean).join(" | URL: ");
    const evidence = evidenceText.replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 120) + (evidenceText.length > 120 ? "..." : "");
    const sourceType = evidenceSourceType(cit) === "PDF" ? "上传 PDF 内证据" : "外部英文文献全文";
    const verdict = evidenceStatusBadge(cit);
    const errorType = cit.verification_status === "BLOCKED"
      ? "Full-text retrieval blocked"
      : cit.verification_status === "IDENTITY_CONFLICT"
        ? "IDENTITY_CONFLICT"
      : cit.verdict !== "GREEN"
        ? classifyErrorType(cit.verification_reason || "")
        : "N/A";
    const explanation = (cit.verification_reason || "").replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 100) + "...";

    md += `| ${caseId} | ${claim} | ${sourceType} | ${evidence} | ${verdict} | ${errorType} | ${explanation} |\n`;
  }

  md += `\n`;

  return md;
}

// Helper function to classify error types for non-GREEN citations

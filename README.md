# OpenClaw Evidence Tracker

面向科研 Agent 的可验证证据链追踪插件。项目接收论文 PDF 和研究 Idea，将 Idea 拆解为原子 Claim，独立检索并下载外部论文全文，再对每条 Claim 给出可复核的证据定位和审计结果。

本仓库是公开源码快照，不包含任何 API Key、QQBot 凭据、用户会话、下载论文、缓存或生成报告。

## 核心能力

- 解析用户上传的 PDF，并基于真实全文验证论文内证据。
- 使用 arXiv、Semantic Scholar、OpenAlex、CrossRef、Europe PMC、PubMed、DBLP 等来源发现和确认外部论文。
- 下载外部论文全文，并校验首页标题、DOI 和 arXiv ID，阻止错误 PDF 污染缓存。
- 使用 BM25、向量召回、页码/章节提示、数值匹配和 LLM entailment 进行全文 Claim 审计。
- 将 Claim 标记为：
  - `GREEN`：全文直接支持。
  - `YELLOW`：全文仅支持较弱结论、类比或合理推断。
  - `RED`：全文不支持、与 Claim 冲突，或论文身份错误。
  - `BLOCKED`：已尝试全部下载路径，但工程原因导致无法获得可用全文。
- 以 Markdown 生成包含研究 Idea、Evidence ID、来源 URL 和逐条审计详情的报告。

## 工作流

```text
上传 PDF
  -> start_evidence_tracking
  -> search_literature / search_papers
  -> Agent 生成 Idea 并拆分原子 Claim
  -> record_citation
  -> verify_evidence_chain
  -> generate_evidence_report
```

证据发现与证据验证相互独立。搜索结果、摘要、Agent 提供的引句和页码都只能作为候选线索，最终 verdict 必须基于实际 PDF 全文。

## 仓库结构

```text
extensions/
  openclaw-evidence-tracker/   # 证据记录、全文下载、身份校验、Claim 审计与报告生成
  paper-search/                # 冗余学术检索工具
```

## 安装

将两个插件目录复制到 OpenClaw 的扩展目录：

```text
~/.openclaw/extensions/openclaw-evidence-tracker
~/.openclaw/extensions/paper-search
```

分别安装依赖：

```bash
cd ~/.openclaw/extensions/openclaw-evidence-tracker
npm install

cd ../paper-search
npm install
```

随后重启 OpenClaw Gateway。具体工具调用规范见：

- [`extensions/openclaw-evidence-tracker/skills/evidence-tracker/SKILL.md`](extensions/openclaw-evidence-tracker/skills/evidence-tracker/SKILL.md)

## 安全说明

- 不要提交 `openclaw.json`、`.env`、API Key、Bot Secret 或 Gateway Token。
- 不要提交用户上传的论文、生成报告、会话记录和全文缓存。
- 外部全文下载失败必须保留为 `BLOCKED`，不得为了得到更好看的结果替换 Claim 或论文。

## Source Snapshot

该公开快照对应私有开发仓库提交：

```text
bace4c0 Fix decimal percentage evidence matching
```

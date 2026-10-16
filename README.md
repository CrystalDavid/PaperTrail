# OpenClaw Evidence Tracker

为科研 Agent 提供论文检索、全文证据核验和引用报告的 OpenClaw 插件。上传一篇 PDF，从研究想法出发，逐条检查引用文献是否支持其中的论断。

## 功能

- **文献发现**：检索 arXiv、Semantic Scholar、OpenAlex、CrossRef、Europe PMC、PubMed 和 DBLP，按 DOI、arXiv ID 与标题合并重复论文。
- **全文获取**：下载论文 PDF，核对标题和标识符，解析页码与正文。
- **Claim 核验**：结合 BM25、向量召回、章节提示、数值匹配与 LLM entailment，定位支持或反驳论断的原文。
- **证据报告**：输出 Markdown 报告，包含研究想法、引用来源、证据位置和逐条核验结果。

## 安装

需要已安装的 OpenClaw 和 npm。

```bash
git clone https://github.com/CrystalDavid/OpenClaw-Evidence-Tracker.git
cd OpenClaw-Evidence-Tracker
```

将 `extensions/` 下的两个目录复制到 OpenClaw 扩展目录，使目录结构如下：

```text
~/.openclaw/extensions/
├── openclaw-evidence-tracker/
└── paper-search/
```

Windows 的对应位置是 `%USERPROFILE%\.openclaw\extensions`。然后分别安装依赖：

```bash
cd ~/.openclaw/extensions/openclaw-evidence-tracker
npm install
cd ../paper-search
npm install
```

重启 OpenClaw Gateway，使插件与工具加载。模型使用 OpenClaw 中已有的供应商配置；`paper-search` 的可选配置见 [插件清单](extensions/paper-search/openclaw.plugin.json)。

## 使用

在 OpenClaw 会话中上传论文 PDF，并给出任务，例如：

> 基于这篇论文提出三个研究想法，检索相关工作，并检查每个关键论断是否有全文证据支持，最后生成证据报告。

Agent 按以下顺序调用工具：

```text
start_evidence_tracking       创建会话并解析上传的 PDF
search_literature / search_papers
                             检索相关论文
record_citation              记录原子 Claim 与引用
verify_evidence_chain        获取全文并核验
generate_evidence_report     导出 Markdown 报告
```

完整参数与示例见 [工具使用指南](extensions/openclaw-evidence-tracker/skills/evidence-tracker/SKILL.md)。

## 如何阅读结果

| 状态 | 含义 |
| --- | --- |
| `GREEN` | 论文全文直接支持该 Claim |
| `YELLOW` | 全文支持较弱结论、类比或推断 |
| `RED` | 全文不支持、存在冲突，或引用的论文身份不匹配 |
| `BLOCKED` | 已尝试配置的全文获取路径，仍未获得可用 PDF |

检索负责找到候选文献，核验负责检查实际全文。每条结果都可以沿报告中的来源和证据位置复查。

## 代码结构

| 目录 | 内容 |
| --- | --- |
| [openclaw-evidence-tracker](extensions/openclaw-evidence-tracker/) | 证据会话、全文下载、身份校验、Claim 核验与报告生成 |
| [paper-search](extensions/paper-search/) | 独立的学术检索工具 |

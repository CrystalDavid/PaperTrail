# 使用指南

## 工具

| 工具 | 用途 |
| --- | --- |
| `start_evidence_tracking` | 解析上传的 PDF 并开始一次证据会话 |
| `search_literature` | 跨七个数据库检索、按论文身份合并结果，记录当前会话的检索来源 |
| `search_papers` | 独立检索论文，可限定年份；默认使用 Semantic Scholar、arXiv 和 PubMed |
| `filter_papers_by_abstract` | 按关键词筛选候选论文的摘要，支持匹配任一或全部关键词 |
| `record_citation` | 记录待核验的论断、引用及可选页码或章节线索 |
| `verify_evidence_chain` | 校验论文身份，从全文检索证据，逐条核验 |
| `get_session_status` | 查看当前会话的记录和核验进度 |
| `generate_evidence_report` | 导出 Markdown，保留证据位置和未能取得全文的条目 |

`GREEN` 表示全文直接支持论断，`YELLOW` 表示仅部分或间接支持，`RED` 表示不支持、矛盾或身份冲突，`BLOCKED` 表示未取得可核验的全文。检索与筛选所用的摘要只能帮助发现候选论文。[完整核验流程](../skills/evidence-tracker/SKILL.md)

## 配置与文件

插件 ID 沿用 `openclaw-evidence-tracker`。如果设置了插件允许列表，请在列表中保留这个 ID。

在 OpenClaw 的 `plugins.entries.openclaw-evidence-tracker.config` 下设置 `defaultSources` 和 `maxResults`；`search_papers` 默认最多返回 10 篇。可选值见[插件清单](../openclaw.plugin.json)。`search_literature` 还检索 OpenAlex、CrossRef、Europe PMC 和 DBLP。Semantic Scholar 关键词检索可选用同一把 API Key。核验使用 OpenClaw 已配置的、支持聊天补全接口的模型。

插件优先使用 `agents.defaults.workspace` 保存文献记录和缓存。未指定时，使用 OpenClaw 状态目录下的 `workspace/`，通常为 `~/.openclaw/workspace/`。[源码](../src/)按检索、PDF 文档、论断核验、会话、报告和存储分组。

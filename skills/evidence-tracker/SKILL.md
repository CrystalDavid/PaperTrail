---
name: evidence-tracker
description: Search scholarly literature, verify claims against source PDFs, and produce a citation evidence report.
---

# evidence-tracker

Use this skill for research-agent evidence tracking. Discovery and verification are separate:

- OpenClaw/DeepSeek generates ideas using dedicated academic discovery tools. Use `search_literature` as the primary multi-source academic search and `search_papers` for targeted discovery. Do not use general web search for citable-paper discovery.
- The evidence-tracker independently audits every recorded claim. Search results never determine a verdict by themselves.

## Required Workflow

1. Read the uploaded PDF path from the attachment message.
2. Call `start_evidence_tracking` with `source_paper`, `source_pdf_path`, and `idea_title`.
   - The call must succeed and report parsed PDF pages before continuing.
3. Discover relevant external literature using multiple English queries. Use `search_literature` and compare the returned provider observations. Use `search_papers` for alternate queries or year limits; count distinct databases, not tool calls. Search results are candidate leads, never final evidence.
   - Reuse the returned `canonical_id`. The plugin keeps one compact `literature_registry.jsonl`, so the same paper is not counted or downloaded again when another database returns it.
   - Identical normalized queries reuse results only inside the current evidence session. Every new `start_evidence_tracking` session performs fresh external searches, while canonical paper metadata and download locations remain reusable across sessions.
   - A missing result in a broad keyword search is not proof that a paper does not exist. Treat explicit identity lookup failures as `NOT_FOUND` and transport/rate-limit failures as `ERROR`.
4. Generate exactly three research ideas unless the user requests otherwise.
5. Split each idea into precise, checkable claims.
   - Each claim must contain one proposition and cite one paper only. `record_citation` automatically splits compound statements; never bundle several publications into one `cited_source`.
   - The final chain must use at least six genuinely distinct external papers, deduplicated by DOI, arXiv ID, or title. Reusing one paper for several claims does not increase source diversity.
6. Call `record_citation` once per claim and explicitly set:
   - `source_type: "uploaded_pdf"` when evidence is expected inside the user-uploaded PDF.
   - `source_type: "external_literature"` when evidence comes from another paper.
   - `cited_source`: exact title, authors/year, and verified DOI/arXiv/official URL when known.
   - `source_url`: verified official URL or direct PDF URL when available.
   - `context`: why this source is expected to support the claim. Context is a hint, never proof.
   - `page_hint` and `section_hint`: add them when known. They guide BM25/vector retrieval but never restrict the audit to those locations.
7. Call `verify_evidence_chain`.
   - Uploaded-PDF claims are checked against text actually parsed from the uploaded file.
   - If an `uploaded_pdf` citation names a different paper title, DOI, or arXiv ID, the plugin automatically changes it to `external_literature` and downloads that paper.
   - External claims require multi-source identity confirmation, legal full-text PDF retrieval, and full-text claim matching.
   - Every downloaded or cached PDF must pass front-matter title/DOI/arXiv identity checks. Mismatches are deleted and reported as `IDENTITY_CONFLICT`.
   - Full-text retrieval must exhaust the configured candidate sources and retries. A first 403, timeout, or non-PDF response is not enough to stop.
   - If every configured route fails, keep the original citation as `BLOCKED`. BLOCKED is a transparent engineering status and must not be erased by changing the claim or publication.
   - Re-running verification is safe and replaces earlier verification results.
   - `replace_citation_id` may only correct metadata or URLs for the same claim, source type, and paper. It must never replace RED/BLOCKED evidence with another claim or publication.
8. Call `generate_evidence_report` with a `<研究方向>_evidence.md` path.
   - Generate the report even when RED or BLOCKED results exist. Preserve them exactly as audited.
   - This tool is the only allowed writer for the final `*_evidence.md`.
   - Never use `write`, `exec`, shell redirection, or another file tool to imitate or summarize the final report.
   - Preserve the complete per-citation audit in Part 2; do not replace it with a short summary.
   - Downloaded full-text cache files are cleared after a successful report and again before every new evidence session. The canonical metadata/download-source registry remains, so each task downloads and identity-checks fresh files even if the previous task crashed.

## Verdict Boundaries

- GREEN: the actual full text directly states or demonstrates the exact claim.
- YELLOW: the actual full text supports a weaker claim, analogy, transfer, or reasonable inference.
- RED: actual full text does not support the claim, contradicts it, or the cited identity is wrong/nonexistent.
- BLOCKED is an engineering status, not a scientific verdict. It means all configured full-text routes were exhausted without a usable document; it remains visible in the final report.

Never infer source type from wording. Never treat an Agent-provided quote, page number, context paragraph, abstract, metadata record, or search-result snippet as proof without checking the actual PDF full text.

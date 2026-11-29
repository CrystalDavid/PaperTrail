import { blockedBadge, buildEvidenceReport, evidenceStatusBadge, verdictBadge } from "../reports/markdown.ts";
import {
  citationContainsMultiplePapers,
  normalizePageHints,
  resolveCitationSourceType,
  splitAtomicClaims,
  validateCitationReplacement,
} from "../evidence/claims.ts";
import { clearEvidenceFulltextCache, loadLiteratureRegistry } from "../storage/registry.ts";
import { externalSourceIdentity, sourceUrlFromText, stableTextHash } from "../search/identity.ts";
import { parsePdfDocument } from "../documents/pdf.ts";
import { searchLiteratureDetailed } from "../search/literature.ts";
import {
  type Citation,
  type EvidenceExcerpt,
  type EvidenceSession,
  type ParsedDocument,
  type VerificationStatus,
  type VerificationVerdict,
  type VerifiedCitation,
} from "../types.ts";
import { verifyAgainstFullText } from "../evidence/retrieval.ts";
import { verifyCitation } from "../evidence/citations.ts";
import { workspaceFile } from "../storage/workspace.ts";

import { Type } from "@sinclair/typebox";

function generateSessionId(): string {
  return `EVD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function generateCitationId(index: number): string {
  return `CIT-${String(index + 1).padStart(3, "0")}`;
}
export function registerEvidenceTools(api: any, apiKey?: string) {
  let currentSession: EvidenceSession | null = null;
  const sessionHistory: EvidenceSession[] = [];

  const tools = [

    {
      name: "start_evidence_tracking",
      description:
        "Start Evidence Tracking: begin a traceable evidence session before generating research ideas or conclusions. Use this before writing the final report.",
      parameters: Type.Object({
        source_paper: Type.String({ description: "Title or path of the source paper being analyzed" }),
        source_pdf_path: Type.String({ description: "Absolute local path of the PDF uploaded by the user. The plugin will parse and audit this exact file." }),
        idea_title: Type.String({ description: "Title of the research idea you're about to generate" }),
      }),
      async execute(_toolCallId: string, params: any) {
        const { source_paper, source_pdf_path, idea_title } = params;

        // Auto-close previous session if exists
        if (currentSession && currentSession.is_active) {
          console.log(`[evidence-tracker] Auto-closing previous session: ${currentSession.session_id}`);
          currentSession.is_active = false;
        }

        // A fresh task never inherits downloaded full text from an older or
        // crashed task. Canonical metadata and known source URLs are retained.
        const startingCacheCleanup = await clearEvidenceFulltextCache();

        let sourceDocument: ParsedDocument;
        try {
          sourceDocument = await parsePdfDocument(source_pdf_path);
        } catch (error: any) {
          return { success: false, error: `Failed to parse uploaded PDF: ${error.message}` };
        }

        currentSession = {
          session_id: generateSessionId(),
          source_paper,
          idea_title,
          started_at: new Date().toISOString(),
          citations: [],
          verified_citations: [],
          source_document: sourceDocument,
          is_active: true,
        };

        return {
          success: true,
          session_id: currentSession.session_id,
          parsed_pdf_pages: sourceDocument.page_count,
          parsed_pdf_sha256: sourceDocument.sha256,
          cache_cleanup_before_session: startingCacheCleanup,
          message: `Evidence tracking started and the uploaded PDF was parsed. Use record_citation() with an explicit source_type for every claim.`,
        };
      },
    },

    {
      name: "search_literature",
      description:
        "Multi-source academic literature discovery for research ideas. Searches arXiv, PubMed, Europe PMC, OpenAlex, CrossRef, Semantic Scholar, and DBLP in parallel. Results are merged into one persistent canonical-paper registry by DOI, arXiv, PMID/PMCID, and normalized title. Results are candidates only; record_citation and verify_evidence_chain independently download and audit full text before assigning a verdict.",
      parameters: Type.Object({
        query: Type.String({ description: "English scholarly search query, e.g. paper title, method name, or claim keywords" }),
        top_k: Type.Optional(Type.Number({ description: "Maximum number of results to return, default 5" })),
      }),
      async execute(_toolCallId: string, params: any) {
        const query = String(params.query || "").trim();
        const topK = Math.max(1, Math.min(15, Number(params.top_k || 10)));

        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() before search_literature().",
          };
        }

        if (!query) {
          return {
            success: false,
            error: "query is required.",
          };
        }

        const search = await searchLiteratureDetailed(currentSession.session_id, query, topK, apiKey);

        return {
          success: search.results.length > 0,
          query,
          results: search.results,
          providers_tried: search.providers_tried,
          providers_succeeded: search.providers_succeeded,
          errors: search.errors,
          cache_hit: search.cache_hit,
          cache_scope: "current evidence session",
          session_id: currentSession.session_id,
          registry_path: workspaceFile("literature_registry.jsonl"),
          search_runs_path: workspaceFile("literature_search_runs.jsonl"),
          deduplication: "DOI > arXiv > PMID/PMCID > normalized title with compatible year",
          message: search.results.length > 0
            ? `${search.cache_hit ? "Reused" : "Found"} ${search.results.length} canonical literature results ${search.cache_hit ? "from this evidence session's query cache" : `from ${search.providers_succeeded.join(", ")}`}. A new evidence session always performs a fresh external search. Duplicate database hits were merged and saved to the literature registry.`
            : `No literature results found after trying ${search.providers_tried.join(", ")}. Errors: ${search.errors.join("; ")}`,
        };
      },
    },

    {
      name: "record_citation",
      description:
        "Record Citation: record one precise claim and explicitly declare whether it comes from the uploaded PDF or external literature. This declaration selects the audit path but never determines the verdict.",
      parameters: Type.Object({
        claim: Type.String({ description: "The claim or statement you're making" }),
        source_type: Type.Union([
          Type.Literal("uploaded_pdf"),
          Type.Literal("external_literature"),
        ], { description: "uploaded_pdf for the user's source PDF; external_literature for another paper" }),
        cited_source: Type.String({ description: "The source you're citing. should include verified DOI/arXiv when available; otherwise use title, authors, year, venue, and official URL. Never guess IDs" }),
        source_url: Type.Optional(Type.String({ description: "Verified official URL or direct PDF URL when available" })),
        context: Type.String({ description: "Context where this citation appears (use empty string '' if no context)" }),
        page_hint: Type.Optional(Type.Array(Type.Number(), { description: "Likely PDF page numbers. Hints prioritize retrieval but never bypass full-text search." })),
        section_hint: Type.Optional(Type.String({ description: "Likely section, table, figure, theorem, or appendix name. It is a retrieval hint, not evidence." })),
        replace_citation_id: Type.Optional(Type.String({ description: "Only correct metadata or URLs for the same claim, source type, and paper. It cannot replace a RED/BLOCKED item with a different claim or paper." })),
      }),
      async execute(_toolCallId: string, params: any) {
        const { claim, source_type, cited_source, source_url, context, page_hint, section_hint, replace_citation_id } = params;

        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() first.",
          };
        }

        const replacementIndex = replace_citation_id
          ? currentSession.citations.findIndex((item) => item.citation_id === replace_citation_id)
          : -1;
        if (replace_citation_id && replacementIndex < 0) {
          return {
            success: false,
            error: `Citation ${replace_citation_id} was not found and cannot be replaced.`,
          };
        }

        if (citationContainsMultiplePapers(cited_source)) {
          return {
            success: false,
            error: "MULTIPLE_SOURCES_REJECTED: one record_citation call may cite exactly one paper. Split the papers into separate atomic claims and calls.",
          };
        }

        const atomicClaims = await splitAtomicClaims(String(claim || ""));
        if (replace_citation_id && atomicClaims.length !== 1) {
          return {
            success: false,
            error: "ATOMIC_REPLACEMENT_REQUIRED: a replacement must contain exactly one atomic claim.",
          };
        }
        const sourceDecision = resolveCitationSourceType(source_type, cited_source, currentSession);
        const normalizedPages = normalizePageHints(page_hint, context || "");
        const parentId = atomicClaims.length > 1
          ? `ATOM-${Date.now().toString(36)}-${stableTextHash(String(claim)).slice(0, 5)}`
          : undefined;
        const citations = atomicClaims.map((atomicClaim, index): Citation => ({
          citation_id: replacementIndex >= 0
            ? replace_citation_id
            : generateCitationId(currentSession!.citations.length + index),
          claim: atomicClaim,
          cited_source,
          context: [
            context || "",
            sourceDecision.reason || "",
          ].filter(Boolean).join(" | "),
          source_type: sourceDecision.source_type,
          source_url,
          page_hint: normalizedPages,
          section_hint: String(section_hint || "").trim() || undefined,
          atomic_parent_id: parentId,
          recorded_at: new Date().toISOString(),
        }));

        if (replacementIndex >= 0) {
          const citation = citations[0];
          const replacementError = validateCitationReplacement(
            currentSession.citations[replacementIndex],
            citation,
          );
          if (replacementError) {
            return {
              success: false,
              error: `CITATION_REPLACEMENT_REJECTED: ${replacementError}. A verification result must remain attached to its original claim and paper. RED/BLOCKED evidence cannot be replaced with a different claim, source type, or publication.`,
            };
          }
          currentSession.citations[replacementIndex] = citation;
          currentSession.verified_citations = currentSession.verified_citations
            .filter((item) => item.citation_id !== replace_citation_id);
        } else {
          currentSession.citations.push(...citations);
        }

        return {
          success: true,
          citation_id: citations[0].citation_id,
          citation_ids: citations.map((citation) => citation.citation_id),
          atomic_claims: citations.map((citation) => citation.claim),
          atomic_claim_count: citations.length,
          total_citations: currentSession.citations.length,
          replaced: replacementIndex >= 0,
          source_type_requested: source_type,
          source_type_effective: sourceDecision.source_type,
          source_type_corrected: sourceDecision.corrected,
          message: replacementIndex >= 0
            ? `Citation ${citations[0].citation_id} replaced. Run verify_evidence_chain() again.`
            : citations.length > 1
              ? `Compound statement split into ${citations.length} atomic citations: ${citations.map((citation) => citation.citation_id).join(", ")}.`
              : `Citation recorded. Continue generating your idea and record more citations as needed.`,
        };
      },
    },

    {
      name: "verify_evidence_chain",
      description:
        "Verify Evidence Chain: verify all recorded citations and classify them as GREEN (direct support), YELLOW (inference/partial support), or RED (wrong source/no evidence/contradiction).",
      parameters: Type.Object({}),
      async execute(_toolCallId: string, params: any) {
        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() first.",
          };
        }

        if (currentSession.citations.length === 0) {
          return {
            success: false,
            error: "No citations recorded yet. Use record_citation() to record citations first.",
          };
        }

        // Verification is idempotent: every run replaces prior results instead of
        // accumulating stale BLOCKED/RED entries from earlier attempts.
        currentSession.verified_citations = [];

        // Verify each citation with new logic
        for (const citation of currentSession.citations) {
          let verificationResult: {
            verdict: VerificationVerdict | null;
            reason: string;
            support_level: number;
            actual_source_title?: string;
            actual_source_url?: string;
            verification_status?: VerificationStatus;
            evidence_excerpts?: EvidenceExcerpt[];
            fulltext_path?: string;
          };

          const sourceDecision = resolveCitationSourceType(
            citation.source_type,
            citation.cited_source,
            currentSession,
          );
          if (sourceDecision.corrected) {
            citation.source_type = sourceDecision.source_type;
            citation.context = [citation.context, sourceDecision.reason].filter(Boolean).join(" | ");
          }

          if (citation.source_type === "uploaded_pdf") {
            if (!currentSession.source_document) {
              verificationResult = {
                verdict: null,
                reason: "上传 PDF 全文解析状态缺失，核验流程阻塞，未对 claim 作真实性裁决。",
                support_level: 0,
                verification_status: "BLOCKED",
              };
            } else {
              try {
                const result = await verifyAgainstFullText(
                  citation.claim,
                  citation.cited_source,
                  currentSession.source_document,
                  currentSession.idea_title,
                  {
                    page_hint: citation.page_hint,
                    section_hint: citation.section_hint,
                  },
                );
                verificationResult = {
                  verdict: result.verdict,
                  reason: `已实际打开用户上传 PDF 并逐页定位证据。${result.reason}`,
                  support_level: result.confidence,
                  actual_source_title: currentSession.source_paper,
                  actual_source_url: citation.source_url || sourceUrlFromText(currentSession.source_paper),
                  verification_status: "VERIFIED",
                  evidence_excerpts: result.excerpts,
                  fulltext_path: currentSession.source_document.file_path,
                };
              } catch (error: any) {
                verificationResult = {
                  verdict: null,
                  reason: `上传 PDF 全文审核阻塞，未对 claim 作真实性裁决：${error.message}`,
                  support_level: 0,
                  verification_status: "BLOCKED",
                };
              }
            }
          } else {
            verificationResult = await verifyCitation(
              citation.claim,
              `${citation.cited_source} ${citation.source_url || ""}`,
              [],
              currentSession.idea_title,
              citation.citation_id,
              {
                page_hint: citation.page_hint,
                section_hint: citation.section_hint,
              },
            );
          }

          const verdictEmoji = verificationResult.verdict
            ? verdictBadge(verificationResult.verdict)
            : blockedBadge();

          const verifiedCitation: VerifiedCitation = {
            ...citation,
            verdict: verificationResult.verdict,
            verdict_emoji: verdictEmoji,
            verification_reason: verificationResult.reason,
            actual_source_title: verificationResult.actual_source_title,
            actual_source_url: verificationResult.actual_source_url,
            support_level: verificationResult.verdict === "RED" || verificationResult.verdict === null
              ? 0
              : verificationResult.support_level,
            verification_status: verificationResult.verification_status || "VERIFIED",
            evidence_excerpts: verificationResult.evidence_excerpts,
            fulltext_path: verificationResult.fulltext_path,
          };

          currentSession.verified_citations.push(verifiedCitation);
        }

        const blocked = currentSession.verified_citations.filter((citation) => citation.verification_status === "BLOCKED");
        const completed = currentSession.verified_citations.filter((citation) => citation.verification_status !== "BLOCKED");
        const stats = {
          total: currentSession.verified_citations.length,
          adjudicated: completed.length,
          green: completed.filter((c) => c.verdict === "GREEN").length,
          yellow: completed.filter((c) => c.verdict === "YELLOW").length,
          red: completed.filter((c) => c.verdict === "RED").length,
          blocked: blocked.length,
        };
        return {
          success: true,
          verification_complete: blocked.length === 0,
          session_id: currentSession.session_id,
          summary_stats: stats,
          verified_citations: currentSession.verified_citations,
          blocked_citations: blocked.map((citation) => ({ citation_id: citation.citation_id, reason: citation.verification_reason })),
          message: `Verification finished. ${stats.green} GREEN, ${stats.yellow} YELLOW, ${stats.red} RED, ${stats.blocked} BLOCKED. BLOCKED is independent and is not included in GREEN/YELLOW/RED totals.`,
        };
      },
    },

    {
      name: "generate_evidence_report",
      description:
        "Generate Evidence Report: create the only valid final Chinese Markdown report after verify_evidence_chain. The report has two parts: 1) three research ideas and their evidence; 2) complete per-citation evidence-chain verification details. Never substitute a manually written summary when this tool returns an error.",
      parameters: Type.Object({
        output_path: Type.Optional(Type.String({ description: "Optional Markdown report path, e.g. <research_topic>_evidence.md." })),
        ideas_markdown: Type.Optional(Type.String({ description: "Chinese Markdown for Part 1. Must include exactly three ideas, each with title, core hypothesis, innovations, key claims/evidence table, and supporting literature list." })),
      }),
      async execute(_toolCallId: string, params: any) {
        const { output_path, ideas_markdown } = params;

        if (!currentSession) {
          return {
            success: false,
            error: "No evidence tracking session found.",
          };
        }

        if (currentSession.verified_citations.length === 0) {
          return {
            success: false,
            error: "No verified citations yet. Call verify_evidence_chain() first.",
          };
        }

        const externalCitations = currentSession.verified_citations
          .filter((citation) => citation.source_type === "external_literature");
        const externalEvidenceCount = externalCitations.length;
        const literatureRegistry = await loadLiteratureRegistry();
        const uniqueExternalSourceCount = new Set(
          externalCitations.map(citation => externalSourceIdentity(citation, literatureRegistry)),
        ).size;
        const totalCitationCount = currentSession.verified_citations.length;
        const blockedCitations = currentSession.verified_citations.filter((citation) => citation.verification_status === "BLOCKED");

        const qualityWarnings = [
          totalCitationCount < 15
            ? `Evidence chain is thinner than the recommended target (${totalCitationCount}/15 citations).`
            : "",
          uniqueExternalSourceCount < 6
            ? `External literature diversity is below the recommended target (${uniqueExternalSourceCount}/6 distinct papers across ${externalEvidenceCount} citations).`
            : "",
          blockedCitations.length > 0
            ? `${blockedCitations.length} citations remain BLOCKED after multi-source full-text retrieval attempts and are preserved transparently in the report.`
            : "",
        ].filter(Boolean);

        const markdown = buildEvidenceReport(currentSession, ideas_markdown || "");

        // Save to file if path provided
        if (output_path) {
          const { writeFile } = await import("fs/promises");
          if (String(output_path).toLowerCase().endsWith(".pdf")) {
            return {
              success: false,
              error: "PDF output is disabled. Use a .md output_path ending with <研究方向>_evidence.md.",
            };
          } else {
            await writeFile(output_path, markdown, "utf-8");
          }
        }

        // Append this audit to the workspace history.
        try {
          const { readFile, writeFile, mkdir } = await import("fs/promises");
          const { dirname } = await import("path");

          // Memory file path
          const memoryPath = workspaceFile("evidence_chain_memory.json");

          // Ensure directory exists
          await mkdir(dirname(memoryPath), { recursive: true });

          // Read existing memory or create new array
          let memoryRecords: any[] = [];
          try {
            const existingContent = await readFile(memoryPath, "utf-8");
            memoryRecords = JSON.parse(existingContent);
          } catch {
            // File doesn't exist or is invalid, start fresh
            memoryRecords = [];
          }

          // Build memory record
          const memoryRecord = {
            session_id: currentSession.session_id,
            timestamp: currentSession.started_at,
            source_paper: currentSession.source_paper,
            idea_title: currentSession.idea_title,
            ideas: currentSession.citations.map((cit) => ({
              claim: cit.claim,
              cited_source: cit.cited_source,
              context: cit.context,
            })),
            evidence_chain: currentSession.verified_citations.map((ver) => ({
              citation_id: ver.citation_id,
              claim: ver.claim,
              cited_source: ver.cited_source,
              context: ver.context,
              verdict: ver.verdict,
              verification_status: ver.verification_status,
              verdict_emoji: evidenceStatusBadge(ver),
              reason: ver.verification_reason,
              support_level: ver.support_level,
              actual_source_title: ver.actual_source_title,
              actual_source_url: ver.actual_source_url,
            })),
            summary_stats: {
              total_citations: currentSession.verified_citations.length,
              green: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "GREEN").length,
              yellow: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "YELLOW").length,
              red: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "RED").length,
              blocked: currentSession.verified_citations.filter((v) => v.verification_status === "BLOCKED").length,
            },
          };

          // Append to memory
          memoryRecords.push(memoryRecord);

          // Save back to file
          await writeFile(memoryPath, JSON.stringify(memoryRecords, null, 2), "utf-8");

          console.log(`Saved to memory: ${memoryPath}`);
        } catch (err: any) {
          console.error(`Failed to save to memory:`, err.message);
          // Don't fail the whole operation if memory save fails
        }
        // ========================================

        let cacheCleanup = { deleted_files: 0, cleared_records: 0 };
        try {
          cacheCleanup = await clearEvidenceFulltextCache();
        } catch (error: any) {
          qualityWarnings.push(`Evidence report was generated, but post-session cache cleanup failed: ${error.message}`);
        }

        // Mark session as complete and archive it
        currentSession.is_active = false;
        sessionHistory.push(currentSession);
        const completedSessionId = currentSession.session_id;
        currentSession = null;

        return {
          success: true,
          session_id: completedSessionId,
          markdown_report: markdown,
          output_path: output_path ?? null,
          blocked_citations: blockedCitations.map((citation) => ({
            citation_id: citation.citation_id,
            reason: citation.verification_reason,
          })),
          cache_cleanup: cacheCleanup,
          quality_warnings: qualityWarnings,
          message: qualityWarnings.length
            ? `Evidence chain report generated with transparent quality warnings: ${qualityWarnings.join(" ")}`
            : "Evidence chain report generated successfully.",
        };
      },
    },

    {
      name: "get_session_status",
      description:
        "Get Session Status: check active evidence tracking session and recorded citation count.",
      parameters: Type.Object({}),
      async execute(_toolCallId: string, params: any) {
        if (!currentSession) {
          return {
            success: true,
            is_active: false,
            message: "No active evidence tracking session.",
            session_history_count: sessionHistory.length,
          };
        }

        return {
          success: true,
          is_active: currentSession.is_active,
          session_id: currentSession.session_id,
          source_paper: currentSession.source_paper,
          idea_title: currentSession.idea_title,
          citations_recorded: currentSession.citations.length,
          citations_verified: currentSession.verified_citations.length,
          started_at: currentSession.started_at,
        };
      },
    },
  ];
  for (const tool of tools) {
    api.registerTool({
      ...tool,
      label: tool.name,
      async execute(id: string, params: any) {
        const details = await tool.execute(id, params);
        return { content: [{ type: "text", text: JSON.stringify(details) }], details };
      },
    });
  }
}

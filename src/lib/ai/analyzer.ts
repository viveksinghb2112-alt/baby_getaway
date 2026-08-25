import { heuristicAnalyze, type DraftFinding } from "@/lib/ai/heuristic";
import {
  buildUserPrompt,
  DEFAULT_MODEL_NAME,
  DEFAULT_MODEL_VERSION,
  PROMPT_VERSION,
  SYSTEM_PROMPT,
} from "@/lib/ai/prompts";
import { formatContextForPrompt } from "@/lib/learning/retrieval";
import {
  activeConfig,
  addPhoto,
  getAudit,
  insertFinding,
  recordAnalysisRun,
  retrievalPack,
} from "@/lib/repo";
import { id, nowIso } from "@/lib/ids";
import type { Finding } from "@/lib/types";

async function openaiAnalyze(prompt: string, imageDataUrl?: string): Promise<DraftFinding[] | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  try {
    const OpenAI = (await import("openai")).default;
    const client = new OpenAI({ apiKey: key });
    const content: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [{ type: "text", text: prompt }];
    if (imageDataUrl) {
      content.push({ type: "image_url", image_url: { url: imageDataUrl } });
    }
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content },
      ],
      temperature: 0.1,
    });
    const text = response.choices[0]?.message?.content ?? "";
    const parsed = JSON.parse(text.replace(/```json|```/g, "").trim()) as { findings?: DraftFinding[] };
    return (parsed.findings ?? []).map((f) => ({
      ...f,
      requiresAuditorVerification: true as const,
    }));
  } catch {
    return null;
  }
}

export async function analyzePhoto(input: {
  auditId: string;
  photoId: string;
  filename: string;
  caption: string | null;
  imageDataUrl?: string;
}): Promise<{ findings: Finding[]; runId: string; usedOpenAI: boolean }> {
  const audit = getAudit(input.auditId);
  if (!audit) throw new Error("Audit not found");
  const query = `${audit.audit_type} ${input.filename} ${input.caption ?? ""} electrical panel`;
  const ctx = retrievalPack(query);
  const prompt = buildUserPrompt({
    auditType: audit.audit_type,
    siteName: audit.site_name,
    caption: input.caption,
    filename: input.filename,
    retrievedContext: formatContextForPrompt(ctx),
  });

  let usedOpenAI = false;
  let drafts = await openaiAnalyze(prompt, input.imageDataUrl);
  if (drafts && drafts.length) {
    usedOpenAI = true;
  } else {
    drafts = heuristicAnalyze({ filename: input.filename, caption: input.caption, context: ctx });
  }

  const config = activeConfig();
  const runId = recordAnalysisRun({
    audit_id: input.auditId,
    photo_id: input.photoId,
    config: {
      ...config,
      model_name: usedOpenAI ? config.model_name : `${DEFAULT_MODEL_NAME} (heuristic fallback)`,
      model_version: usedOpenAI ? config.model_version : DEFAULT_MODEL_VERSION,
      prompt_version: PROMPT_VERSION,
    },
    knowledgeIds: ctx.knowledge.map((k) => k.id),
    goldIds: ctx.goldExamples.map((g) => g.id),
    raw_output: JSON.stringify(drafts),
  });

  const findings: Finding[] = drafts.map((d) => {
    const row: Finding = {
      id: id("fnd"),
      audit_id: input.auditId,
      photo_id: input.photoId,
      analysis_run_id: runId,
      source: "ai",
      status: "pending_review",
      ai_observation: d.observation,
      ai_severity: d.severity,
      ai_recommendation: d.recommendation,
      ai_category: d.category,
      observation: d.observation,
      severity: d.severity,
      recommendation: d.recommendation,
      category: d.category,
      requires_verification: 1,
      auditor_approved: 0,
      reviewed_by: null,
      reviewed_at: null,
      created_at: nowIso(),
    };
    insertFinding(row);
    return row;
  });

  return { findings, runId, usedOpenAI };
}

export { addPhoto };

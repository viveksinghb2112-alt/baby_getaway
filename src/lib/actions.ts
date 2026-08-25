"use server";

import { redirect } from "next/navigation";
import { analyzePhoto } from "@/lib/ai/analyzer";
import { login, logout, requireUser } from "@/lib/auth";
import { runRegression } from "@/lib/learning/regression";
import {
  addManualFinding,
  addPhoto,
  bumpKnowledgeVersion,
  createAudit,
  decidePattern,
  finalizeAudit,
  getPattern,
  reviewFinding,
} from "@/lib/repo";
import fs from "fs";
import path from "path";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const user = await login(email, password);
  if (!user) redirect("/login?error=1");
  redirect("/");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}

export async function createAuditAction(formData: FormData) {
  const user = await requireUser();
  const site_name = String(formData.get("site_name") ?? "").trim();
  const audit_type = String(formData.get("audit_type") ?? "").trim();
  if (!site_name || !audit_type) {
    throw new Error("Site name and audit type are required");
  }
  const audit = createAudit({
    site_name,
    audit_type,
    created_by: user.id,
  });
  redirect(`/audits/${audit.id}`);
}

export async function uploadPhotoAction(formData: FormData) {
  const user = await requireUser();
  void user;
  const auditId = String(formData.get("audit_id"));
  const caption = String(formData.get("caption") ?? "") || null;
  const file = formData.get("photo") as File | null;
  if (!file || file.size === 0) throw new Error("Select a photograph");

  const bytes = Buffer.from(await file.arrayBuffer());
  const uploadDir = path.join(process.cwd(), "data", "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });
  const storedName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const storedAbs = path.join(uploadDir, storedName);
  fs.writeFileSync(storedAbs, bytes);
  const photo = addPhoto({
    audit_id: auditId,
    filename: file.name,
    caption,
    stored_path: `/api/uploads/${storedName}`,
  });

  const mime = file.type || "image/jpeg";
  const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
  await analyzePhoto({
    auditId,
    photoId: photo.id,
    filename: file.name,
    caption,
    imageDataUrl: dataUrl,
  });
  redirect(`/audits/${auditId}`);
}

export async function reviewFindingAction(formData: FormData) {
  const user = await requireUser();
  const findingId = String(formData.get("finding_id"));
  const action = String(formData.get("action")) as "accept" | "modify" | "reject";
  const finding = reviewFinding({
    findingId,
    reviewerId: user.id,
    action,
    observation: String(formData.get("observation") ?? ""),
    severity: String(formData.get("severity") ?? ""),
    recommendation: String(formData.get("recommendation") ?? ""),
    category: String(formData.get("category") ?? ""),
  });
  redirect(`/audits/${finding.audit_id}`);
}

export async function addManualFindingAction(formData: FormData) {
  const user = await requireUser();
  const finding = addManualFinding({
    audit_id: String(formData.get("audit_id")),
    photo_id: String(formData.get("photo_id") || "") || null,
    observation: String(formData.get("observation") ?? "").trim(),
    severity: String(formData.get("severity") ?? "Medium"),
    recommendation: String(formData.get("recommendation") ?? "").trim(),
    category: String(formData.get("category") ?? "General"),
    reviewerId: user.id,
  });
  redirect(`/audits/${finding.audit_id}`);
}

export async function finalizeAuditAction(formData: FormData) {
  const user = await requireUser();
  void user;
  const auditId = String(formData.get("audit_id"));
  finalizeAudit(auditId);
  redirect(`/audits/${auditId}`);
}

export async function decidePatternAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("Admin role required");
  const patternId = String(formData.get("pattern_id"));
  const decision = String(formData.get("decision")) as "approve" | "reject" | "activate" | "deprecate";
  const notes = String(formData.get("notes") ?? "") || undefined;
  if (decision === "activate") {
    const current = getPattern(patternId);
    if (current && (current.status === "pending" || current.status === "approved")) {
      decidePattern({ patternId, decision: "approve", adminId: user.id, notes });
    }
    const regression = runRegression({ candidateKnowledgeStatus: "inactive" });
    if (regression.blocked_deploy) {
      redirect(`/regression?run=${regression.id}`);
    }
    decidePattern({ patternId, decision: "activate", adminId: user.id, notes });
    bumpKnowledgeVersion(user.id);
  } else {
    decidePattern({
      patternId,
      decision,
      adminId: user.id,
      notes,
    });
  }
  const pattern = getPattern(patternId);
  redirect(`/learning/${pattern?.id ?? patternId}`);
}

export async function runRegressionAction() {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("Admin role required");
  const result = runRegression({ candidateKnowledgeStatus: "inactive" });
  redirect(`/regression?run=${result.id}`);
}

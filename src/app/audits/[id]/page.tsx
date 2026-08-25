import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import {
  addManualFindingAction,
  finalizeAuditAction,
  reviewFindingAction,
  uploadPhotoAction,
} from "@/lib/actions";
import {
  getAnalysisRun,
  getAudit,
  listAnalysisRuns,
  listFindings,
  listPhotos,
} from "@/lib/repo";
import { AppShell, OversightBanner, StatusPill } from "@/components/ui";

export default async function AuditDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const audit = getAudit(id);
  if (!audit) notFound();
  const photos = listPhotos(id);
  const findings = listFindings(id);
  const runs = listAnalysisRuns(id);
  const pending = findings.filter((f) => f.status === "pending_review").length;

  return (
    <AppShell user={user}>
      <OversightBanner />
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.16em] text-[#e2b657]">{audit.audit_type}</p>
        <h1 className="text-3xl font-semibold">{audit.site_name}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusPill status={audit.status} />
          {audit.in_gold_dataset ? <StatusPill status="approved" /> : null}
        </div>
      </div>

      {audit.status !== "finalized" ? (
        <form action={uploadPhotoAction} className="card mb-6 grid gap-3 p-5 md:grid-cols-3">
          <input type="hidden" name="audit_id" value={audit.id} />
          <label className="text-sm md:col-span-1">
            Photograph
            <input name="photo" type="file" accept="image/*,.svg" className="mt-1" required />
          </label>
          <label className="text-sm md:col-span-1">
            Caption
            <input name="caption" placeholder="e.g. MCC incomer — exposed conductor" className="mt-1" />
          </label>
          <div className="flex items-end">
            <button className="rounded-xl bg-[#3ecfbf] px-4 py-2 font-semibold text-[#08111c]">
              Upload & analyze
            </button>
          </div>
        </form>
      ) : null}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {photos.map((p) => (
          <figure key={p.id} className="card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.stored_path} alt={p.caption ?? p.filename} className="h-40 w-full object-cover bg-[#0b1726]" />
            <figcaption className="p-3 text-xs text-[#93a4bb]">
              {p.filename}
              <div>{p.caption}</div>
            </figcaption>
          </figure>
        ))}
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Findings for auditor review</h2>
        {findings.map((f) => {
          const run = f.analysis_run_id ? getAnalysisRun(f.analysis_run_id) as {
            model_name: string;
            prompt_version: string;
            knowledge_version: string;
            created_at: string;
          } | undefined : undefined;
          return (
            <article key={f.id} className="card p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <StatusPill status={f.status} />
                <StatusPill status={f.severity} />
                <span className="text-xs text-[#93a4bb]">{f.source === "ai" ? "AI-generated" : "Manual"}</span>
                {f.requires_verification ? (
                  <span className="text-xs text-[#e2b657]">Requires auditor verification</span>
                ) : f.auditor_approved ? (
                  <span className="text-xs text-[#7dcf83]">Auditor approved</span>
                ) : (
                  <span className="text-xs text-[#f07167]">Rejected — not an approved finding</span>
                )}
              </div>
              {f.source === "ai" ? (
                <p className="mb-3 text-sm text-[#93a4bb]">
                  Potential condition detected. Recommended severity: {f.ai_severity}. Requires auditor
                  verification.
                </p>
              ) : null}
              {audit.status !== "finalized" && f.status === "pending_review" ? (
                <form action={reviewFindingAction} className="grid gap-3 md:grid-cols-2">
                  <input type="hidden" name="finding_id" value={f.id} />
                  <label className="text-sm md:col-span-2">
                    Observation
                    <textarea name="observation" defaultValue={f.observation} rows={2} className="mt-1" />
                  </label>
                  <label className="text-sm">
                    Severity
                    <select name="severity" defaultValue={f.severity} className="mt-1">
                      {["Low", "Medium", "High", "Critical"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    Category
                    <input name="category" defaultValue={f.category} className="mt-1" />
                  </label>
                  <label className="text-sm md:col-span-2">
                    Recommendation
                    <textarea name="recommendation" defaultValue={f.recommendation} rows={2} className="mt-1" />
                  </label>
                  <div className="flex flex-wrap gap-2 md:col-span-2">
                    <button name="action" value="accept" className="rounded-lg bg-[#7dcf83] px-3 py-2 text-sm font-semibold text-[#08111c]">
                      Approve as-is
                    </button>
                    <button name="action" value="modify" className="rounded-lg bg-[#e2b657] px-3 py-2 text-sm font-semibold text-[#08111c]">
                      Save correction
                    </button>
                    <button name="action" value="reject" className="rounded-lg bg-[#f07167] px-3 py-2 text-sm font-semibold text-[#08111c]">
                      Reject finding
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-sm">
                  <p className="font-medium">{f.observation}</p>
                  <p className="mt-2 text-[#c5d2e3]">{f.recommendation}</p>
                  {f.ai_observation && f.ai_observation !== f.observation ? (
                    <p className="mt-2 text-xs text-[#93a4bb]">Original AI observation: {f.ai_observation} ({f.ai_severity})</p>
                  ) : null}
                </div>
              )}
              {run ? (
                <p className="mt-3 font-mono text-[11px] text-[#93a4bb]">
                  {run.model_name} · Prompt {run.prompt_version} · Knowledge {run.knowledge_version} · {run.created_at}
                </p>
              ) : null}
            </article>
          );
        })}
      </section>

      {audit.status !== "finalized" ? (
        <form action={addManualFindingAction} className="card mt-6 grid gap-3 p-5">
          <h2 className="font-semibold">Add a manual finding the AI missed</h2>
          <input type="hidden" name="audit_id" value={audit.id} />
          <label className="text-sm">
            Photo
            <select name="photo_id" className="mt-1">
              <option value="">Unassigned</option>
              {photos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.filename}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Observation
            <input name="observation" required />
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm">
              Severity
              <select name="severity">
                {["Low", "Medium", "High", "Critical"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Category
              <input name="category" defaultValue="General" />
            </label>
          </div>
          <label className="text-sm">
            Recommendation
            <input name="recommendation" required />
          </label>
          <button className="w-fit rounded-xl border border-[#e2b657] px-4 py-2 text-sm">Add manual finding</button>
        </form>
      ) : null}

      {audit.status !== "finalized" ? (
        <form action={finalizeAuditAction} className="mt-6">
          <input type="hidden" name="audit_id" value={audit.id} />
          <button
            className="rounded-xl bg-[#e2b657] px-4 py-2 font-semibold text-[#08111c] disabled:opacity-40"
            disabled={pending > 0}
          >
            Finalize approved findings
          </button>
          {pending > 0 ? (
            <p className="mt-2 text-sm text-[#93a4bb]">Review {pending} remaining AI finding(s) before finalizing.</p>
          ) : (
            <p className="mt-2 text-sm text-[#93a4bb]">
              Finalizing writes approved findings into the Gold Dataset and the learning feedback store.
              Patterns stay pending until an admin approves them.
            </p>
          )}
        </form>
      ) : (
        <p className="mt-6 text-sm text-[#7dcf83]">
          This audit is finalized and eligible as Gold Dataset learning data.
        </p>
      )}

      {runs.length > 0 ? (
        <p className="mt-6 text-xs text-[#93a4bb]">{runs.length} traced AI analysis run(s) stored for this audit.</p>
      ) : null}
    </AppShell>
  );
}

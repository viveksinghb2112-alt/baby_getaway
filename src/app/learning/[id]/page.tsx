import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { decidePatternAction } from "@/lib/actions";
import { getPattern } from "@/lib/repo";
import { AppShell, OversightBanner, StatusPill } from "@/components/ui";

export default async function LearningDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const pattern = getPattern(id);
  if (!pattern) notFound();

  return (
    <AppShell user={user}>
      <OversightBanner />
      <div className="mb-4 flex gap-2">
        <StatusPill status={pattern.status} />
        <span className="text-sm text-[#93a4bb]">confidence {pattern.confidence}</span>
      </div>
      <h1 className="text-3xl font-semibold">{pattern.preferred_observation}</h1>
      <p className="mt-3 max-w-3xl text-[#c5d2e3]">{pattern.pattern}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-sm uppercase tracking-wide text-[#93a4bb]">AI output</h2>
          <p className="mt-2">{pattern.ai_example_observation}</p>
          <p className="text-sm text-[#93a4bb]">Severity {pattern.ai_example_severity}</p>
        </div>
        <div className="card p-5">
          <h2 className="text-sm uppercase tracking-wide text-[#93a4bb]">Auditor corrections</h2>
          <p className="mt-2">{pattern.preferred_observation}</p>
          <p className="text-sm text-[#93a4bb]">
            Severity {pattern.preferred_severity} · {pattern.preferred_category}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs text-[#93a4bb]">Occurrences</div>
          <div className="text-2xl">{pattern.occurrences}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-[#93a4bb]">Confirmed corrections</div>
          <div className="text-2xl">{pattern.confirmed_corrections}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-[#93a4bb]">Confidence</div>
          <div className="text-2xl">{pattern.confidence}</div>
        </div>
      </div>
      <div className="card mt-4 p-5">
        <h2 className="font-semibold">Suggested learning</h2>
        <p className="mt-2 text-sm">{pattern.suggested_learning}</p>
        <p className="mt-2 text-sm text-[#93a4bb]">{pattern.preferred_recommendation}</p>
      </div>
      {user.role === "admin" ? (
        <form action={decidePatternAction} className="card mt-6 space-y-3 p-5">
          <input type="hidden" name="pattern_id" value={pattern.id} />
          <label className="text-sm">
            Admin notes
            <textarea name="notes" defaultValue={pattern.admin_notes ?? ""} rows={2} className="mt-1" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button name="decision" value="approve" className="rounded-lg bg-sky-400 px-3 py-2 text-sm font-semibold text-[#08111c]">
              Approve
            </button>
            <button name="decision" value="activate" className="rounded-lg bg-[#7dcf83] px-3 py-2 text-sm font-semibold text-[#08111c]">
              Activate after regression
            </button>
            <button name="decision" value="reject" className="rounded-lg bg-[#f07167] px-3 py-2 text-sm font-semibold text-[#08111c]">
              Reject
            </button>
            <button name="decision" value="deprecate" className="rounded-lg border border-[#93a4bb] px-3 py-2 text-sm">
              Deactivate / deprecate
            </button>
          </div>
          <p className="text-xs text-[#93a4bb]">
            Activate runs Gold Dataset regression and blocks deployment if finding accuracy drops
            significantly. Rejected or deprecated patterns remain in the historical feedback store.
          </p>
        </form>
      ) : (
        <p className="mt-6 text-sm text-[#93a4bb]">Only administrators can approve or activate learning.</p>
      )}
    </AppShell>
  );
}

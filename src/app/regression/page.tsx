import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { runRegressionAction } from "@/lib/actions";
import { listRegressionRuns } from "@/lib/learning/regression";
import { AppShell, StatusPill } from "@/components/ui";
import { formatPct } from "@/lib/learning/metrics";

export default async function RegressionPage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const runs = listRegressionRuns() as Array<{
    id: string;
    created_at: string;
    finding_accuracy: number;
    severity_accuracy: number;
    category_accuracy: number;
    recommendation_quality: number;
    false_positives: number;
    false_negatives: number;
    delta_finding_accuracy: number;
    passed: number;
    blocked_deploy: number;
    notes: string;
  }>;

  return (
    <AppShell user={user}>
      <h1 className="text-3xl font-semibold">AI regression testing</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#93a4bb]">
        New knowledge or prompt versions are scored against the Gold Dataset: candidate vs baseline vs
        expected auditor result. A significant drop in finding accuracy blocks deploy.
      </p>
      {user.role === "admin" ? (
        <form action={runRegressionAction} className="mt-4">
          <button className="rounded-xl bg-[#e2b657] px-4 py-2 font-semibold text-[#08111c]">
            Run Gold Dataset regression
          </button>
        </form>
      ) : null}
      <div className="mt-6 space-y-3">
        {runs.map((r) => (
          <article key={r.id} className="card p-4">
            <div className="mb-2 flex flex-wrap gap-2">
              <StatusPill status={r.passed ? "accepted" : "rejected"} />
              {r.blocked_deploy ? <StatusPill status="rejected" /> : null}
              <span className="text-xs text-[#93a4bb]">{r.created_at}</span>
            </div>
            <p className="text-sm">{r.notes}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
              <div>Finding {formatPct(r.finding_accuracy)}</div>
              <div>Severity {formatPct(r.severity_accuracy)}</div>
              <div>Category {formatPct(r.category_accuracy)}</div>
              <div>Recommendation {formatPct(r.recommendation_quality)}</div>
              <div>False positives {r.false_positives}</div>
              <div>False negatives {r.false_negatives}</div>
              <div>Delta {(r.delta_finding_accuracy * 100).toFixed(1)} pp</div>
            </dl>
          </article>
        ))}
      </div>
    </AppShell>
  );
}

import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { formatPct } from "@/lib/learning/metrics";
import { listSnapshots } from "@/lib/repo";
import { AppShell, MetricCard, OversightBanner } from "@/components/ui";

export default async function PerformancePage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const snapshots = listSnapshots();
  const live = snapshots.find((s) => s.period_label === "All reviewed data");

  return (
    <AppShell user={user}>
      <OversightBanner />
      <h1 className="text-3xl font-semibold">AI performance</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#93a4bb]">
        These are internal operational metrics from auditor-reviewed audits. They are not a
        scientific claim of model accuracy and must not be presented as “99% accurate.”
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <MetricCard label="Auditor acceptance rate" value={formatPct(live?.acceptance_rate ?? null)} />
        <MetricCard label="Modification rate" value={formatPct(live?.modification_rate ?? null)} />
        <MetricCard label="Rejection rate" value={formatPct(live?.rejection_rate ?? null)} />
        <MetricCard label="Manual detection gap" value={formatPct(live?.manual_gap ?? null)} hint="Manual findings / (AI + manual)" />
        <MetricCard label="Severity accuracy" value={formatPct(live?.severity_accuracy ?? null)} />
        <MetricCard label="Category accuracy" value={formatPct(live?.category_accuracy ?? null)} />
      </div>
      <div className="card mt-6 overflow-x-auto p-5">
        <table className="w-full text-left text-sm">
          <thead className="text-[#93a4bb]">
            <tr>
              <th className="py-2">Period</th>
              <th>Generated</th>
              <th>Accepted</th>
              <th>Modified</th>
              <th>Rejected</th>
              <th>Manual</th>
              <th>Acceptance</th>
            </tr>
          </thead>
          <tbody>
            {snapshots.map((s) => (
              <tr key={s.id} className="border-t border-[#24364f]">
                <td className="py-2">{s.period_label}</td>
                <td>{s.findings_generated}</td>
                <td>{s.accepted}</td>
                <td>{s.modified}</td>
                <td>{s.rejected}</td>
                <td>{s.manual_added}</td>
                <td>{formatPct(s.acceptance_rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}

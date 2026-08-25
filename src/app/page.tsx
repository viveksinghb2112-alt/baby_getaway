import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { formatPct } from "@/lib/learning/metrics";
import { activeConfig, listAudits, listPatterns, listSnapshots } from "@/lib/repo";
import { seedIfEmpty } from "@/lib/seed";
import { AppShell, MetricCard, OversightBanner, StatusPill } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function HomePage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const snapshots = listSnapshots();
  const live = snapshots.find((s) => s.period_label === "All reviewed data") ?? snapshots.at(-1);
  const trend = snapshots.filter((s) => s.period_label.startsWith("Month"));
  const pending = listPatterns().filter((p) => p.status === "pending").length;
  const audits = listAudits();
  const config = activeConfig();

  return (
    <AppShell user={user}>
      <OversightBanner />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Audit intelligence overview</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#93a4bb]">
            ECOSYSTEM learns only from auditor-approved data through a controlled knowledge layer.
            It does not retrain the base model or rewrite the system prompt after every correction.
          </p>
        </div>
        <Link href="/audits" className="rounded-xl bg-[#e2b657] px-4 py-2 font-semibold text-[#08111c]">
          Open audits
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard
          label="Auditor acceptance rate"
          value={formatPct(live?.acceptance_rate ?? null)}
          hint="Approved without modification / AI findings. Internal metric, not a certified accuracy claim."
        />
        <MetricCard
          label="AI-assisted finding accuracy"
          value={formatPct(live?.severity_accuracy ?? null)}
          hint="Severity match vs auditor-approved findings on reviewed data."
        />
        <MetricCard label="Pending learning patterns" value={String(pending)} hint="Human approval required before knowledge is activated." />
        <MetricCard label="Open audits" value={String(audits.filter((a) => a.status !== "finalized").length)} />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Acceptance trend</h2>
          <p className="mb-4 text-xs text-[#93a4bb]">
            Displayed as auditor acceptance rate over time. ECOSYSTEM never claims 99% or 100%
            model accuracy.
          </p>
          <div className="space-y-3">
            {trend.map((s) => (
              <div key={s.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{s.period_label}</span>
                  <span className="text-[#3ecfbf]">{formatPct(s.acceptance_rate)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#0b1726]">
                  <div
                    className="h-full bg-[#3ecfbf]"
                    style={{ width: `${Math.round((s.acceptance_rate ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="card p-5">
          <h2 className="text-lg font-semibold">Active analysis version</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-[#93a4bb]">AI model</dt>
              <dd>{config.model_name}</dd>
            </div>
            <div>
              <dt className="text-[#93a4bb]">Model version</dt>
              <dd>{config.model_version}</dd>
            </div>
            <div>
              <dt className="text-[#93a4bb]">Prompt</dt>
              <dd>{config.prompt_version}</dd>
            </div>
            <div>
              <dt className="text-[#93a4bb]">Knowledge</dt>
              <dd>{config.knowledge_version}</dd>
            </div>
            <div>
              <dt className="text-[#93a4bb]">Learning config</dt>
              <dd>{config.learning_config_version}</dd>
            </div>
          </dl>
        </section>
      </div>
      <section className="card mt-6 p-5">
        <h2 className="mb-3 text-lg font-semibold">Recent audits</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[#93a4bb]">
              <tr>
                <th className="py-2">Site</th>
                <th>Type</th>
                <th>Status</th>
                <th>Photos</th>
                <th>Findings</th>
              </tr>
            </thead>
            <tbody>
              {audits.slice(0, 6).map((a) => (
                <tr key={a.id} className="border-t border-[#24364f]">
                  <td className="py-2">
                    <Link href={`/audits/${a.id}`} className="text-[#e2b657]">
                      {a.site_name}
                    </Link>
                  </td>
                  <td>{a.audit_type}</td>
                  <td>
                    <StatusPill status={a.status} />
                  </td>
                  <td>{a.photo_count}</td>
                  <td>{a.finding_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { listAudits, listGoldItems } from "@/lib/repo";
import { AppShell, StatusPill } from "@/components/ui";

export default async function GoldPage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const items = listGoldItems();
  const goldAudits = listAudits().filter((a) => a.in_gold_dataset);

  return (
    <AppShell user={user}>
      <h1 className="text-3xl font-semibold">Gold Audit Dataset</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#93a4bb]">
        Only fully reviewed, corrected, approved, and finalized audits are eligible. This is the
        highest-quality proprietary source for retrieval, few-shot examples, and regression tests.
        Fine-tuning is intentionally not enabled in this MVP.
      </p>
      <h2 className="mt-8 mb-3 text-lg font-semibold">Eligible audits</h2>
      <div className="space-y-2">
        {goldAudits.map((a) => (
          <div key={a.id} className="card flex items-center justify-between p-4">
            <div>
              <div className="font-medium">{a.site_name}</div>
              <div className="text-xs text-[#93a4bb]">{a.audit_type}</div>
            </div>
            <StatusPill status="finalized" />
          </div>
        ))}
      </div>
      <h2 className="mt-8 mb-3 text-lg font-semibold">Approved findings</h2>
      <div className="space-y-3">
        {items.map((g) => (
          <article key={g.id} className="card p-4">
            <div className="mb-2 flex gap-2">
              <StatusPill status={g.severity} />
              <span className="text-xs text-[#93a4bb]">{g.category}</span>
            </div>
            <p>{g.observation}</p>
            <p className="mt-1 text-sm text-[#93a4bb]">{g.recommendation}</p>
          </article>
        ))}
      </div>
    </AppShell>
  );
}

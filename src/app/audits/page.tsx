import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { listAudits } from "@/lib/repo";
import { createAuditAction } from "@/lib/actions";
import { AppShell, OversightBanner, StatusPill } from "@/components/ui";

export default async function AuditsPage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const audits = listAudits();

  return (
    <AppShell user={user}>
      <OversightBanner />
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Electrical audits</h1>
          <p className="mt-1 text-sm text-[#93a4bb]">Photos → OpenAI/heuristic analysis → auditor review → approved findings → learning dataset.</p>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <form action={createAuditAction} className="card space-y-3 p-5 lg:col-span-1">
          <h2 className="font-semibold">New audit</h2>
          <label className="block text-sm">
            Site
            <input name="site_name" placeholder="Site name" className="mt-1" required />
          </label>
          <label className="block text-sm">
            Audit type
            <input name="audit_type" placeholder="Periodic electrical inspection" className="mt-1" required />
          </label>
          <button className="rounded-xl bg-[#e2b657] px-4 py-2 font-semibold text-[#08111c]">Create audit</button>
        </form>
        <div className="card overflow-x-auto p-5 lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="text-[#93a4bb]">
              <tr>
                <th className="py-2">Site</th>
                <th>Type</th>
                <th>Status</th>
                <th>Gold</th>
              </tr>
            </thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a.id} className="border-t border-[#24364f]">
                  <td className="py-2">
                    <Link className="text-[#e2b657]" href={`/audits/${a.id}`}>
                      {a.site_name}
                    </Link>
                  </td>
                  <td>{a.audit_type}</td>
                  <td>
                    <StatusPill status={a.status} />
                  </td>
                  <td>{a.in_gold_dataset ? "Included" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

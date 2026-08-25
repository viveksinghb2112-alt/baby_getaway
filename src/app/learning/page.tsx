import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { listPatterns } from "@/lib/repo";
import { AppShell, OversightBanner, StatusPill } from "@/components/ui";

export default async function LearningCenterPage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const patterns = listPatterns();
  const pending = patterns.filter((p) => p.status === "pending");
  const others = patterns.filter((p) => p.status !== "pending");

  return (
    <AppShell user={user}>
      <OversightBanner />
      <h1 className="text-3xl font-semibold">AI Learning Center</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#93a4bb]">
        Corrections are stored as feedback, aggregated into patterns, and only become active knowledge
        after human approval. Historical feedback is never destroyed.
      </p>
      <h2 className="mt-8 mb-3 text-xl font-semibold">Pending learning</h2>
      <div className="space-y-4">
        {pending.length === 0 ? <p className="text-sm text-[#93a4bb]">No pending patterns.</p> : null}
        {pending.map((p) => (
          <Link key={p.id} href={`/learning/${p.id}`} className="card block p-5 hover:border-[#e2b657]">
            <div className="mb-2 flex flex-wrap gap-2">
              <StatusPill status={p.status} />
              <span className="text-xs text-[#93a4bb]">{p.occurrences} occurrences · {p.confirmed_corrections} confirmed · confidence {p.confidence}</span>
            </div>
            <p className="font-medium">{p.pattern}</p>
            <p className="mt-2 text-sm text-[#c5d2e3]">AI: {p.ai_example_observation} ({p.ai_example_severity})</p>
            <p className="text-sm text-[#3ecfbf]">Suggested: {p.preferred_observation} ({p.preferred_severity})</p>
          </Link>
        ))}
      </div>
      <h2 className="mt-8 mb-3 text-xl font-semibold">All patterns</h2>
      <div className="grid gap-3">
        {others.map((p) => (
          <Link key={p.id} href={`/learning/${p.id}`} className="card flex items-center justify-between p-4">
            <div>
              <div className="font-medium">{p.preferred_observation}</div>
              <div className="text-xs text-[#93a4bb]">{p.pattern}</div>
            </div>
            <StatusPill status={p.status} />
          </Link>
        ))}
      </div>
    </AppShell>
  );
}

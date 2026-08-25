import Link from "next/link";
import { logoutAction } from "@/lib/actions";
import type { User } from "@/lib/types";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/audits", label: "Audits" },
  { href: "/learning", label: "Learning Center" },
  { href: "/performance", label: "AI Performance" },
  { href: "/gold", label: "Gold Dataset" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/regression", label: "Regression" },
];

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="border-b border-[#24364f] bg-[#08111c]/80 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e2b657] text-[#08111c] font-black">E</span>
            <span>
              <div className="text-sm font-semibold tracking-[0.18em] text-[#e2b657]">ECOSYSTEM</div>
              <div className="text-xs text-[#93a4bb]">Avni Technology audit intelligence</div>
            </span>
          </Link>
          <nav className="hidden items-center gap-4 text-sm text-[#c5d2e3] lg:flex">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-[#e2b657]">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <div>{user.name}</div>
              <div className="text-xs uppercase tracking-wide text-[#93a4bb]">{user.role}</div>
            </div>
            <form action={logoutAction}>
              <button className="rounded-lg border border-[#24364f] px-3 py-1.5 text-xs">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
    </div>
  );
}

export function OversightBanner() {
  return (
    <div className="card mb-6 border-[#e2b657]/40 bg-[#2a2410]/50 px-4 py-3 text-sm">
      <strong className="text-[#e2b657]">Human oversight required.</strong>{" "}
      ECOSYSTEM is an AI assistant for electrical audits, not an autonomous inspector. A qualified
      auditor remains responsible for the final assessment. AI findings are not approved until
      reviewed.
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="card p-4">
      <div className="text-xs uppercase tracking-wide text-[#93a4bb]">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-[#3ecfbf]">{value}</div>
      {hint ? <div className="mt-2 text-xs text-[#93a4bb]">{hint}</div> : null}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending_review: "bg-amber-500/20 text-amber-200",
    pending: "bg-amber-500/20 text-amber-200",
    accepted: "bg-emerald-500/20 text-emerald-200",
    approved: "bg-sky-500/20 text-sky-200",
    active: "bg-emerald-500/20 text-emerald-200",
    modified: "bg-cyan-500/20 text-cyan-200",
    rejected: "bg-rose-500/20 text-rose-200",
    deprecated: "bg-zinc-500/20 text-zinc-300",
    manual: "bg-violet-500/20 text-violet-200",
    finalized: "bg-emerald-500/20 text-emerald-200",
    in_review: "bg-amber-500/20 text-amber-200",
    draft: "bg-zinc-500/20 text-zinc-300",
    High: "bg-rose-500/20 text-rose-200",
    Critical: "bg-red-600/30 text-red-100",
    Medium: "bg-amber-500/20 text-amber-200",
    Low: "bg-emerald-500/20 text-emerald-200",
  };
  return <span className={`pill ${colors[status] ?? "bg-white/10 text-white"}`}>{status.replaceAll("_", " ")}</span>;
}

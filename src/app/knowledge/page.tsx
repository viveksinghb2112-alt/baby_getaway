import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { seedIfEmpty } from "@/lib/seed";
import { listConfigs, listKnowledge } from "@/lib/repo";
import { AppShell, StatusPill } from "@/components/ui";

export default async function KnowledgePage() {
  seedIfEmpty();
  const user = await currentUser();
  if (!user) redirect("/login");
  const entries = listKnowledge();
  const configs = listConfigs();

  return (
    <AppShell user={user}>
      <h1 className="text-3xl font-semibold">Knowledge layer</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#93a4bb]">
        Relevant approved knowledge is retrieved per photo and injected into the analysis prompt.
        The full historical database is never sent to the model. Embeddings are hashed-token vectors
        today and can be replaced with a vector database later without rebuilding the app.
      </p>
      <h2 className="mt-8 mb-3 text-lg font-semibold">Config versions</h2>
      <div className="space-y-2">
        {configs.map((c) => (
          <div key={c.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <div className="font-medium">{c.knowledge_version}</div>
              <div className="text-xs text-[#93a4bb]">
                {c.model_name} · {c.prompt_version} · {c.learning_config_version}
              </div>
            </div>
            {c.is_active ? <StatusPill status="active" /> : <StatusPill status="deprecated" />}
          </div>
        ))}
      </div>
      <h2 className="mt-8 mb-3 text-lg font-semibold">Knowledge entries</h2>
      <div className="space-y-3">
        {entries.map((e) => (
          <article key={e.id} className="card p-4">
            <div className="mb-2 flex gap-2">
              <StatusPill status={e.status} />
              <span className="text-xs text-[#93a4bb]">v{e.version}</span>
            </div>
            <h3 className="font-medium">{e.title}</h3>
            <pre className="mt-2 whitespace-pre-wrap text-xs text-[#93a4bb]">{e.content}</pre>
          </article>
        ))}
      </div>
    </AppShell>
  );
}

import { cosine, embed, parseEmbedding } from "@/lib/learning/embeddings";
import type { GoldItem, KnowledgeEntry } from "@/lib/types";

export type RetrievedContext = {
  knowledge: Array<{ id: string; title: string; content: string; score: number }>;
  goldExamples: Array<{
    id: string;
    observation: string;
    severity: string;
    category: string;
    recommendation: string;
    score: number;
  }>;
};

/**
 * Retrieval-based learning: only relevant slices go into the prompt.
 * Never send the full historical database to the model.
 */
export function retrieveRelevantContext(
  query: string,
  knowledge: KnowledgeEntry[],
  gold: GoldItem[],
  limits = { knowledge: 4, gold: 3 },
): RetrievedContext {
  const q = embed(query);
  const activeKnowledge = knowledge.filter((k) => k.status === "active");

  const knowledgeRanked = activeKnowledge
    .map((k) => ({
      id: k.id,
      title: k.title,
      content: k.content,
      score: cosine(q, parseEmbedding(k.embedding_json)),
    }))
    .filter((x) => x.score >= 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.knowledge);

  const goldRanked = gold
    .map((g) => ({
      id: g.id,
      observation: g.observation,
      severity: g.severity,
      category: g.category,
      recommendation: g.recommendation,
      score: cosine(q, parseEmbedding(g.embedding_json)),
    }))
    .filter((x) => x.score >= 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.gold);

  return { knowledge: knowledgeRanked, goldExamples: goldRanked };
}

export function formatContextForPrompt(ctx: RetrievedContext): string {
  const knowledgeBlock = ctx.knowledge.length
    ? ctx.knowledge
        .map((k, i) => `${i + 1}. ${k.title}\n${k.content}`)
        .join("\n\n")
    : "No approved knowledge matched this photo.";

  const goldBlock = ctx.goldExamples.length
    ? ctx.goldExamples
        .map(
          (g, i) =>
            `${i + 1}. Observation: ${g.observation}\n   Severity: ${g.severity}\n   Category: ${g.category}\n   Recommendation: ${g.recommendation}`,
        )
        .join("\n")
    : "No gold examples retrieved.";

  return `APPROVED KNOWLEDGE (human-approved, use only if relevant):\n${knowledgeBlock}\n\nFEW-SHOT GOLD EXAMPLES (auditor-finalized):\n${goldBlock}`;
}

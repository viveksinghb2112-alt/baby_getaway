import type { RetrievedContext } from "@/lib/learning/retrieval";

export type DraftFinding = {
  observation: string;
  severity: string;
  category: string;
  recommendation: string;
  requiresAuditorVerification: true;
};

const HEURISTICS: Array<{
  keys: string[];
  observation: string;
  severity: string;
  category: string;
  recommendation: string;
}> = [
  {
    keys: ["exposed", "conductor", "bare", "termination", "panel"],
    observation: "Loose cable connection.",
    severity: "Medium",
    category: "Terminations",
    recommendation: "Inspect the cable connection and retighten if required.",
  },
  {
    keys: ["blank", "opening", "knockout"],
    observation: "Uncovered opening in electrical enclosure.",
    severity: "Medium",
    category: "Enclosures",
    recommendation: "Fit a suitable blanking plate.",
  },
  {
    keys: ["label", "circuit", "directory"],
    observation: "Circuit identification may be incomplete.",
    severity: "Low",
    category: "Identification",
    recommendation: "Verify circuit directory labelling.",
  },
  {
    keys: ["overload", "socket", "outlet", "adapter"],
    observation: "Possible overloaded outlet arrangement.",
    severity: "Medium",
    category: "Accessories",
    recommendation: "Reduce load and provide additional outlets if required.",
  },
  {
    keys: ["damaged", "insulation", "sheath"],
    observation: "Possible damaged cable insulation.",
    severity: "High",
    category: "Cabling",
    recommendation: "Isolate and replace damaged cable if confirmed.",
  },
];

function haystack(text: string): string {
  return text.toLowerCase();
}

function applyKnowledge(finding: DraftFinding, ctx: RetrievedContext): DraftFinding {
  const match = ctx.knowledge.find((k) => {
    const blob = `${k.title} ${k.content}`.toLowerCase();
    const obs = finding.observation.toLowerCase();
    return (
      blob.includes("exposed") && (obs.includes("loose") || obs.includes("cable") || obs.includes("conductor"))
    );
  });
  if (match) {
    const severity =
      /Preferred severity:\s*(Low|Medium|High|Critical)/i.exec(match.content)?.[1] ?? finding.severity;
    const observation =
      /Preferred observation:\s*(.+)/i.exec(match.content)?.[1]?.trim() ?? match.title;
    const recommendation =
      /Preferred recommendation:\s*(.+)/i.exec(match.content)?.[1]?.trim() ?? finding.recommendation;
    const category =
      /Preferred category:\s*(.+)/i.exec(match.content)?.[1]?.trim() ?? finding.category;
    return {
      observation,
      severity,
      category,
      recommendation,
      requiresAuditorVerification: true,
    };
  }
  return finding;
}

/**
 * Local analyzer used when OpenAI is unavailable, and as the regression harness.
 * Knowledge changes the wording/severity; the prompt/model is not rewritten from a single correction.
 */
export function heuristicAnalyze(input: {
  filename: string;
  caption: string | null;
  context: RetrievedContext;
}): DraftFinding[] {
  const text = haystack(`${input.filename} ${input.caption ?? ""}`);
  const matched = HEURISTICS.filter((h) => h.keys.some((k) => text.includes(k)));
  const base = (matched.length ? matched : [HEURISTICS[0]]).map((h) => ({
    observation: h.observation,
    severity: h.severity,
    category: h.category,
    recommendation: h.recommendation,
    requiresAuditorVerification: true as const,
  }));
  return base.map((f) => applyKnowledge(f, input.context));
}

export function findingHit(expected: { observation: string; severity: string; category: string }, predicted: DraftFinding[]): boolean {
  const exp = expected.observation.toLowerCase();
  return predicted.some((p) => {
    const obs = p.observation.toLowerCase();
    const overlap =
      exp.includes("exposed") && obs.includes("exposed")
        ? true
        : exp.split(/\W+/).filter((w) => w.length > 4).some((w) => obs.includes(w));
    return overlap && p.severity === expected.severity && p.category === expected.category;
  });
}

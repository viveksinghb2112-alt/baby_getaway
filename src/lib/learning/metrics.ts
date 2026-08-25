export type FindingMetricsInput = {
  source: "ai" | "manual";
  status: string;
  ai_severity: string | null;
  severity: string;
  ai_category: string | null;
  category: string;
  ai_recommendation: string | null;
  recommendation: string;
};

export type PerformanceRates = {
  findingsGenerated: number;
  accepted: number;
  modified: number;
  rejected: number;
  manualAdded: number;
  acceptanceRate: number | null;
  modificationRate: number | null;
  rejectionRate: number | null;
  manualDetectionGap: number | null;
  severityAccuracy: number | null;
  categoryAccuracy: number | null;
  recommendationAccuracy: number | null;
};

function ratio(num: number, den: number): number | null {
  if (den <= 0) return null;
  return Math.round((num / den) * 1000) / 1000;
}

export function computePerformance(findings: FindingMetricsInput[]): PerformanceRates {
  const ai = findings.filter((f) => f.source === "ai");
  const accepted = ai.filter((f) => f.status === "accepted").length;
  const modified = ai.filter((f) => f.status === "modified").length;
  const rejected = ai.filter((f) => f.status === "rejected").length;
  const manualAdded = findings.filter((f) => f.source === "manual").length;
  const reviewedAi = ai.filter((f) => f.status !== "pending_review");
  const comparable = reviewedAi.filter((f) => f.status === "accepted" || f.status === "modified");

  const severityHits = comparable.filter((f) => f.ai_severity === f.severity).length;
  const categoryHits = comparable.filter((f) => f.ai_category === f.category).length;
  const recHits = comparable.filter((f) => f.ai_recommendation === f.recommendation).length;

  return {
    findingsGenerated: ai.length,
    accepted,
    modified,
    rejected,
    manualAdded,
    acceptanceRate: ratio(accepted, reviewedAi.length),
    modificationRate: ratio(modified, reviewedAi.length),
    rejectionRate: ratio(rejected, reviewedAi.length),
    manualDetectionGap: ratio(manualAdded, ai.length + manualAdded),
    severityAccuracy: ratio(severityHits, comparable.length),
    categoryAccuracy: ratio(categoryHits, comparable.length),
    recommendationAccuracy: ratio(recHits, comparable.length),
  };
}

export function formatPct(value: number | null): string {
  if (value === null) return "n/a";
  return `${Math.round(value * 100)}%`;
}

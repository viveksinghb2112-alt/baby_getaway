import type { CorrectionInput, LearningPattern } from "@/lib/types";
import {
  computeConfidence,
  describePattern,
  patternKey,
  suggestedLearning,
} from "@/lib/learning/normalize";

export type PatternAggregate = {
  pattern_key: string;
  pattern: string;
  preferred_observation: string;
  preferred_severity: string;
  preferred_recommendation: string;
  preferred_category: string;
  ai_example_observation: string;
  ai_example_severity: string;
  occurrences: number;
  confirmed_corrections: number;
  confidence: number;
  suggested_learning: string;
};

function mode(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? values[0] ?? "";
}

/**
 * Aggregate corrections into candidate patterns.
 * Does not mutate prompts or activate knowledge.
 */
export function aggregateCorrections(corrections: CorrectionInput[]): PatternAggregate[] {
  const groups = new Map<string, CorrectionInput[]>();
  for (const c of corrections) {
    const key = patternKey({
      category: c.category,
      originalSeverity: c.originalSeverity,
      correctedSeverity: c.correctedSeverity,
      correctedObservation: c.correctedObservation,
    });
    const list = groups.get(key) ?? [];
    list.push(c);
    groups.set(key, list);
  }

  return [...groups.entries()].map(([key, items]) => {
    const preferredObservation = mode(items.map((i) => i.correctedObservation));
    const preferredSeverity = mode(items.map((i) => i.correctedSeverity));
    const preferredRecommendation = mode(items.map((i) => i.correctedRecommendation));
    const preferredCategory = mode(items.map((i) => i.category));
    const confirmed = items.filter((i) => i.approvalStatus === "approved").length;
    const sample = items[0];
    return {
      pattern_key: key,
      pattern: describePattern({
        category: preferredCategory,
        originalObservation: sample.originalObservation,
        correctedObservation: preferredObservation,
        originalSeverity: sample.originalSeverity,
        correctedSeverity: preferredSeverity,
      }),
      preferred_observation: preferredObservation,
      preferred_severity: preferredSeverity,
      preferred_recommendation: preferredRecommendation,
      preferred_category: preferredCategory,
      ai_example_observation: sample.originalObservation,
      ai_example_severity: sample.originalSeverity,
      occurrences: items.length,
      confirmed_corrections: confirmed,
      confidence: computeConfidence(items.length, confirmed),
      suggested_learning: suggestedLearning({
        correctedObservation: preferredObservation,
        correctedSeverity: preferredSeverity,
        correctedRecommendation: preferredRecommendation,
      }),
    };
  });
}

export function mergeAggregateIntoPattern(
  existing: LearningPattern | undefined,
  agg: PatternAggregate,
  timestamps: { now: string; id: string },
): LearningPattern {
  if (!existing) {
    return {
      id: timestamps.id,
      pattern_key: agg.pattern_key,
      pattern: agg.pattern,
      preferred_observation: agg.preferred_observation,
      preferred_severity: agg.preferred_severity,
      preferred_recommendation: agg.preferred_recommendation,
      preferred_category: agg.preferred_category,
      ai_example_observation: agg.ai_example_observation,
      ai_example_severity: agg.ai_example_severity,
      occurrences: agg.occurrences,
      confirmed_corrections: agg.confirmed_corrections,
      confidence: agg.confidence,
      status: "pending",
      suggested_learning: agg.suggested_learning,
      admin_notes: null,
      created_at: timestamps.now,
      updated_at: timestamps.now,
      decided_at: null,
      decided_by: null,
    };
  }

  const nextStatus = existing.status;
  return {
    ...existing,
    pattern: agg.pattern,
    preferred_observation: agg.preferred_observation,
    preferred_severity: agg.preferred_severity,
    preferred_recommendation: agg.preferred_recommendation,
    preferred_category: agg.preferred_category,
    ai_example_observation: agg.ai_example_observation,
    ai_example_severity: agg.ai_example_severity,
    occurrences: agg.occurrences,
    confirmed_corrections: agg.confirmed_corrections,
    confidence: agg.confidence,
    suggested_learning: agg.suggested_learning,
    status: nextStatus,
    updated_at: timestamps.now,
  };
}

export const SIGNIFICANT_REGRESSION = 0.05;

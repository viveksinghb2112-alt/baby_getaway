import { findingHit, heuristicAnalyze } from "@/lib/ai/heuristic";
import { SIGNIFICANT_REGRESSION } from "@/lib/learning/pattern-engine";
import { retrieveRelevantContext } from "@/lib/learning/retrieval";
import { getDb } from "@/lib/db";
import { id, nowIso } from "@/lib/ids";
import { activeConfig, listGoldItems, listKnowledge } from "@/lib/repo";
import type { KnowledgeEntry } from "@/lib/types";

export type RegressionResult = {
  id: string;
  passed: boolean;
  blocked_deploy: boolean;
  finding_accuracy: number;
  severity_accuracy: number;
  category_accuracy: number;
  recommendation_quality: number;
  false_positives: number;
  false_negatives: number;
  baseline_finding_accuracy: number;
  delta_finding_accuracy: number;
  notes: string;
  cases: number;
};

function runAgainst(knowledge: KnowledgeEntry[], gold = listGoldItems()) {
  let hits = 0;
  let severityHits = 0;
  let categoryHits = 0;
  let recHits = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  const cases: Array<{ goldId: string; expected: object; output: object; hit: boolean }> = [];

  for (const item of gold) {
    const query = `${item.observation} ${item.category} ${item.severity}`;
    const ctx = retrieveRelevantContext(query, knowledge, gold);
    const predicted = heuristicAnalyze({
      filename: item.observation,
      caption: item.observation,
      context: ctx,
    });
    const hit = findingHit(
      { observation: item.observation, severity: item.severity, category: item.category },
      predicted,
    );
    if (hit) hits += 1;
    else falseNegatives += 1;
    if (predicted.some((p) => p.severity === item.severity)) severityHits += 1;
    if (predicted.some((p) => p.category === item.category)) categoryHits += 1;
    if (predicted.some((p) => p.recommendation === item.recommendation)) recHits += 1;
    if (predicted.length > 2) falsePositives += predicted.length - 1;
    cases.push({
      goldId: item.id,
      expected: {
        observation: item.observation,
        severity: item.severity,
        category: item.category,
      },
      output: predicted,
      hit,
    });
  }

  const n = gold.length || 1;
  return {
    finding_accuracy: hits / n,
    severity_accuracy: severityHits / n,
    category_accuracy: categoryHits / n,
    recommendation_quality: recHits / n,
    false_positives: falsePositives,
    false_negatives: falseNegatives,
    cases,
  };
}

export function runRegression(opts?: { candidateKnowledgeStatus?: "active" | "inactive" }): RegressionResult {
  const gold = listGoldItems();
  const baselineKnowledge = listKnowledge("active");
  const candidate =
    opts?.candidateKnowledgeStatus === "inactive"
      ? [...listKnowledge("active"), ...listKnowledge("inactive")]
      : listKnowledge("active");

  const baseline = runAgainst(baselineKnowledge, gold);
  const next = runAgainst(candidate, gold);
  const delta = next.finding_accuracy - baseline.finding_accuracy;
  const blocked = delta < -SIGNIFICANT_REGRESSION;
  const passed = !blocked;
  const config = activeConfig();
  const runId = id("reg");
  const notes = blocked
    ? `Candidate knowledge decreased finding accuracy by ${Math.abs(Math.round(delta * 100))}% vs baseline. Deploy blocked.`
    : `Candidate knowledge did not significantly decrease Gold Dataset performance (delta ${(delta * 100).toFixed(1)} pp).`;

  getDb()
    .prepare(
      `INSERT INTO regression_runs (
        id, baseline_config_id, candidate_config_id, finding_accuracy, severity_accuracy, category_accuracy,
        recommendation_quality, false_positives, false_negatives, baseline_finding_accuracy, delta_finding_accuracy,
        passed, blocked_deploy, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      runId,
      config.id,
      config.id,
      next.finding_accuracy,
      next.severity_accuracy,
      next.category_accuracy,
      next.recommendation_quality,
      next.false_positives,
      next.false_negatives,
      baseline.finding_accuracy,
      delta,
      passed ? 1 : 0,
      blocked ? 1 : 0,
      notes,
      nowIso(),
    );

  const insertCase = getDb().prepare(
    `INSERT INTO regression_cases (id, run_id, gold_item_id, expected_json, candidate_output_json, hit)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const c of next.cases) {
    insertCase.run(id("rc"), runId, c.goldId, JSON.stringify(c.expected), JSON.stringify(c.output), c.hit ? 1 : 0);
  }

  return {
    id: runId,
    passed,
    blocked_deploy: blocked,
    finding_accuracy: next.finding_accuracy,
    severity_accuracy: next.severity_accuracy,
    category_accuracy: next.category_accuracy,
    recommendation_quality: next.recommendation_quality,
    false_positives: next.false_positives,
    false_negatives: next.false_negatives,
    baseline_finding_accuracy: baseline.finding_accuracy,
    delta_finding_accuracy: delta,
    notes,
    cases: next.cases.length,
  };
}

export function listRegressionRuns() {
  return getDb().prepare("SELECT * FROM regression_runs ORDER BY created_at DESC").all();
}

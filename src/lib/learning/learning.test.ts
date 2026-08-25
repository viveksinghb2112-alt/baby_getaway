import { describe, expect, it } from "vitest";
import { computeConfidence, patternKey } from "./normalize";
import { aggregateCorrections, mergeAggregateIntoPattern } from "./pattern-engine";
import { computePerformance } from "./metrics";
import { retrieveRelevantContext } from "./retrieval";
import { embed } from "./embeddings";
import { heuristicAnalyze } from "@/lib/ai/heuristic";
import type { CorrectionInput, KnowledgeEntry } from "@/lib/types";

describe("confidence", () => {
  it("does not trust a single correction", () => {
    expect(computeConfidence(1, 1)).toBe(0.2);
  });
  it("reaches 0.85 with 23/27 confirmed", () => {
    expect(computeConfidence(27, 23)).toBe(0.85);
  });
});

describe("pattern aggregation", () => {
  const sample = (n: number, approved = true): CorrectionInput => ({
    originalObservation: "Loose cable connection.",
    correctedObservation: "Improper cable termination / exposed conductor at panel entry.",
    originalSeverity: "Medium",
    correctedSeverity: "High",
    originalRecommendation: "Retighten.",
    correctedRecommendation: "Terminate and cover exposed conductor.",
    category: "Terminations",
    auditType: "Periodic",
    approvalStatus: approved ? "approved" : "pending_audit_final",
  });

  it("groups repeated corrections and stays pending by default", () => {
    const aggs = aggregateCorrections(Array.from({ length: 27 }, (_, i) => sample(i, i < 23)));
    expect(aggs).toHaveLength(1);
    expect(aggs[0].preferred_severity).toBe("High");
    expect(aggs[0].occurrences).toBe(27);
    expect(aggs[0].confirmed_corrections).toBe(23);
    const merged = mergeAggregateIntoPattern(undefined, aggs[0], { now: "t", id: "lrn_1" });
    expect(merged.status).toBe("pending");
  });

  it("does not auto-activate an existing rejected pattern", () => {
    const aggs = aggregateCorrections([sample(0)]);
    const existing = mergeAggregateIntoPattern(undefined, aggs[0], { now: "t", id: "x" });
    existing.status = "rejected";
    const merged = mergeAggregateIntoPattern(existing, aggs[0], { now: "t2", id: "x" });
    expect(merged.status).toBe("rejected");
  });
});

describe("pattern key", () => {
  it("is stable for the Avni exposed-conductor correction", () => {
    const key = patternKey({
      category: "Terminations",
      originalSeverity: "Medium",
      correctedSeverity: "High",
      correctedObservation: "Improper cable termination / exposed conductor at panel entry.",
    });
    expect(key.startsWith("terminations|Medium->High|")).toBe(true);
  });
});

describe("performance metrics", () => {
  it("computes acceptance and severity accuracy from reviewed findings", () => {
    const rates = computePerformance([
      {
        source: "ai",
        status: "accepted",
        ai_severity: "High",
        severity: "High",
        ai_category: "Terminations",
        category: "Terminations",
        ai_recommendation: "A",
        recommendation: "A",
      },
      {
        source: "ai",
        status: "modified",
        ai_severity: "Medium",
        severity: "High",
        ai_category: "Terminations",
        category: "Terminations",
        ai_recommendation: "A",
        recommendation: "B",
      },
      {
        source: "ai",
        status: "rejected",
        ai_severity: "Low",
        severity: "Low",
        ai_category: "X",
        category: "X",
        ai_recommendation: "C",
        recommendation: "C",
      },
      {
        source: "manual",
        status: "manual",
        ai_severity: null,
        severity: "Medium",
        ai_category: null,
        category: "Enclosures",
        ai_recommendation: null,
        recommendation: "D",
      },
    ]);
    expect(rates.findingsGenerated).toBe(3);
    expect(rates.acceptanceRate).toBe(0.333);
    expect(rates.severityAccuracy).toBe(0.5);
    expect(rates.manualAdded).toBe(1);
  });
});

describe("retrieval", () => {
  it("returns only relevant active knowledge", () => {
    const knowledge: KnowledgeEntry[] = [
      {
        id: "k1",
        learning_pattern_id: null,
        title: "Exposed conductor at panel entry",
        content: "Preferred severity: High",
        category: "Terminations",
        severity_hint: "High",
        version: 1,
        status: "active",
        embedding_json: JSON.stringify(embed("exposed conductor electrical panel termination")),
        created_at: "t",
      },
      {
        id: "k2",
        learning_pattern_id: null,
        title: "Lighting lux levels",
        content: "Unrelated",
        category: "Lighting",
        severity_hint: "Low",
        version: 1,
        status: "active",
        embedding_json: JSON.stringify(embed("office lighting lux measurement")),
        created_at: "t",
      },
    ];
    const ctx = retrieveRelevantContext("electrical panel with exposed conductor", knowledge, []);
    expect(ctx.knowledge[0].id).toBe("k1");
  });
});

describe("heuristic knowledge application", () => {
  it("uses approved knowledge to correct generic AI wording", () => {
    const knowledge: KnowledgeEntry[] = [
      {
        id: "k1",
        learning_pattern_id: null,
        title: "Improper cable termination / exposed conductor at panel entry.",
        content: [
          "Pattern: exposed conductor",
          "Preferred observation: Improper cable termination / exposed conductor at panel entry.",
          "Preferred severity: High",
          "Preferred category: Terminations",
          "Preferred recommendation: Isolate and cover exposed conductor.",
        ].join("\n"),
        category: "Terminations",
        severity_hint: "High",
        version: 1,
        status: "active",
        embedding_json: JSON.stringify(embed("exposed conductor panel termination")),
        created_at: "t",
      },
    ];
    const ctx = retrieveRelevantContext("panel exposed conductor", knowledge, []);
    const findings = heuristicAnalyze({
      filename: "main-panel-exposed-conductor.jpg",
      caption: "exposed conductor at panel",
      context: ctx,
    });
    expect(findings[0].severity).toBe("High");
    expect(findings[0].observation).toContain("exposed conductor");
    expect(findings[0].requiresAuditorVerification).toBe(true);
  });
});

import { getDb } from "@/lib/db";
import { id, nowIso } from "@/lib/ids";
import { embed } from "@/lib/learning/embeddings";
import { computePerformance } from "@/lib/learning/metrics";
import {
  aggregateCorrections,
  mergeAggregateIntoPattern,
} from "@/lib/learning/pattern-engine";
import { retrieveRelevantContext } from "@/lib/learning/retrieval";
import type {
  AiConfig,
  Audit,
  CorrectionInput,
  Finding,
  GoldItem,
  KnowledgeEntry,
  LearningPattern,
  LearningStatus,
  PerformanceSnapshot,
  Photo,
  User,
} from "@/lib/types";

export function getUserByEmail(email: string): (User & { password: string }) | undefined {
  return getDb()
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email) as (User & { password: string }) | undefined;
}

export function getUserById(userId: string): User | undefined {
  return getDb().prepare("SELECT id, email, name, role FROM users WHERE id = ?").get(userId) as
    | User
    | undefined;
}

export function listUsers(): User[] {
  return getDb().prepare("SELECT id, email, name, role FROM users ORDER BY name").all() as User[];
}

export function activeConfig(): AiConfig {
  const row = getDb().prepare("SELECT * FROM ai_configs WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1").get() as
    | AiConfig
    | undefined;
  if (!row) throw new Error("No active AI config");
  return row;
}

export function listConfigs(): AiConfig[] {
  return getDb().prepare("SELECT * FROM ai_configs ORDER BY created_at DESC").all() as AiConfig[];
}

export function bumpKnowledgeVersion(createdBy: string): AiConfig {
  const db = getDb();
  const current = activeConfig();
  const match = current.knowledge_version.match(/v(\d+)\.(\d+)/);
  const major = match ? Number(match[1]) : 0;
  const minor = match ? Number(match[2]) + 1 : 1;
  const knowledgeVersion = `ecosystem-knowledge-v${major}.${minor}`;
  db.prepare("UPDATE ai_configs SET is_active = 0").run();
  const config: AiConfig = {
    id: id("cfg"),
    model_name: current.model_name,
    model_version: current.model_version,
    prompt_version: current.prompt_version,
    knowledge_version: knowledgeVersion,
    learning_config_version: current.learning_config_version,
    is_active: 1,
    created_at: nowIso(),
  };
  db.prepare(
    `INSERT INTO ai_configs (id, model_name, model_version, prompt_version, knowledge_version, learning_config_version, is_active, created_at)
     VALUES (@id, @model_name, @model_version, @prompt_version, @knowledge_version, @learning_config_version, @is_active, @created_at)`,
  ).run(config);
  const entries = listKnowledge("active").map((e) => e.id);
  db.prepare(
    `INSERT INTO knowledge_versions (id, version_label, entry_ids_json, created_at, created_by)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id("kv"), knowledgeVersion, JSON.stringify(entries), nowIso(), createdBy);
  return config;
}

export function listAudits(): (Audit & { creator: string; photo_count: number; finding_count: number })[] {
  return getDb()
    .prepare(
      `SELECT a.*, u.name as creator,
        (SELECT COUNT(*) FROM photos p WHERE p.audit_id = a.id) as photo_count,
        (SELECT COUNT(*) FROM findings f WHERE f.audit_id = a.id) as finding_count
       FROM audits a JOIN users u ON u.id = a.created_by
       ORDER BY a.created_at DESC`,
    )
    .all() as (Audit & { creator: string; photo_count: number; finding_count: number })[];
}

export function getAudit(auditId: string): Audit | undefined {
  return getDb().prepare("SELECT * FROM audits WHERE id = ?").get(auditId) as Audit | undefined;
}

export function createAudit(input: { site_name: string; audit_type: string; created_by: string }): Audit {
  const row: Audit = {
    id: id("aud"),
    site_name: input.site_name,
    audit_type: input.audit_type,
    status: "draft",
    created_by: input.created_by,
    created_at: nowIso(),
    finalized_at: null,
    gold_eligible: 0,
    in_gold_dataset: 0,
  };
  getDb()
    .prepare(
      `INSERT INTO audits (id, site_name, audit_type, status, created_by, created_at, finalized_at, gold_eligible, in_gold_dataset)
       VALUES (@id, @site_name, @audit_type, @status, @created_by, @created_at, @finalized_at, @gold_eligible, @in_gold_dataset)`,
    )
    .run(row);
  return row;
}

export function listPhotos(auditId: string): Photo[] {
  return getDb().prepare("SELECT * FROM photos WHERE audit_id = ? ORDER BY created_at").all(auditId) as Photo[];
}

export function getPhoto(photoId: string): Photo | undefined {
  return getDb().prepare("SELECT * FROM photos WHERE id = ?").get(photoId) as Photo | undefined;
}

export function addPhoto(input: {
  audit_id: string;
  filename: string;
  caption: string | null;
  stored_path: string;
}): Photo {
  const row: Photo = {
    id: id("pho"),
    ...input,
    created_at: nowIso(),
  };
  getDb()
    .prepare(
      `INSERT INTO photos (id, audit_id, filename, caption, stored_path, created_at)
       VALUES (@id, @audit_id, @filename, @caption, @stored_path, @created_at)`,
    )
    .run(row);
  getDb().prepare("UPDATE audits SET status = 'in_review' WHERE id = ? AND status = 'draft'").run(input.audit_id);
  return row;
}

export function listFindings(auditId: string): Finding[] {
  return getDb().prepare("SELECT * FROM findings WHERE audit_id = ? ORDER BY created_at").all(auditId) as Finding[];
}

export function getFinding(findingId: string): Finding | undefined {
  return getDb().prepare("SELECT * FROM findings WHERE id = ?").get(findingId) as Finding | undefined;
}

export function insertFinding(row: Finding): void {
  getDb()
    .prepare(
      `INSERT INTO findings (
        id, audit_id, photo_id, analysis_run_id, source, status,
        ai_observation, ai_severity, ai_recommendation, ai_category,
        observation, severity, recommendation, category,
        requires_verification, auditor_approved, reviewed_by, reviewed_at, created_at
      ) VALUES (
        @id, @audit_id, @photo_id, @analysis_run_id, @source, @status,
        @ai_observation, @ai_severity, @ai_recommendation, @ai_category,
        @observation, @severity, @recommendation, @category,
        @requires_verification, @auditor_approved, @reviewed_by, @reviewed_at, @created_at
      )`,
    )
    .run(row);
}

export function recordAnalysisRun(input: {
  audit_id: string;
  photo_id: string;
  config: AiConfig;
  knowledgeIds: string[];
  goldIds: string[];
  raw_output: string;
}): string {
  const runId = id("run");
  getDb()
    .prepare(
      `INSERT INTO analysis_runs (
        id, audit_id, photo_id, model_name, model_version, prompt_version,
        knowledge_version, learning_config_version, knowledge_ids_json, gold_example_ids_json, created_at, raw_output
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      runId,
      input.audit_id,
      input.photo_id,
      input.config.model_name,
      input.config.model_version,
      input.config.prompt_version,
      input.config.knowledge_version,
      input.config.learning_config_version,
      JSON.stringify(input.knowledgeIds),
      JSON.stringify(input.goldIds),
      nowIso(),
      input.raw_output,
    );
  return runId;
}

export function getAnalysisRun(runId: string) {
  return getDb().prepare("SELECT * FROM analysis_runs WHERE id = ?").get(runId);
}

export function listAnalysisRuns(auditId: string) {
  return getDb().prepare("SELECT * FROM analysis_runs WHERE audit_id = ? ORDER BY created_at DESC").all(auditId);
}

export function reviewFinding(input: {
  findingId: string;
  reviewerId: string;
  action: "accept" | "modify" | "reject";
  observation: string;
  severity: string;
  recommendation: string;
  category: string;
}): Finding {
  const finding = getFinding(input.findingId);
  if (!finding) throw new Error("Finding not found");
  const audit = getAudit(finding.audit_id);
  if (!audit) throw new Error("Audit not found");
  if (audit.status === "finalized") throw new Error("Finalized audits cannot be edited");

  const changed =
    input.action === "modify" &&
    (input.observation !== finding.observation ||
      input.severity !== finding.severity ||
      input.recommendation !== finding.recommendation ||
      input.category !== finding.category);

  const status =
    input.action === "reject" ? "rejected" : changed || input.action === "modify" ? "modified" : "accepted";

  const approved = status === "rejected" ? 0 : 1;
  const reviewedAt = nowIso();

  getDb()
    .prepare(
      `UPDATE findings SET
        status = ?, observation = ?, severity = ?, recommendation = ?, category = ?,
        requires_verification = 0, auditor_approved = ?, reviewed_by = ?, reviewed_at = ?
       WHERE id = ?`,
    )
    .run(
      status,
      input.action === "reject" ? finding.observation : input.observation,
      input.action === "reject" ? finding.severity : input.severity,
      input.action === "reject" ? finding.recommendation : input.recommendation,
      input.action === "reject" ? finding.category : input.category,
      approved,
      input.reviewerId,
      reviewedAt,
      input.findingId,
    );

  getDb()
    .prepare(
      `INSERT INTO feedback_events (id, audit_id, finding_id, event_type, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id("fb"),
      finding.audit_id,
      finding.id,
      status,
      JSON.stringify({ action: input.action }),
      reviewedAt,
    );

  if (status === "modified" && finding.source === "ai") {
    getDb()
      .prepare(
        `INSERT INTO finding_corrections (
          id, finding_id, original_observation, corrected_observation,
          original_severity, corrected_severity, original_recommendation, corrected_recommendation,
          category, photo_id, audit_type, timestamp, auditor_id, approval_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id("cor"),
        finding.id,
        finding.ai_observation ?? finding.observation,
        input.observation,
        finding.ai_severity ?? finding.severity,
        input.severity,
        finding.ai_recommendation ?? finding.recommendation,
        input.recommendation,
        input.category,
        finding.photo_id,
        audit.audit_type,
        reviewedAt,
        input.reviewerId,
        "pending_audit_final",
      );
  }

  return getFinding(input.findingId)!;
}

export function addManualFinding(input: {
  audit_id: string;
  photo_id: string | null;
  observation: string;
  severity: string;
  recommendation: string;
  category: string;
  reviewerId: string;
}): Finding {
  const row: Finding = {
    id: id("fnd"),
    audit_id: input.audit_id,
    photo_id: input.photo_id,
    analysis_run_id: null,
    source: "manual",
    status: "manual",
    ai_observation: null,
    ai_severity: null,
    ai_recommendation: null,
    ai_category: null,
    observation: input.observation,
    severity: input.severity,
    recommendation: input.recommendation,
    category: input.category,
    requires_verification: 0,
    auditor_approved: 1,
    reviewed_by: input.reviewerId,
    reviewed_at: nowIso(),
    created_at: nowIso(),
  };
  insertFinding(row);
  getDb()
    .prepare(
      `INSERT INTO feedback_events (id, audit_id, finding_id, event_type, payload_json, created_at)
       VALUES (?, ?, ?, 'manual', '{}', ?)`,
    )
    .run(id("fb"), input.audit_id, row.id, nowIso());
  return row;
}

export function listCorrections(): CorrectionInput[] {
  const rows = getDb()
    .prepare(
      `SELECT original_observation as originalObservation, corrected_observation as correctedObservation,
              original_severity as originalSeverity, corrected_severity as correctedSeverity,
              original_recommendation as originalRecommendation, corrected_recommendation as correctedRecommendation,
              category, photo_id as photoId, audit_type as auditType, approval_status as approvalStatus
       FROM finding_corrections`,
    )
    .all() as CorrectionInput[];
  return rows;
}

export function listPatterns(): LearningPattern[] {
  return getDb().prepare("SELECT * FROM learning_patterns ORDER BY confidence DESC, occurrences DESC").all() as LearningPattern[];
}

export function getPattern(patternId: string): LearningPattern | undefined {
  return getDb().prepare("SELECT * FROM learning_patterns WHERE id = ?").get(patternId) as LearningPattern | undefined;
}

export function refreshPatternsFromCorrections(): LearningPattern[] {
  const aggregates = aggregateCorrections(listCorrections());
  const existing = listPatterns();
  const byKey = new Map(existing.map((p) => [p.pattern_key, p]));
  const upsert = getDb().prepare(
    `INSERT INTO learning_patterns (
      id, pattern_key, pattern, preferred_observation, preferred_severity, preferred_recommendation, preferred_category,
      ai_example_observation, ai_example_severity, occurrences, confirmed_corrections, confidence, status,
      suggested_learning, admin_notes, created_at, updated_at, decided_at, decided_by
    ) VALUES (
      @id, @pattern_key, @pattern, @preferred_observation, @preferred_severity, @preferred_recommendation, @preferred_category,
      @ai_example_observation, @ai_example_severity, @occurrences, @confirmed_corrections, @confidence, @status,
      @suggested_learning, @admin_notes, @created_at, @updated_at, @decided_at, @decided_by
    )
    ON CONFLICT(pattern_key) DO UPDATE SET
      pattern = excluded.pattern,
      preferred_observation = excluded.preferred_observation,
      preferred_severity = excluded.preferred_severity,
      preferred_recommendation = excluded.preferred_recommendation,
      preferred_category = excluded.preferred_category,
      ai_example_observation = excluded.ai_example_observation,
      ai_example_severity = excluded.ai_example_severity,
      occurrences = excluded.occurrences,
      confirmed_corrections = excluded.confirmed_corrections,
      confidence = excluded.confidence,
      suggested_learning = excluded.suggested_learning,
      updated_at = excluded.updated_at`,
  );

  const tx = getDb().transaction(() => {
    for (const agg of aggregates) {
      const merged = mergeAggregateIntoPattern(byKey.get(agg.pattern_key), agg, {
        now: nowIso(),
        id: id("lrn"),
      });
      upsert.run(merged);
    }
  });
  tx();
  return listPatterns();
}

export function decidePattern(input: {
  patternId: string;
  decision: "approve" | "reject" | "activate" | "deprecate";
  adminId: string;
  notes?: string;
}): LearningPattern {
  const pattern = getPattern(input.patternId);
  if (!pattern) throw new Error("Pattern not found");

  const statusMap: Record<typeof input.decision, LearningStatus> = {
    approve: "approved",
    reject: "rejected",
    activate: "active",
    deprecate: "deprecated",
  };
  const status = statusMap[input.decision];
  getDb()
    .prepare(
      `UPDATE learning_patterns SET status = ?, admin_notes = ?, decided_at = ?, decided_by = ?, updated_at = ? WHERE id = ?`,
    )
    .run(status, input.notes ?? pattern.admin_notes, nowIso(), input.adminId, nowIso(), pattern.id);

  if (input.decision === "approve" || input.decision === "activate") {
    const content = [
      `Pattern: ${pattern.pattern}`,
      `Preferred observation: ${pattern.preferred_observation}`,
      `Preferred severity: ${pattern.preferred_severity}`,
      `Preferred category: ${pattern.preferred_category}`,
      `Preferred recommendation: ${pattern.preferred_recommendation}`,
    ].join("\n");
    const existing = getDb()
      .prepare("SELECT * FROM knowledge_entries WHERE learning_pattern_id = ? ORDER BY version DESC LIMIT 1")
      .get(pattern.id) as KnowledgeEntry | undefined;
    const knowledgeStatus = input.decision === "activate" ? "active" : "inactive";
    if (existing) {
      getDb()
        .prepare(
          `UPDATE knowledge_entries SET title = ?, content = ?, category = ?, severity_hint = ?, status = ?, embedding_json = ? WHERE id = ?`,
        )
        .run(
          pattern.preferred_observation,
          content,
          pattern.preferred_category,
          pattern.preferred_severity,
          knowledgeStatus,
          JSON.stringify(embed(`${pattern.preferred_observation} ${pattern.preferred_category} ${content}`)),
          existing.id,
        );
    } else {
      getDb()
        .prepare(
          `INSERT INTO knowledge_entries (
            id, learning_pattern_id, title, content, category, severity_hint, version, status, embedding_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        )
        .run(
          id("know"),
          pattern.id,
          pattern.preferred_observation,
          content,
          pattern.preferred_category,
          pattern.preferred_severity,
          knowledgeStatus,
          JSON.stringify(embed(`${pattern.preferred_observation} ${pattern.preferred_category} ${content}`)),
          nowIso(),
        );
    }
  }

  if (input.decision === "reject" || input.decision === "deprecate") {
    getDb()
      .prepare(
        `UPDATE knowledge_entries SET status = 'deprecated' WHERE learning_pattern_id = ?`,
      )
      .run(pattern.id);
  }

  return getPattern(input.patternId)!;
}

export function listKnowledge(status?: string): KnowledgeEntry[] {
  if (status) {
    return getDb().prepare("SELECT * FROM knowledge_entries WHERE status = ? ORDER BY created_at DESC").all(status) as KnowledgeEntry[];
  }
  return getDb().prepare("SELECT * FROM knowledge_entries ORDER BY created_at DESC").all() as KnowledgeEntry[];
}

export function listGoldItems(): GoldItem[] {
  return getDb().prepare("SELECT * FROM gold_items ORDER BY created_at DESC").all() as GoldItem[];
}

export function retrievalPack(query: string) {
  return retrieveRelevantContext(query, listKnowledge("active"), listGoldItems());
}

export function finalizeAudit(auditId: string): Audit {
  const audit = getAudit(auditId);
  if (!audit) throw new Error("Audit not found");
  const findings = listFindings(auditId);
  const pending = findings.filter((f) => f.status === "pending_review");
  if (pending.length > 0) {
    throw new Error("All AI findings must be reviewed before finalizing");
  }

  const approved = findings.filter((f) => f.auditor_approved === 1);
  const ts = nowIso();
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE audits SET status = 'finalized', finalized_at = ?, gold_eligible = 1, in_gold_dataset = 1 WHERE id = ?`,
    ).run(ts, auditId);
    db.prepare(`UPDATE finding_corrections SET approval_status = 'approved' WHERE finding_id IN (SELECT id FROM findings WHERE audit_id = ?)`).run(
      auditId,
    );
    for (const f of approved) {
      const exists = db.prepare("SELECT id FROM gold_items WHERE finding_id = ?").get(f.id);
      if (exists) continue;
      const text = `${f.observation} ${f.category} ${f.severity} ${f.recommendation}`;
      db.prepare(
        `INSERT INTO gold_items (id, audit_id, finding_id, photo_id, observation, severity, category, recommendation, embedding_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id("gold"),
        auditId,
        f.id,
        f.photo_id,
        f.observation,
        f.severity,
        f.category,
        f.recommendation,
        JSON.stringify(embed(text)),
        ts,
      );
    }
  });
  tx();
  refreshPatternsFromCorrections();
  rebuildLiveSnapshot();
  return getAudit(auditId)!;
}

export function listSnapshots(): PerformanceSnapshot[] {
  return getDb().prepare("SELECT * FROM performance_snapshots ORDER BY period_start").all() as PerformanceSnapshot[];
}

export function rebuildLiveSnapshot(): PerformanceSnapshot {
  const findings = getDb().prepare("SELECT * FROM findings").all() as Finding[];
  const metrics = computePerformance(findings);
  const snapshot: PerformanceSnapshot = {
    id: "snap_live",
    period_label: "All reviewed data",
    period_start: "1970-01-01",
    period_end: nowIso().slice(0, 10),
    findings_generated: metrics.findingsGenerated,
    accepted: metrics.accepted,
    modified: metrics.modified,
    rejected: metrics.rejected,
    manual_added: metrics.manualAdded,
    acceptance_rate: metrics.acceptanceRate,
    modification_rate: metrics.modificationRate,
    rejection_rate: metrics.rejectionRate,
    manual_gap: metrics.manualDetectionGap,
    severity_accuracy: metrics.severityAccuracy,
    category_accuracy: metrics.categoryAccuracy,
    recommendation_accuracy: metrics.recommendationAccuracy,
    created_at: nowIso(),
  };
  getDb()
    .prepare(
      `INSERT INTO performance_snapshots (
        id, period_label, period_start, period_end, findings_generated, accepted, modified, rejected, manual_added,
        acceptance_rate, modification_rate, rejection_rate, manual_gap, severity_accuracy, category_accuracy, recommendation_accuracy, created_at
      ) VALUES (
        @id, @period_label, @period_start, @period_end, @findings_generated, @accepted, @modified, @rejected, @manual_added,
        @acceptance_rate, @modification_rate, @rejection_rate, @manual_gap, @severity_accuracy, @category_accuracy, @recommendation_accuracy, @created_at
      )
      ON CONFLICT(period_label) DO UPDATE SET
        period_end = excluded.period_end,
        findings_generated = excluded.findings_generated,
        accepted = excluded.accepted,
        modified = excluded.modified,
        rejected = excluded.rejected,
        manual_added = excluded.manual_added,
        acceptance_rate = excluded.acceptance_rate,
        modification_rate = excluded.modification_rate,
        rejection_rate = excluded.rejection_rate,
        manual_gap = excluded.manual_gap,
        severity_accuracy = excluded.severity_accuracy,
        category_accuracy = excluded.category_accuracy,
        recommendation_accuracy = excluded.recommendation_accuracy,
        created_at = excluded.created_at`,
    )
    .run(snapshot);
  return snapshot;
}

export function insertSnapshot(row: PerformanceSnapshot): void {
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO performance_snapshots (
        id, period_label, period_start, period_end, findings_generated, accepted, modified, rejected, manual_added,
        acceptance_rate, modification_rate, rejection_rate, manual_gap, severity_accuracy, category_accuracy, recommendation_accuracy, created_at
      ) VALUES (
        @id, @period_label, @period_start, @period_end, @findings_generated, @accepted, @modified, @rejected, @manual_added,
        @acceptance_rate, @modification_rate, @rejection_rate, @manual_gap, @severity_accuracy, @category_accuracy, @recommendation_accuracy, @created_at
      )`,
    )
    .run(row);
}

export function countUsers(): number {
  const row = getDb().prepare("SELECT COUNT(*) as c FROM users").get() as { c: number };
  return row.c;
}

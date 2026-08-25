import { getDb } from "@/lib/db";
import { embed } from "@/lib/learning/embeddings";
import { computeConfidence } from "@/lib/learning/normalize";
import {
  DEFAULT_KNOWLEDGE_VERSION,
  DEFAULT_MODEL_NAME,
  DEFAULT_MODEL_VERSION,
  LEARNING_CONFIG_VERSION,
  PROMPT_VERSION,
} from "@/lib/ai/prompts";
import { patternKey } from "@/lib/learning/normalize";
import { countUsers, insertFinding, insertSnapshot, refreshPatternsFromCorrections, rebuildLiveSnapshot } from "@/lib/repo";
import type { Finding } from "@/lib/types";

function insertUser(row: { id: string; email: string; name: string; role: string; password: string }) {
  getDb()
    .prepare("INSERT INTO users (id, email, name, role, password) VALUES (@id, @email, @name, @role, @password)")
    .run(row);
}

export function seedIfEmpty(): void {
  if (countUsers() > 0) return;
  seedAll();
}

export function seedAll(): void {
  const db = getDb();
  const adminId = "usr_admin";
  const auditorId = "usr_auditor";

  insertUser({
    id: adminId,
    email: "admin@avni.tech",
    name: "Priya Shah",
    role: "admin",
    password: "admin123",
  });
  insertUser({
    id: auditorId,
    email: "auditor@avni.tech",
    name: "James Okonkwo",
    role: "auditor",
    password: "auditor123",
  });

  db.prepare(
    `INSERT INTO ai_configs (id, model_name, model_version, prompt_version, knowledge_version, learning_config_version, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(
    "cfg_active",
    DEFAULT_MODEL_NAME,
    DEFAULT_MODEL_VERSION,
    PROMPT_VERSION,
    DEFAULT_KNOWLEDGE_VERSION,
    LEARNING_CONFIG_VERSION,
    "2026-04-01T09:00:00.000Z",
  );

  db.prepare(
    `INSERT INTO knowledge_versions (id, version_label, entry_ids_json, created_at, created_by)
     VALUES (?, ?, '[]', ?, ?)`,
  ).run("kv_08", DEFAULT_KNOWLEDGE_VERSION, "2026-04-01T09:00:00.000Z", adminId);

  const goldAuditId = "aud_gold_harbor";
  db.prepare(
    `INSERT INTO audits (id, site_name, audit_type, status, created_by, created_at, finalized_at, gold_eligible, in_gold_dataset)
     VALUES (?, ?, ?, 'finalized', ?, ?, ?, 1, 1)`,
  ).run(
    goldAuditId,
    "Harbor Logistics Substation",
    "Periodic electrical inspection",
    auditorId,
    "2026-03-12T10:00:00.000Z",
    "2026-03-12T16:00:00.000Z",
  );

  const liveAuditId = "aud_live_plant";
  db.prepare(
    `INSERT INTO audits (id, site_name, audit_type, status, created_by, created_at, finalized_at, gold_eligible, in_gold_dataset)
     VALUES (?, ?, ?, 'in_review', ?, ?, NULL, 0, 0)`,
  ).run(
    liveAuditId,
    "Avni Plant 4 — MCC Room",
    "Condition assessment",
    auditorId,
    "2026-08-20T08:30:00.000Z",
  );

  const photos = [
    {
      id: "pho_panel_exposed",
      audit_id: goldAuditId,
      filename: "main-panel-exposed-conductor.jpg",
      caption: "Main LV panel incoming termination",
      stored_path: "/samples/panel-exposed.svg",
    },
    {
      id: "pho_blank",
      audit_id: goldAuditId,
      filename: "enclosure-missing-blank.jpg",
      caption: "Side of enclosure with unused opening",
      stored_path: "/samples/enclosure-blank.svg",
    },
    {
      id: "pho_live",
      audit_id: liveAuditId,
      filename: "mcc-panel-exposed-conductor.jpg",
      caption: "MCC incomer — possible exposed conductor",
      stored_path: "/samples/panel-exposed.svg",
    },
  ];
  const photoStmt = db.prepare(
    `INSERT INTO photos (id, audit_id, filename, caption, stored_path, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const p of photos) {
    photoStmt.run(p.id, p.audit_id, p.filename, p.caption, p.stored_path, "2026-03-12T10:15:00.000Z");
  }

  db.prepare(
    `INSERT INTO analysis_runs (
      id, audit_id, photo_id, model_name, model_version, prompt_version, knowledge_version,
      learning_config_version, knowledge_ids_json, gold_example_ids_json, created_at, raw_output
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?)`,
  ).run(
    "run_gold_1",
    goldAuditId,
    "pho_panel_exposed",
    DEFAULT_MODEL_NAME,
    DEFAULT_MODEL_VERSION,
    PROMPT_VERSION,
    DEFAULT_KNOWLEDGE_VERSION,
    LEARNING_CONFIG_VERSION,
    "2026-03-12T10:20:00.000Z",
    '{"findings":[{"observation":"Loose cable connection."}]}',
  );

  const goldFindings: Finding[] = [
    {
      id: "fnd_gold_term",
      audit_id: goldAuditId,
      photo_id: "pho_panel_exposed",
      analysis_run_id: "run_gold_1",
      source: "ai",
      status: "modified",
      ai_observation: "Loose cable connection.",
      ai_severity: "Medium",
      ai_recommendation: "Inspect the cable connection and retighten if required.",
      ai_category: "Terminations",
      observation: "Improper cable termination / exposed conductor at panel entry.",
      severity: "High",
      recommendation: "Isolate, terminate with a suitable gland/lug, and cover any exposed conductor before energizing.",
      category: "Terminations",
      requires_verification: 0,
      auditor_approved: 1,
      reviewed_by: auditorId,
      reviewed_at: "2026-03-12T11:00:00.000Z",
      created_at: "2026-03-12T10:20:00.000Z",
    },
    {
      id: "fnd_gold_label",
      audit_id: goldAuditId,
      photo_id: "pho_blank",
      analysis_run_id: null,
      source: "ai",
      status: "accepted",
      ai_observation: "Circuit identification may be incomplete.",
      ai_severity: "Low",
      ai_recommendation: "Verify circuit directory labelling.",
      ai_category: "Identification",
      observation: "Circuit identification may be incomplete.",
      severity: "Low",
      recommendation: "Verify circuit directory labelling.",
      category: "Identification",
      requires_verification: 0,
      auditor_approved: 1,
      reviewed_by: auditorId,
      reviewed_at: "2026-03-12T11:30:00.000Z",
      created_at: "2026-03-12T10:40:00.000Z",
    },
    {
      id: "fnd_gold_blank",
      audit_id: goldAuditId,
      photo_id: "pho_blank",
      analysis_run_id: null,
      source: "manual",
      status: "manual",
      ai_observation: null,
      ai_severity: null,
      ai_recommendation: null,
      ai_category: null,
      observation: "Unused enclosure knockout left open.",
      severity: "Medium",
      recommendation: "Install a compatible blanking plate to maintain IP rating.",
      category: "Enclosures",
      requires_verification: 0,
      auditor_approved: 1,
      reviewed_by: auditorId,
      reviewed_at: "2026-03-12T11:20:00.000Z",
      created_at: "2026-03-12T11:20:00.000Z",
    },
  ];
  for (const f of goldFindings) insertFinding(f);

  const liveFinding: Finding = {
    id: "fnd_live_term",
    audit_id: liveAuditId,
    photo_id: "pho_live",
    analysis_run_id: null,
    source: "ai",
    status: "pending_review",
    ai_observation: "Loose cable connection.",
    ai_severity: "Medium",
    ai_recommendation: "Inspect the cable connection and retighten if required.",
    ai_category: "Terminations",
    observation: "Loose cable connection.",
    severity: "Medium",
    recommendation: "Inspect the cable connection and retighten if required.",
    category: "Terminations",
    requires_verification: 1,
    auditor_approved: 0,
    reviewed_by: null,
    reviewed_at: null,
    created_at: "2026-08-20T08:45:00.000Z",
  };
  insertFinding(liveFinding);

  const cor = db.prepare(
    `INSERT INTO finding_corrections (
      id, finding_id, original_observation, corrected_observation, original_severity, corrected_severity,
      original_recommendation, corrected_recommendation, category, photo_id, audit_type, timestamp, auditor_id, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (let i = 0; i < 27; i++) {
    const approved = i < 23 ? "approved" : "pending_audit_final";
    cor.run(
      `cor_term_${i}`,
      i === 0 ? "fnd_gold_term" : "fnd_gold_term",
      "Loose cable connection.",
      "Improper cable termination / exposed conductor at panel entry.",
      "Medium",
      "High",
      "Inspect the cable connection and retighten if required.",
      "Isolate, terminate with a suitable gland/lug, and cover any exposed conductor before energizing.",
      "Terminations",
      "pho_panel_exposed",
      "Periodic electrical inspection",
      `2026-0${(i % 5) + 3}-1${i % 9}T12:00:00.000Z`,
      auditorId,
      approved,
    );
  }

  for (let i = 0; i < 6; i++) {
    cor.run(
      `cor_blank_${i}`,
      "fnd_gold_blank",
      "Hole in panel.",
      "Unused enclosure knockout left open.",
      "Low",
      "Medium",
      "Cover the hole.",
      "Install a compatible blanking plate to maintain IP rating.",
      "Enclosures",
      "pho_blank",
      "Periodic electrical inspection",
      `2026-05-0${i + 1}T12:00:00.000Z`,
      auditorId,
      "approved",
    );
  }

  const patternId = "lrn_exposed_conductor";
  const confidence = computeConfidence(27, 23);
  db.prepare(
    `INSERT INTO learning_patterns (
      id, pattern_key, pattern, preferred_observation, preferred_severity, preferred_recommendation, preferred_category,
      ai_example_observation, ai_example_severity, occurrences, confirmed_corrections, confidence, status,
      suggested_learning, admin_notes, created_at, updated_at, decided_at, decided_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL, ?, ?, NULL, NULL)`,
  ).run(
    patternId,
    patternKey({
      category: "Terminations",
      originalSeverity: "Medium",
      correctedSeverity: "High",
      correctedObservation: "Improper cable termination / exposed conductor at panel entry.",
    }),
    "AI frequently classifies this terminations observation as Medium, but auditors classify it as High.",
    "Improper cable termination / exposed conductor at panel entry.",
    "High",
    "Isolate, terminate with a suitable gland/lug, and cover any exposed conductor before energizing.",
    "Terminations",
    "Loose cable connection.",
    "Medium",
    27,
    23,
    confidence,
    'Prefer observation "Improper cable termination / exposed conductor at panel entry." at severity High. Recommendation: Isolate, terminate with a suitable gland/lug, and cover any exposed conductor before energizing.',
    "2026-06-01T00:00:00.000Z",
    "2026-08-01T00:00:00.000Z",
  );

  const activePatternId = "lrn_ip_blank";
  db.prepare(
    `INSERT INTO learning_patterns (
      id, pattern_key, pattern, preferred_observation, preferred_severity, preferred_recommendation, preferred_category,
      ai_example_observation, ai_example_severity, occurrences, confirmed_corrections, confidence, status,
      suggested_learning, admin_notes, created_at, updated_at, decided_at, decided_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 6, 6, ?, 'active', ?, 'Approved by learning review 2026-06-15', ?, ?, ?, ?)`,
  ).run(
    activePatternId,
    patternKey({
      category: "Enclosures",
      originalSeverity: "Low",
      correctedSeverity: "Medium",
      correctedObservation: "Unused enclosure knockout left open.",
    }),
    "AI frequently classifies this enclosures observation as Low, but auditors classify it as Medium.",
    "Unused enclosure knockout left open.",
    "Medium",
    "Install a compatible blanking plate to maintain IP rating.",
    "Enclosures",
    "Hole in panel.",
    "Low",
    computeConfidence(6, 6),
    'Prefer observation "Unused enclosure knockout left open." at severity Medium.',
    "2026-05-01T00:00:00.000Z",
    "2026-06-15T00:00:00.000Z",
    "2026-06-15T00:00:00.000Z",
    adminId,
  );

  const knowledgeContent = [
    "Pattern: Unused enclosure openings reduce IP rating.",
    "Preferred observation: Unused enclosure knockout left open.",
    "Preferred severity: Medium",
    "Preferred category: Enclosures",
    "Preferred recommendation: Install a compatible blanking plate to maintain IP rating.",
  ].join("\n");
  db.prepare(
    `INSERT INTO knowledge_entries (id, learning_pattern_id, title, content, category, severity_hint, version, status, embedding_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'active', ?, ?)`,
  ).run(
    "know_blank",
    activePatternId,
    "Unused enclosure knockout left open.",
    knowledgeContent,
    "Enclosures",
    "Medium",
    JSON.stringify(embed(`Unused enclosure knockout left open. Enclosures ${knowledgeContent}`)),
    "2026-06-15T00:00:00.000Z",
  );

  for (const f of goldFindings) {
    const text = `${f.observation} ${f.category} ${f.severity} ${f.recommendation}`;
    db.prepare(
      `INSERT INTO gold_items (id, audit_id, finding_id, photo_id, observation, severity, category, recommendation, embedding_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `gold_${f.id}`,
      goldAuditId,
      f.id,
      f.photo_id,
      f.observation,
      f.severity,
      f.category,
      f.recommendation,
      JSON.stringify(embed(text)),
      "2026-03-12T16:00:00.000Z",
    );
  }

  const months = [
    { id: "snap_m1", label: "Month 1", start: "2026-01-01", end: "2026-01-31", acc: 0.61, mod: 0.24, rej: 0.15, sev: 0.58, cat: 0.7, gen: 80, man: 14 },
    { id: "snap_m2", label: "Month 2", start: "2026-02-01", end: "2026-02-28", acc: 0.68, mod: 0.2, rej: 0.12, sev: 0.64, cat: 0.74, gen: 92, man: 12 },
    { id: "snap_m3", label: "Month 3", start: "2026-03-01", end: "2026-03-31", acc: 0.76, mod: 0.16, rej: 0.08, sev: 0.71, cat: 0.8, gen: 110, man: 10 },
    { id: "snap_m4", label: "Month 4", start: "2026-04-01", end: "2026-04-30", acc: 0.82, mod: 0.12, rej: 0.06, sev: 0.78, cat: 0.85, gen: 125, man: 8 },
  ];
  for (const m of months) {
    const accepted = Math.round(m.gen * m.acc);
    const modified = Math.round(m.gen * m.mod);
    const rejected = m.gen - accepted - modified;
    insertSnapshot({
      id: m.id,
      period_label: m.label,
      period_start: m.start,
      period_end: m.end,
      findings_generated: m.gen,
      accepted,
      modified,
      rejected,
      manual_added: m.man,
      acceptance_rate: m.acc,
      modification_rate: m.mod,
      rejection_rate: m.rej,
      manual_gap: m.man / (m.gen + m.man),
      severity_accuracy: m.sev,
      category_accuracy: m.cat,
      recommendation_accuracy: m.acc - 0.05,
      created_at: `${m.end}T23:00:00.000Z`,
    });
  }

  refreshPatternsFromCorrections();
  rebuildLiveSnapshot();
}

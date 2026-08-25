export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('auditor', 'admin')),
  password TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_configs (
  id TEXT PRIMARY KEY,
  model_name TEXT NOT NULL,
  model_version TEXT,
  prompt_version TEXT NOT NULL,
  knowledge_version TEXT NOT NULL,
  learning_config_version TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audits (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  audit_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_review', 'finalized')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  finalized_at TEXT,
  gold_eligible INTEGER NOT NULL DEFAULT 0,
  in_gold_dataset INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (created_by) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  caption TEXT,
  stored_path TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (audit_id) REFERENCES audits(id)
);
CREATE TABLE IF NOT EXISTS analysis_runs (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  photo_id TEXT NOT NULL,
  model_name TEXT NOT NULL,
  model_version TEXT,
  prompt_version TEXT NOT NULL,
  knowledge_version TEXT NOT NULL,
  learning_config_version TEXT NOT NULL,
  knowledge_ids_json TEXT NOT NULL,
  gold_example_ids_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  raw_output TEXT,
  FOREIGN KEY (audit_id) REFERENCES audits(id),
  FOREIGN KEY (photo_id) REFERENCES photos(id)
);
CREATE TABLE IF NOT EXISTS findings (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  photo_id TEXT,
  analysis_run_id TEXT,
  source TEXT NOT NULL CHECK (source IN ('ai', 'manual')),
  status TEXT NOT NULL CHECK (status IN ('pending_review', 'accepted', 'modified', 'rejected', 'manual')),
  ai_observation TEXT,
  ai_severity TEXT,
  ai_recommendation TEXT,
  ai_category TEXT,
  observation TEXT NOT NULL,
  severity TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  category TEXT NOT NULL,
  requires_verification INTEGER NOT NULL DEFAULT 1,
  auditor_approved INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (audit_id) REFERENCES audits(id),
  FOREIGN KEY (photo_id) REFERENCES photos(id),
  FOREIGN KEY (analysis_run_id) REFERENCES analysis_runs(id)
);
CREATE TABLE IF NOT EXISTS finding_corrections (
  id TEXT PRIMARY KEY,
  finding_id TEXT NOT NULL,
  original_observation TEXT NOT NULL,
  corrected_observation TEXT NOT NULL,
  original_severity TEXT NOT NULL,
  corrected_severity TEXT NOT NULL,
  original_recommendation TEXT NOT NULL,
  corrected_recommendation TEXT NOT NULL,
  category TEXT NOT NULL,
  photo_id TEXT,
  audit_type TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  auditor_id TEXT NOT NULL,
  approval_status TEXT NOT NULL,
  FOREIGN KEY (finding_id) REFERENCES findings(id)
);
CREATE TABLE IF NOT EXISTS feedback_events (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  finding_id TEXT,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS learning_patterns (
  id TEXT PRIMARY KEY,
  pattern_key TEXT NOT NULL UNIQUE,
  pattern TEXT NOT NULL,
  preferred_observation TEXT NOT NULL,
  preferred_severity TEXT NOT NULL,
  preferred_recommendation TEXT NOT NULL,
  preferred_category TEXT NOT NULL,
  ai_example_observation TEXT,
  ai_example_severity TEXT,
  occurrences INTEGER NOT NULL DEFAULT 0,
  confirmed_corrections INTEGER NOT NULL DEFAULT 0,
  confidence REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'active', 'deprecated')),
  suggested_learning TEXT NOT NULL,
  admin_notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT
);
CREATE TABLE IF NOT EXISTS knowledge_entries (
  id TEXT PRIMARY KEY,
  learning_pattern_id TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT,
  severity_hint TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('inactive', 'active', 'deprecated')),
  embedding_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (learning_pattern_id) REFERENCES learning_patterns(id)
);
CREATE TABLE IF NOT EXISTS gold_items (
  id TEXT PRIMARY KEY,
  audit_id TEXT NOT NULL,
  finding_id TEXT NOT NULL,
  photo_id TEXT,
  observation TEXT NOT NULL,
  severity TEXT NOT NULL,
  category TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  embedding_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (audit_id) REFERENCES audits(id),
  FOREIGN KEY (finding_id) REFERENCES findings(id)
);
CREATE TABLE IF NOT EXISTS performance_snapshots (
  id TEXT PRIMARY KEY,
  period_label TEXT NOT NULL UNIQUE,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  findings_generated INTEGER NOT NULL,
  accepted INTEGER NOT NULL,
  modified INTEGER NOT NULL,
  rejected INTEGER NOT NULL,
  manual_added INTEGER NOT NULL,
  acceptance_rate REAL,
  modification_rate REAL,
  rejection_rate REAL,
  manual_gap REAL,
  severity_accuracy REAL,
  category_accuracy REAL,
  recommendation_accuracy REAL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS regression_runs (
  id TEXT PRIMARY KEY,
  baseline_config_id TEXT,
  candidate_config_id TEXT,
  finding_accuracy REAL,
  severity_accuracy REAL,
  category_accuracy REAL,
  recommendation_quality REAL,
  false_positives INTEGER,
  false_negatives INTEGER,
  baseline_finding_accuracy REAL,
  delta_finding_accuracy REAL,
  passed INTEGER NOT NULL,
  blocked_deploy INTEGER NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS regression_cases (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  gold_item_id TEXT NOT NULL,
  expected_json TEXT NOT NULL,
  candidate_output_json TEXT NOT NULL,
  hit INTEGER NOT NULL,
  FOREIGN KEY (run_id) REFERENCES regression_runs(id)
);
CREATE TABLE IF NOT EXISTS knowledge_versions (
  id TEXT PRIMARY KEY,
  version_label TEXT NOT NULL UNIQUE,
  entry_ids_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT
);
`;

export type Role = "auditor" | "admin";
export type Severity = "Low" | "Medium" | "High" | "Critical";
export type FindingStatus =
  | "pending_review"
  | "accepted"
  | "modified"
  | "rejected"
  | "manual";
export type LearningStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "active"
  | "deprecated";

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export type Audit = {
  id: string;
  site_name: string;
  audit_type: string;
  status: "draft" | "in_review" | "finalized";
  created_by: string;
  created_at: string;
  finalized_at: string | null;
  gold_eligible: number;
  in_gold_dataset: number;
};

export type Photo = {
  id: string;
  audit_id: string;
  filename: string;
  caption: string | null;
  stored_path: string;
  created_at: string;
};

export type Finding = {
  id: string;
  audit_id: string;
  photo_id: string | null;
  analysis_run_id: string | null;
  source: "ai" | "manual";
  status: FindingStatus;
  ai_observation: string | null;
  ai_severity: string | null;
  ai_recommendation: string | null;
  ai_category: string | null;
  observation: string;
  severity: string;
  recommendation: string;
  category: string;
  requires_verification: number;
  auditor_approved: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type LearningPattern = {
  id: string;
  pattern_key: string;
  pattern: string;
  preferred_observation: string;
  preferred_severity: string;
  preferred_recommendation: string;
  preferred_category: string;
  ai_example_observation: string | null;
  ai_example_severity: string | null;
  occurrences: number;
  confirmed_corrections: number;
  confidence: number;
  status: LearningStatus;
  suggested_learning: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  decided_by: string | null;
};

export type KnowledgeEntry = {
  id: string;
  learning_pattern_id: string | null;
  title: string;
  content: string;
  category: string | null;
  severity_hint: string | null;
  version: number;
  status: "inactive" | "active" | "deprecated";
  embedding_json: string;
  created_at: string;
};

export type GoldItem = {
  id: string;
  audit_id: string;
  finding_id: string;
  photo_id: string | null;
  observation: string;
  severity: string;
  category: string;
  recommendation: string;
  embedding_json: string;
  created_at: string;
};

export type AiConfig = {
  id: string;
  model_name: string;
  model_version: string | null;
  prompt_version: string;
  knowledge_version: string;
  learning_config_version: string;
  is_active: number;
  created_at: string;
};

export type PerformanceSnapshot = {
  id: string;
  period_label: string;
  period_start: string;
  period_end: string;
  findings_generated: number;
  accepted: number;
  modified: number;
  rejected: number;
  manual_added: number;
  acceptance_rate: number | null;
  modification_rate: number | null;
  rejection_rate: number | null;
  manual_gap: number | null;
  severity_accuracy: number | null;
  category_accuracy: number | null;
  recommendation_accuracy: number | null;
  created_at: string;
};

export type CorrectionInput = {
  originalObservation: string;
  correctedObservation: string;
  originalSeverity: string;
  correctedSeverity: string;
  originalRecommendation: string;
  correctedRecommendation: string;
  category: string;
  photoId?: string | null;
  auditType: string;
  approvalStatus: string;
};

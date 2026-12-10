/**
 * API v1 TypeScript contracts synced with backend `openapi.yaml` (Fase 1 baseline).
 */

export type OrganizationRole = "owner" | "admin" | "analyst" | "reviewer" | "viewer";
export type OrganizationStatus = "active" | "suspended" | "pending_deletion";
export type MemberStatus = "invited" | "active" | "suspended" | "removed";
export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface ApiErrorDetail {
  field?: string;
  message: string;
  type?: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    request_id: string;
    details: ApiErrorDetail[];
  };
}

export interface PaginationMeta {
  next_cursor: string | null;
  limit: number;
}

export interface DataEnvelope<T> {
  data: T;
  request_id: string;
}

export interface ListEnvelope<T> {
  data: T[];
  pagination: PaginationMeta;
  request_id: string;
}

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: OrganizationStatus;
  created_by: string;
  current_user_role: OrganizationRole | null;
  created_at: string;
  updated_at: string;
}

export interface MePayload {
  profile: Profile;
  email: string | null;
  organizations: Organization[];
}

export interface OrganizationCreateInput {
  name: string;
  slug?: string | null;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrganizationRole;
  status: MemberStatus;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvitationCreateInput {
  email: string;
  role: OrganizationRole;
}

export interface OrganizationInvitation {
  id: string;
  organization_id: string;
  email: string;
  role: OrganizationRole;
  status: InvitationStatus;
  invited_by: string;
  expires_at: string;
  created_at: string;
}

export type ProjectStatus = "active" | "archived" | "pending_deletion";
export type AuthenticationType = "none" | "form" | "manual_assisted";
export type RunMode = "capture" | "functional" | "full_audit";
export type RunDepth = "basic" | "complete" | "exhaustive";

export interface Project {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreateInput {
  name: string;
  description?: string | null;
}

export interface AuthConfig {
  login_url?: string;
  username_selector?: string;
  password_selector?: string;
  submit_selector?: string;
  success_indicator_selector?: string;
  success_url_pattern?: string;
}

export interface ApplicationLimits {
  max_pages?: number;
  max_depth?: number;
  max_actions_per_page?: number;
  max_run_duration_seconds?: number;
}

export interface Application {
  id: string;
  organization_id: string;
  project_id: string;
  name: string;
  description: string | null;
  start_url: string;
  allowed_domains: string[];
  allowed_origins: string[];
  authentication_type: AuthenticationType;
  auth_config: AuthConfig;
  has_secret: boolean;
  default_mode: RunMode;
  default_depth: RunDepth;
  default_limits: ApplicationLimits;
  authorization_confirmed_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ApplicationCreateInput {
  name: string;
  description?: string | null;
  start_url: string;
  allowed_origins?: string[];
  allowed_domains?: string[];
  authentication_type?: AuthenticationType;
  auth_config?: AuthConfig;
  default_mode?: RunMode;
  default_depth?: RunDepth;
  default_limits?: ApplicationLimits;
  authorization_confirmed: boolean;
}

export interface ApplicationSecretPutInput {
  secret_kind?: "login_credential" | "other";
  username: string;
  password: string;
}

export interface ApplicationSecretStatus {
  configured: boolean;
  secret_kind: string;
  key_version: string | null;
  created_at: string | null;
  rotated_at: string | null;
}

export interface ConnectionTestResult {
  reachable: boolean;
  status_code: number | null;
  checked_url: string;
  final_url: string | null;
  origin_validated: boolean;
  redirect_count: number;
  auth_type: string;
  has_stored_secret: boolean;
  checked_at: string;
  error_code: string | null;
  message: string;
}

export type RunStatus =
  | "queued"
  | "validating"
  | "authenticating"
  | "exploring"
  | "waiting_for_user"
  | "analyzing"
  | "generating"
  | "completed"
  | "partially_completed"
  | "failed"
  | "cancel_requested"
  | "cancelled";

export interface RunCreateInput {
  mode?: RunMode;
  depth?: RunDepth;
  limits?: {
    max_pages?: number;
    max_depth?: number;
    max_duration_seconds?: number;
    max_actions_per_page?: number;
  };
  options?: {
    capture_screenshots?: boolean;
    capture_full_page?: boolean;
    capture_dom?: boolean;
    capture_network_metadata?: boolean;
  };
}

export interface RunCreatedData {
  run_id: string;
  status: RunStatus;
}

export interface ExplorationRun {
  id: string;
  organization_id: string;
  project_id: string;
  application_id: string;
  status: RunStatus;
  mode: RunMode;
  depth: RunDepth;
  config_snapshot: Record<string, unknown>;
  progress: {
    stage?: string;
    screens_discovered?: number;
    actions_executed?: number;
    actions_blocked?: number;
    errors_count?: number;
  };
  started_at: string | null;
  finished_at: string | null;
  heartbeat_at: string | null;
  error_code: string | null;
  error_summary: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface RunEvent {
  id: string;
  run_id: string;
  event_type: string;
  severity: "debug" | "info" | "warning" | "error";
  message: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface DownloadUrlData {
  download_url: string;
  expires_in_seconds: number;
  content_type: string | null;
  size_bytes: number | null;
  checksum_sha256: string | null;
}

export interface ScreenRecord {
  id: string;
  organization_id: string;
  run_id: string;
  screen_key: string;
  title: string | null;
  url: string;
  normalized_url: string;
  page_type: string | null;
  fingerprint: string | null;
  observed_at: string;
  analysis_status: string;
  metadata: Record<string, unknown>;
  evidence_count: number;
}

export interface ScreenElementRecord {
  id: string;
  screen_id: string;
  element_key: string;
  element_type: string;
  label: string | null;
  selector_hint: string | null;
  attributes: Record<string, unknown>;
  is_sensitive: boolean;
  created_at: string;
}

export interface EvidenceAssetRecord {
  id: string;
  run_id: string;
  screen_id: string | null;
  asset_type: string;
  content_type: string | null;
  size_bytes: number | null;
  checksum_sha256: string | null;
  redaction_status: string;
  upload_status: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface NavigationNode {
  id: string;
  screen_key: string;
  title: string;
  normalized_url: string;
  page_type: string;
  fingerprint: string | null;
  observed_at: string;
  evidence_count: number;
}

export interface NavigationEdgeItem {
  id: string;
  source_screen_id: string | null;
  target_screen_id: string | null;
  action_type: string;
  action_label: string | null;
  action_risk: string | null;
  outcome: "visited" | "blocked" | "failed" | "skipped";
  observed_at: string;
  metadata: Record<string, unknown>;
}

export interface NavigationGraph {
  run_id: string;
  nodes: NavigationNode[];
  edges: NavigationEdgeItem[];
  coverage: {
    nodes_discovered: number;
    edges_executed: number;
    candidates_blocked: number;
    candidates_failed: number;
    candidates_skipped: number;
    coverage_statement: string;
  };
  limitations: string[];
  mermaid: string;
}

export type AssertionType = "observed" | "inferred" | "unknown";
export type FindingStatus = "draft" | "needs_review" | "approved" | "rejected" | "superseded";

export interface FindingRecord {
  id: string;
  organization_id: string;
  run_id: string;
  screen_id: string | null;
  category: string;
  title: string;
  description: string | null;
  assertion_type: AssertionType;
  confidence: number | null;
  status: FindingStatus;
  details: Record<string, unknown>;
  original_ai_payload: Record<string, unknown> | null;
  ai_provider: string | null;
  ai_model: string | null;
  prompt_version: string | null;
  evidence_ids: string[];
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FindingUpdateInput {
  title?: string;
  description?: string | null;
  assertion_type?: AssertionType;
}

export interface FindingReviewInput {
  decision: "approved" | "rejected" | "needs_review";
  review_note?: string | null;
}

export type APIType =
  | "rest"
  | "graphql"
  | "xhr_unknown"
  | "fetch_unknown"
  | "websocket"
  | "static_resource"
  | "other";

export interface APIInventoryItem {
  endpoint_pattern: string;
  observed_urls: string[];
  host: string;
  method: string;
  api_type: APIType;
  assertion_type: "observed" | "inferred";
  observed_statuses: number[];
  content_types: string[];
  screens: string[];
  observation_count: number;
  first_seen: string;
  last_seen: string;
  confidence: number;
  evidence_refs: string[];
  limitations: string[];
}

export interface APIInventoryReport {
  run_id: string;
  items: APIInventoryItem[];
  total_observations: number;
  limitations: string[];
}

export type ActionExecutionKind =
  | "available"
  | "navigated"
  | "observed_result"
  | "inferred"
  | "not_tested";

export interface UserActionItem {
  label: string;
  screen_id: string;
  action_type: string;
  execution_kind: ActionExecutionKind;
  note: string;
  evidence_refs: string[];
}

export interface FunctionalModule {
  module_key: string;
  name: string;
  description: string;
  grouping_signals: string[];
  screen_ids: string[];
  features: string[];
  business_entities: string[];
  actions: UserActionItem[];
  visible_rules: string[];
  evidence_refs: string[];
  assertion_type: AssertionType;
  confidence: number;
}

export interface ConsistencyWarning {
  code: string;
  message: string;
  related_ids: string[];
}

export interface FunctionalModel {
  run_id: string;
  modules: FunctionalModule[];
  consistency_warnings: ConsistencyWarning[];
  limitations: string[];
}

export type EpistemicStepStatus = "observed" | "available_not_executed" | "inferred" | "unknown";

export interface ProcessStep {
  sequence: number;
  description: string;
  screen_id: string | null;
  action_type: string;
  epistemic_status: EpistemicStepStatus;
  evidence_refs: string[];
}

export interface DecisionPoint {
  screen_id: string;
  description: string;
  branches: string[];
  epistemic_status: EpistemicStepStatus;
}

export interface ProcessModel {
  process_id: string;
  name: string;
  purpose: string;
  module_key: string;
  actor_candidates: string[];
  trigger: string;
  preconditions: string[];
  steps: ProcessStep[];
  decision_points: DecisionPoint[];
  postconditions: string[];
  exceptions: string[];
  evidence_refs: string[];
  confidence: number;
  limitations: string[];
  mermaid: string;
}

export interface UseCaseFlowStep {
  step_number: number;
  description: string;
  epistemic_status: EpistemicStepStatus;
}

export interface UseCaseRecord {
  use_case_id: string;
  goal_key: string;
  version: number;
  name: string;
  objective: string;
  module: string;
  primary_actor: string;
  actor_certainty: AssertionType;
  secondary_actors: string[];
  description: string;
  trigger: string;
  preconditions: string[];
  main_flow: UseCaseFlowStep[];
  alternative_flows: string[];
  exceptions: string[];
  postconditions: string[];
  business_rules: string[];
  special_requirements: string[];
  related_screens: string[];
  related_apis: string[];
  evidence_refs: string[];
  assumptions: string[];
  limitations: string[];
  review_status: FindingStatus;
  content_signature?: string;
}

export interface UseCasesPayload {
  run_id: string;
  items: UseCaseRecord[];
  superseded_use_case_ids: string[];
}

export interface SynthesisSummary {
  run_id: string;
  counts: {
    modules: number;
    processes: number;
    use_cases: number;
    apis: number;
    consistency_warnings: number;
    persisted_findings: number;
    superseded_use_cases: number;
  };
  superseded_use_case_ids: string[];
  api_inventory: APIInventoryReport;
  functional_model: FunctionalModel;
  processes: ProcessModel[];
  use_cases: UseCaseRecord[];
}

export type DocumentType =
  | "functional_specification"
  | "screen_catalog"
  | "use_cases_catalog"
  | "api_inventory"
  | "navigation_map"
  | "run_manifest";

export type DocumentFormat = "docx" | "pdf" | "md" | "json" | "csv" | "svg";
export type DocumentStatus = "queued" | "generating" | "completed" | "failed" | "expired";

export interface DocumentCreateInput {
  document_type: DocumentType;
  format: DocumentFormat;
}

export interface DocumentRecord {
  id: string;
  organization_id: string;
  run_id: string;
  document_type: DocumentType | string;
  format: DocumentFormat | string;
  version: number;
  status: DocumentStatus;
  checksum_sha256: string | null;
  generated_by: string;
  generated_at: string | null;
  created_at: string;
}

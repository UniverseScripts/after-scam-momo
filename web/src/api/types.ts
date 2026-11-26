// Mirrors api/app/schemas.py. Every code below has an i18n key (checked by api/tests/test_i18n.py).

export type Lang = "vi" | "en";
export type FactKind = "text" | "phone" | "money" | "datetime" | "account" | "code";
export type EvidenceKind = "call_log" | "chat" | "app_install" | "otp_sms" | "receipt";
export type Severity = "critical" | "high" | "medium";
export type ExposureCode = "remote_app" | "otp_shared" | "id_photo_shared";
export type StepCode =
  | "turn_off_network"
  | "call_bank_lock"
  | "lock_wallet"
  | "remove_app"
  | "change_passwords"
  | "watch_id";
export type EvidenceCategory =
  | "transaction_records"
  | "receiving_account"
  | "phone_numbers"
  | "social_accounts"
  | "links"
  | "chat_content";
export type PackName = "police" | "bank" | "family" | "full";
export type GrantParty = "police" | "bank" | "family" | "momo_staff" | "full_pack";
export type ClaimedParty = "lawyer" | "recovery_service" | "procuracy" | "police" | "bank" | "momo" | "unknown";
export type Verdict = "not_on_case" | "on_case_outside_app" | "matches_grant" | "unclear";
export type Reason =
  | "unknown_sender"
  | "party_not_on_case"
  | "access_withdrawn"
  | "asks_fee"
  | "asks_otp"
  | "asks_id"
  | "asks_amount_lost"
  | "asks_app"
  | "promises_recovery"
  | "outside_app"
  | "no_sensitive_ask";
export type LogAction =
  | "case_opened"
  | "viewed"
  | "preview"
  | "refused"
  | "withdrew"
  | "requested"
  | "approved"
  | "approval_refused"
  | "granted"
  | "freeze_request_sent";
export type ProblemCode = "missing_fact" | "field_not_allowed" | "number_outside_slot" | "banned_wording";
export type ErrorCode =
  | "NO_GRANT"
  | "ROLE_NOT_ALLOWED"
  | "SELF_APPROVAL"
  | "NOT_FOUND"
  | "UNKNOWN_ACTOR"
  | "VICTIM_ONLY"
  | "BAD_REQUEST"
  | "NETWORK";

export interface Evidence {
  id: string;
  kind: EvidenceKind;
  at: string;
  text: string;
  gloss_en: string;
  included: boolean;
  categories: EvidenceCategory[];
}
export interface Fact {
  key: string;
  kind: FactKind;
  value: string | number;
  evidence_ids: string[];
}
export interface Exposure {
  code: ExposureCode;
  severity: Severity;
  evidence_ids: string[];
}
export interface Step {
  code: StepCode;
  owner: "victim" | "momo";
  simulated: boolean;
  done: boolean;
  for_exposures: ExposureCode[];
}
export interface Completeness {
  category: EvidenceCategory;
  ok: boolean;
  evidence_ids: string[];
}
export interface Preset {
  id: string;
  day: number;
  sender: string;
  text: string;
  gloss_en: string;
}
export interface CaseView {
  case_id: string;
  started_at: string;
  now: string;
  intake_done: boolean;
  evidence: Evidence[];
  facts: Fact[];
  exposures: Exposure[];
  checklist: Step[];
  completeness: Completeness[];
  completeness_source: string;
  bank_deadline: string | null;
  insurer: { covered: boolean; reason: string; source: string; checked: string };
  presets: Preset[];
  simulated: boolean;
}
export interface Problem {
  code: ProblemCode;
  key: string;
}
export interface DraftCheck {
  ok: boolean;
  problems: Problem[];
}
export interface PackView {
  party: PackName;
  fields: Fact[];
  withheld: string[];
  draft: Record<Lang, string>;
  check: DraftCheck;
  simulated: boolean;
}
export interface MessageCheck {
  verdict: Verdict;
  claimed_party: ClaimedParty;
  asks: Reason[];
  reasons: Reason[];
  simulated: boolean;
}
export interface Grant {
  party: GrantParty;
  holder: string;
  granted_at: string;
  expires_at: string | null;
  active: boolean;
  withdrawn_at: string | null;
}
export interface LogEntry {
  at: string;
  actor: string;
  action: LogAction;
  target: string;
  simulated_party: boolean;
}
export interface AccessView {
  grants: Grant[];
  log: LogEntry[];
}
export interface AccessRequest {
  id: string;
  scope: string;
  reason: string;
  requester: string;
  approvals: string[];
  status: "pending" | "approved";
  needed: number;
}
export interface Actor {
  id: string;
  role: string;
  can_request: boolean;
}
export interface FreezeDraft {
  draft: Record<Lang, string>;
  check: DraftCheck;
  sent: LogEntry[];
  simulated: boolean;
}

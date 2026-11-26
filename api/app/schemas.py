"""Response and request shapes. Every code here has a matching key in web/src/i18n (a test checks it)."""

from typing import Literal

from pydantic import BaseModel

Lang = Literal["vi", "en"]
FactKind = Literal["text", "phone", "money", "datetime", "account", "code"]
EvidenceKind = Literal["call_log", "chat", "app_install", "otp_sms", "receipt"]
Severity = Literal["critical", "high", "medium"]
ExposureCode = Literal["remote_app", "otp_shared", "id_photo_shared"]
StepCode = Literal[
    "turn_off_network", "call_bank_lock", "lock_wallet", "remove_app", "change_passwords", "watch_id"
]
StepOwner = Literal["victim", "momo"]
EvidenceCategory = Literal[
    "transaction_records", "receiving_account", "phone_numbers", "social_accounts", "links", "chat_content"
]
PackName = Literal["police", "bank", "family", "full"]
GrantParty = Literal["police", "bank", "family", "momo_staff", "full_pack"]
ClaimedParty = Literal["lawyer", "recovery_service", "procuracy", "police", "bank", "momo", "unknown"]
Verdict = Literal["not_on_case", "on_case_outside_app", "matches_grant", "unclear"]
Reason = Literal[
    "unknown_sender",
    "party_not_on_case",
    "access_withdrawn",
    "asks_fee",
    "asks_otp",
    "asks_id",
    "asks_amount_lost",
    "asks_app",
    "promises_recovery",
    "outside_app",
    "no_sensitive_ask",
]
LogAction = Literal[
    "case_opened",
    "viewed",
    "preview",
    "refused",
    "withdrew",
    "requested",
    "approved",
    "approval_refused",
    "granted",
    "freeze_request_sent",
]
ProblemCode = Literal["missing_fact", "field_not_allowed", "number_outside_slot", "banned_wording"]
ErrorCode = Literal[
    "NO_GRANT",
    "ROLE_NOT_ALLOWED",
    "SELF_APPROVAL",
    "NOT_FOUND",
    "UNKNOWN_ACTOR",
    "VICTIM_ONLY",
    "BAD_REQUEST",
]
RequestStatus = Literal["pending", "approved"]


class Evidence(BaseModel):
    id: str
    kind: EvidenceKind
    at: str
    text: str
    gloss_en: str
    included: bool
    categories: list[EvidenceCategory]


class Fact(BaseModel):
    key: str
    kind: FactKind
    value: str | int
    evidence_ids: list[str]


class Exposure(BaseModel):
    code: ExposureCode
    severity: Severity
    evidence_ids: list[str]


class Step(BaseModel):
    code: StepCode
    owner: StepOwner
    simulated: bool
    done: bool
    for_exposures: list[ExposureCode]


class Completeness(BaseModel):
    category: EvidenceCategory
    ok: bool
    evidence_ids: list[str]


class Insurer(BaseModel):
    covered: bool
    reason: str
    source: str
    checked: str


class Preset(BaseModel):
    id: str
    day: int
    sender: str
    text: str
    gloss_en: str


class CaseView(BaseModel):
    case_id: str
    started_at: str
    now: str
    intake_done: bool
    evidence: list[Evidence]
    facts: list[Fact]
    exposures: list[Exposure]
    checklist: list[Step]
    completeness: list[Completeness]
    completeness_source: str
    bank_deadline: str | None
    insurer: Insurer
    presets: list[Preset]
    simulated: bool = True


class IntakeIn(BaseModel):
    evidence_ids: list[str]


class ChecklistPatch(BaseModel):
    done: bool


class Problem(BaseModel):
    code: ProblemCode
    key: str


class DraftCheck(BaseModel):
    ok: bool
    problems: list[Problem]


class PackView(BaseModel):
    party: PackName
    fields: list[Fact]
    withheld: list[str]
    draft: dict[Lang, str]
    check: DraftCheck
    simulated: bool = True


class MessageCheckIn(BaseModel):
    text: str | None = None
    preset_id: str | None = None


class MessageCheckOut(BaseModel):
    verdict: Verdict
    claimed_party: ClaimedParty
    asks: list[Reason]
    reasons: list[Reason]
    simulated: bool = True


class Grant(BaseModel):
    party: GrantParty
    holder: str
    granted_at: str
    expires_at: str | None
    active: bool
    withdrawn_at: str | None = None


class LogEntry(BaseModel):
    at: str
    actor: str
    action: LogAction
    target: str
    simulated_party: bool = False


class AccessView(BaseModel):
    grants: list[Grant]
    log: list[LogEntry]


class RequestIn(BaseModel):
    scope: Literal["full_pack"] = "full_pack"
    reason: str = ""


class RequestView(BaseModel):
    id: str
    scope: str
    reason: str
    requester: str
    approvals: list[str]
    status: RequestStatus
    needed: int = 2


class Actor(BaseModel):
    id: str
    role: str
    can_request: bool


class FreezeDraft(BaseModel):
    draft: dict[Lang, str]
    check: DraftCheck
    sent: list[LogEntry]
    simulated: bool = True

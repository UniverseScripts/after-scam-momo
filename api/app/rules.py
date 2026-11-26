"""Scripted "AI" output and the rules for the prototype.

Nothing here calls a model. Extraction is a lookup over the synthetic case, filtered by the evidence the
victim includes, so the output changes honestly when evidence is left out. A real model would fill the same
shapes later. Functions are pure so the tests can drive them directly.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timedelta, timezone
from typing import Any

VN_TZ = timezone(timedelta(hours=7))

# ---------------------------------------------------------------- text helpers


def normalise(text: str) -> str:
    """NFC + casefold, so composed and decomposed Vietnamese compare equal."""
    return unicodedata.normalize("NFC", text).casefold()


def strip_marks(text: str) -> str:
    """Remove diacritics (đ→d) so unaccented paste matches the same rules."""
    decomposed = unicodedata.normalize("NFD", normalise(text))
    bare = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return bare.replace("đ", "d")


def _any(patterns: list[str], text: str) -> bool:
    return any(re.search(p, text) for p in patterns)


# ---------------------------------------------------------------- wording rules (claim checker)

# Promise and label wording that must never appear in anything we generate. Matched on the
# diacritic-stripped text. Warnings that *describe* a recovery offer use other words.
BANNED_PATTERNS = [
    r"\bke lua dao\b",
    r"\bchac chan lay lai\b",
    r"\bcam ket lay lai\b",
    r"\bdam bao lay lai\b",
    r"\bse lay lai duoc\b",
    r"\bscammers?\b",
    r"\bfraudsters?\b",
    r"\bguaranteed refunds?\b",
    r"\bguarantee (a|your) refund\b",
    r"\bwe will recover\b",
]


def find_banned(text: str) -> str | None:
    bare = strip_marks(text)
    for pattern in BANNED_PATTERNS:
        match = re.search(pattern, bare)
        if match:
            return match.group(0)
    return None


# ---------------------------------------------------------------- formatting


def format_fact(kind: str, value: Any, lang: str) -> str:
    if kind == "money":
        amount = int(value)
        if lang == "vi":
            return f"{amount:,}".replace(",", ".") + " đ"
        return f"VND {amount:,}"
    if kind == "datetime":
        moment = datetime.fromisoformat(str(value)).astimezone(VN_TZ)
        if lang == "vi":
            return moment.strftime("%H:%M ngày %d/%m/%Y")
        return moment.strftime("%d %b %Y, %H:%M")
    if kind == "code" and value == "police_impersonation":
        return "giả danh công an" if lang == "vi" else "someone posing as the police"
    return str(value)


# ---------------------------------------------------------------- intake: facts, exposures, checklist

PROFILE_KEYS = ["victim_name", "victim_phone", "victim_id", "own_account"]


def derive_facts(fixture: dict, evidence_at: dict[str, str], included: set[str]) -> list[dict]:
    """Facts whose evidence is included, plus the victim's own profile facts and a computed total."""
    facts: list[dict] = []
    for key in PROFILE_KEYS:
        facts.append({"key": key, "kind": "text", "value": fixture["victim"][key], "evidence_ids": []})
    for fact in fixture["facts"]:
        if not set(fact["evidence_ids"]) & included:
            continue
        value = fact["value"]
        if fact["kind"] == "datetime":
            value = evidence_at[value]
        facts.append(
            {**fact, "value": value, "evidence_ids": [e for e in fact["evidence_ids"] if e in included]}
        )
    amounts = [f for f in facts if f["key"] in ("transfer_1_amount", "transfer_2_amount")]
    if amounts:
        facts.append(
            {
                "key": "total_amount",
                "kind": "money",
                "value": sum(int(f["value"]) for f in amounts),
                "evidence_ids": sorted({e for f in amounts for e in f["evidence_ids"]}),
            }
        )
    return facts


def derive_exposures(fixture: dict, included: set[str]) -> list[dict]:
    out = []
    for exposure in fixture["exposures"]:
        hits = [e for e in exposure["evidence_ids"] if e in included]
        if hits:
            out.append({**exposure, "evidence_ids": hits})
    return out


# Lockdown steps, in the order to do them. Follows the police advice to contact the bank at once to
# lock the account and switch the phone off (Bộ Công an, 5 Jul 2025).
STEP_ORDER = [
    "turn_off_network",
    "call_bank_lock",
    "lock_wallet",
    "remove_app",
    "change_passwords",
    "watch_id",
]
STEPS_FOR_EXPOSURE = {
    "remote_app": ["turn_off_network", "call_bank_lock", "lock_wallet", "remove_app", "change_passwords"],
    "otp_shared": ["call_bank_lock", "lock_wallet", "change_passwords"],
    "id_photo_shared": ["watch_id"],
}
STEP_OWNER = {"lock_wallet": "momo"}
SIMULATED_STEPS = {"lock_wallet"}


def derive_checklist(exposures: list[dict], done: dict[str, bool]) -> list[dict]:
    needed: dict[str, list[str]] = {}
    for exposure in exposures:
        for step in STEPS_FOR_EXPOSURE[exposure["code"]]:
            needed.setdefault(step, []).append(exposure["code"])
    return [
        {
            "code": step,
            "owner": STEP_OWNER.get(step, "victim"),
            "simulated": step in SIMULATED_STEPS,
            "done": bool(done.get(step)),
            "for_exposures": needed[step],
        }
        for step in STEP_ORDER
        if step in needed
    ]


def derive_completeness(fixture: dict, included: set[str]) -> list[dict]:
    categories = fixture["police_evidence_list"]["categories"]
    return [
        {"category": cat, "ok": bool(set(ids) & included), "evidence_ids": [e for e in ids if e in included]}
        for cat, ids in categories.items()
    ]


# ---------------------------------------------------------------- packs (Unfound's sealed parts)

PACK_FIELDS: dict[str, list[str]] = {
    "police": [
        "victim_name",
        "victim_phone",
        "victim_id",
        "scam_type",
        "caller_number",
        "call_time",
        "social_account",
        "link",
        "chat_excerpt",
        "app_name",
        "transfer_1_amount",
        "transfer_1_time",
        "transfer_2_amount",
        "transfer_2_time",
        "total_amount",
        "receiving_account",
        "receiving_name",
    ],
    "bank": [
        "victim_name",
        "own_account",
        "transfer_1_amount",
        "transfer_1_time",
        "transfer_2_amount",
        "transfer_2_time",
        "total_amount",
        "receiving_account",
        "receiving_name",
    ],
    "family": ["scam_type", "total_amount"],
}
ALL_FIELD_KEYS = PROFILE_KEYS + [
    "scam_type",
    "caller_number",
    "call_time",
    "social_account",
    "link",
    "chat_excerpt",
    "app_name",
    "transfer_1_amount",
    "transfer_1_time",
    "transfer_2_amount",
    "transfer_2_time",
    "total_amount",
    "receiving_account",
    "receiving_name",
]
PACK_FIELDS["full"] = ALL_FIELD_KEYS

# Draft templates. Every number, date and account comes from a {slot}; the literal text has no digits.
TEMPLATES: dict[str, dict[str, str]] = {
    "police": {
        "vi": (
            "Tôi là {victim_name}. Lúc {call_time}, một người tự xưng là cán bộ công an gọi cho tôi "
            "từ số {caller_number} và nhắn tin qua {social_account}, yêu cầu tôi cài ứng dụng {app_name} "
            "từ {link}. Tôi đã chuyển {transfer_1_amount} lúc {transfer_1_time} và {transfer_2_amount} "
            "lúc {transfer_2_time} đến tài khoản {receiving_account}, tên chủ tài khoản {receiving_name}. "
            "Tổng số tiền: {total_amount}. Tôi đề nghị cơ quan công an tiếp nhận tố giác và xem xét các "
            "chứng cứ kèm theo."
        ),
        "en": (
            "I am {victim_name}. At {call_time}, a person claiming to be a police officer called me "
            "from {caller_number} and messaged me via {social_account}, asking me to install {app_name} "
            "from {link}. I transferred {transfer_1_amount} at {transfer_1_time} and {transfer_2_amount} at "
            "{transfer_2_time} to account {receiving_account}, account holder {receiving_name}. Total: "
            "{total_amount}. I ask the police to accept this report and review the attached evidence."
        ),
    },
    "bank": {
        "vi": (
            "Kính gửi Ngân hàng Demo. Tôi là {victim_name}, chủ tài khoản {own_account}. Tôi đề nghị tra "
            "soát hai giao dịch: {transfer_1_amount} lúc {transfer_1_time} và {transfer_2_amount} lúc "
            "{transfer_2_time}, đến tài khoản {receiving_account}, tên chủ tài khoản {receiving_name}. "
            "Các giao dịch được thực hiện theo hướng dẫn của một người tự xưng là cán bộ công an. Tôi sẽ "
            "bổ sung giấy tiếp nhận tố giác của cơ quan công an."
        ),
        "en": (
            "To Ngân hàng Demo. I am {victim_name}, holder of account {own_account}. I request a dispute "
            "review of two transactions: {transfer_1_amount} at {transfer_1_time} and {transfer_2_amount} "
            "at {transfer_2_time}, to account {receiving_account}, account holder {receiving_name}. They "
            "were made on the instructions of a person claiming to be a police officer. I will add the "
            "police's acknowledgement of my report."
        ),
    },
    "family": {
        "vi": (
            "Mình vừa bị một người {scam_type} lừa chuyển {total_amount}. Mình đã khóa tài khoản và đang "
            "làm hồ sơ báo công an. Nếu có ai liên hệ hứa giúp lấy lại tiền rồi đòi phí, đừng chuyển "
            "tiền, báo ngay cho mình nhé."
        ),
        "en": (
            "I was tricked into transferring {total_amount} by {scam_type}. I've locked my accounts and I'm "
            "filing a police report. If anyone contacts you offering to get the money back for a fee, don't "
            "pay; tell me straight away."
        ),
    },
    "full": {
        "vi": "Hồ sơ đầy đủ cho nhân viên đã được duyệt. Tổng số tiền: {total_amount}.",
        "en": "Full case file for approved staff. Total: {total_amount}.",
    },
    "freeze": {
        "vi": (
            "Đề nghị ngân hàng nhận xem xét tạm giữ khoản tiền liên quan đến tài khoản {receiving_account}: "
            "{transfer_1_amount} lúc {transfer_1_time} và {transfer_2_amount} lúc {transfer_2_time}. "
            "Khách hàng đã cung cấp chứng cứ và đang tố giác với cơ quan công an."
        ),
        "en": (
            "We ask the receiving bank to consider holding the funds linked to account {receiving_account}: "
            "{transfer_1_amount} at {transfer_1_time} and {transfer_2_amount} at {transfer_2_time}. The "
            "customer has provided evidence and is reporting to the police."
        ),
    },
}
FREEZE_FIELDS = [
    "receiving_account",
    "transfer_1_amount",
    "transfer_1_time",
    "transfer_2_amount",
    "transfer_2_time",
]

SLOT = re.compile(r"\{([a-z0-9_]+)\}")


def render_checked(template: dict[str, str], facts: dict[str, dict], allowed: list[str]) -> tuple[dict, dict]:
    """Fill a template from facts and run the claim checker (the Ignis pattern).

    Problems: a slot the party may not see, a fact we don't have, a digit written outside a slot,
    or banned wording. Any problem means the draft is not ready.
    """
    problems: list[dict] = []
    drafts: dict[str, str] = {}

    def add(code: str, key: str) -> None:
        if {"code": code, "key": key} not in problems:
            problems.append({"code": code, "key": key})

    for lang, text in template.items():
        if re.search(r"\d", SLOT.sub(" ", text)):
            add("number_outside_slot", lang)

        def fill(match: re.Match, lang: str = lang) -> str:
            key = match.group(1)
            if key not in allowed:
                add("field_not_allowed", key)
                return "[?]"
            fact = facts.get(key)
            if fact is None:
                add("missing_fact", key)
                return "[…]"
            return format_fact(fact["kind"], fact["value"], lang)

        rendered = SLOT.sub(fill, text)
        banned = find_banned(rendered)
        if banned:
            add("banned_wording", banned)
        drafts[lang] = rendered
    return drafts, {"ok": not problems, "problems": problems}


def build_pack(party: str, facts: list[dict]) -> dict:
    allowed = PACK_FIELDS[party]
    by_key = {f["key"]: f for f in facts}
    fields = [by_key[k] for k in allowed if k in by_key]
    withheld = [k for k in ALL_FIELD_KEYS if k not in allowed]
    draft, check = render_checked(TEMPLATES[party], by_key, allowed)
    return {"party": party, "fields": fields, "withheld": withheld, "draft": draft, "check": check}


# ---------------------------------------------------------------- Protect: message check

PARTY_PATTERNS: list[tuple[str, list[str]]] = [
    ("lawyer", [r"\bluat su\b", r"\bvan phong luat\b", r"\blawyer\b", r"\blaw office\b"]),
    (
        "recovery_service",
        [r"\bho tro lay lai\b", r"\bthu hoi tien\b", r"\bdich vu lay lai\b", r"\brecovery service\b"],
    ),
    ("procuracy", [r"\bvien kiem sat\b", r"\bprocuracy\b"]),
    ("police", [r"\bcong an\b", r"\bcanh sat\b", r"\bpolice\b"]),
    ("bank", [r"\bngan hang\b", r"\bbank\b"]),
    ("momo", [r"\bmomo\b"]),
]
ASK_PATTERNS: dict[str, list[str]] = {
    "asks_fee": [
        r"\bphi\b",
        r"\ble phi\b",
        r"\bchuyen khoan\b",
        r"\bchuyen tien\b",
        r"\bfee\b",
        r"\bdeposit\b",
    ],
    "asks_otp": [r"\botp\b", r"\bma xac thuc\b", r"\bma xac nhan\b", r"\bverification code\b"],
    "asks_id": [r"\bcccd\b", r"\bcan cuoc\b", r"\bcmnd\b", r"\bid card\b", r"\bpassport\b"],
    "asks_amount_lost": [r"\bso tien (chi )?da mat\b", r"\bso tien bi lua\b", r"\bamount (you )?lost\b"],
    "asks_app": [
        r"\bcai (dat )?ung dung\b",
        r"\btai ung dung\b",
        r"\bduong link\b",
        r"\blink\b",
        r"\bapk\b",
        r"\binstall\b",
        r"\bteamviewer\b",
        r"\banydesk\b",
    ],
}
PROMISE_PATTERNS = [
    r"\b100\s?%",
    r"\blay lai\b",
    r"\bthu hoi\b",
    r"\brecover\b",
    r"\bget (the|your) money back\b",
]

# Which access grant each claimed party maps to. Lawyers, procuracy and recovery services never have one
# in this pipeline: real parties reach the case only through the app.
PARTY_GRANT = {"police": "police", "bank": "bank", "momo": "momo_staff"}


def check_message(text: str, active_parties: set[str], withdrawn_parties: set[str]) -> dict:
    bare = strip_marks(text)
    claimed = next((party for party, pats in PARTY_PATTERNS if _any(pats, bare)), "unknown")
    asks = [code for code, pats in ASK_PATTERNS.items() if _any(pats, bare)]
    promises = _any(PROMISE_PATTERNS, bare) and claimed in ("lawyer", "recovery_service", "unknown")

    reasons: list[str] = []
    grant = PARTY_GRANT.get(claimed)
    if claimed == "unknown":
        if not asks and not promises:
            return {
                "verdict": "unclear",
                "claimed_party": claimed,
                "asks": [],
                "reasons": [],
                "simulated": True,
            }
        verdict = "not_on_case"
        reasons.append("unknown_sender")
    elif grant is None or grant not in active_parties:
        verdict = "not_on_case"
        reasons.append("access_withdrawn" if grant in withdrawn_parties else "party_not_on_case")
    elif asks:
        verdict = "on_case_outside_app"
        reasons.append("outside_app")
    else:
        verdict = "matches_grant"
        reasons.append("no_sensitive_ask")
    if promises:
        reasons.append("promises_recovery")
    reasons.extend(asks)
    return {"verdict": verdict, "claimed_party": claimed, "asks": asks, "reasons": reasons, "simulated": True}


# ---------------------------------------------------------------- access rules (Unfound, gaps fixed)

QUORUM = 2
REQUEST_ROLES = {"momo_fraud", "momo_support", "momo_claims"}


def approve(request: dict, approver: str, approver_role: str) -> str:
    """Apply one approval. Returns an outcome code; mutates the request on success.

    Fixes from Unfound's own claims check: the requester's vote never counts, only listed roles approve,
    and a repeat approval by the same person counts once.
    """
    if approver_role not in REQUEST_ROLES:
        return "ROLE_NOT_ALLOWED"
    if approver == request["requester"]:
        return "SELF_APPROVAL"
    if approver not in request["approvals"]:
        request["approvals"].append(approver)
    if len(request["approvals"]) >= QUORUM:
        request["status"] = "approved"
    return "OK"


def grant_active(grant: dict, now: datetime) -> bool:
    if not grant["active"]:
        return False
    expires = grant.get("expires_at")
    return expires is None or datetime.fromisoformat(expires) > now

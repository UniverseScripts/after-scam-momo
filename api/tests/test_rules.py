import json
import re
import unicodedata
from datetime import datetime, timedelta

import pytest

from app import rules
from app.store import Store

FIXED = datetime(2026, 11, 26, 10, 0, tzinfo=rules.VN_TZ)


@pytest.fixture()
def store() -> Store:
    s = Store(clock=lambda: FIXED)
    s.run_intake([e["id"] for e in s.fixture["evidence"]])
    return s


def preset(store: Store, preset_id: str) -> str:
    return next(m["text"] for m in store.fixture["messages"] if m["id"] == preset_id)


# ---------------------------------------------------------------- message check


def test_lawyer_offer_is_not_on_case(store: Store) -> None:
    out = rules.check_message(preset(store, "lawyer_day5"), {"momo_staff"}, set())
    assert out["verdict"] == "not_on_case"
    assert out["claimed_party"] == "lawyer"
    for reason in ("party_not_on_case", "promises_recovery", "asks_fee", "asks_id", "asks_amount_lost"):
        assert reason in out["reasons"]


def test_unaccented_and_decomposed_input_give_the_same_verdict(store: Store) -> None:
    text = preset(store, "lawyer_day5")
    base = rules.check_message(text, set(), set())
    unaccented = rules.check_message(rules.strip_marks(text), set(), set())
    decomposed = rules.check_message(unicodedata.normalize("NFD", text), set(), set())
    assert base == unaccented == decomposed


def test_police_message_outside_app_depends_on_the_grant(store: Store) -> None:
    text = preset(store, "police_outside_app")
    shared = rules.check_message(text, {"police"}, set())
    assert shared["verdict"] == "on_case_outside_app"
    assert {"outside_app", "asks_otp", "asks_app"} <= set(shared["reasons"])
    not_shared = rules.check_message(text, set(), set())
    assert not_shared["verdict"] == "not_on_case"
    withdrawn = rules.check_message(text, set(), {"police"})
    assert "access_withdrawn" in withdrawn["reasons"]


def test_bank_status_matches_grant(store: Store) -> None:
    out = rules.check_message(preset(store, "bank_status"), {"bank"}, set())
    assert out["verdict"] == "matches_grant"
    assert out["asks"] == []


def test_harmless_text_is_unclear_not_green() -> None:
    out = rules.check_message("Chào chị, chiều nay em ghé lấy đồ nhé.", {"bank"}, set())
    assert out["verdict"] == "unclear"


# ---------------------------------------------------------------- claim checker


def test_claim_checker_catches_each_problem() -> None:
    facts = {"total_amount": {"key": "total_amount", "kind": "money", "value": 100}}
    _, check = rules.render_checked({"vi": "Mất 5 triệu: {total_amount}"}, facts, ["total_amount"])
    assert {"code": "number_outside_slot", "key": "vi"} in check["problems"]
    _, check = rules.render_checked({"en": "Total {total_amount} {link}"}, facts, ["total_amount", "link"])
    assert {"code": "missing_fact", "key": "link"} in check["problems"]
    _, check = rules.render_checked({"en": "Total {total_amount}"}, facts, [])
    assert {"code": "field_not_allowed", "key": "total_amount"} in check["problems"]
    _, check = rules.render_checked({"vi": "Đây là kẻ lừa đảo."}, facts, [])
    assert check["problems"][0]["code"] == "banned_wording"
    _, check = rules.render_checked({"en": "A guaranteed refund awaits."}, facts, [])
    assert check["problems"][0]["code"] == "banned_wording"


@pytest.mark.parametrize("party", ["police", "bank", "family", "full"])
def test_every_pack_draft_passes_with_all_evidence(store: Store, party: str) -> None:
    pack = rules.build_pack(party, store.facts())
    assert pack["check"]["ok"], pack["check"]["problems"]


def test_police_draft_uses_the_call_time_for_the_call(store: Store) -> None:
    facts = {f["key"]: f for f in store.facts()}
    draft = rules.build_pack("police", store.facts())["draft"]["vi"]
    call = rules.format_fact("datetime", facts["call_time"]["value"], "vi")
    first_sentence_after_name = draft.split(". ", 1)[1]
    assert first_sentence_after_name.startswith(f"Lúc {call},")


def test_freeze_draft_passes(store: Store) -> None:
    assert store.freeze_draft()["check"]["ok"]


def test_missing_receipt_blocks_the_bank_draft() -> None:
    s = Store(clock=lambda: FIXED)
    s.run_intake(["E1", "E2", "E3", "E4", "E6"])
    pack = rules.build_pack("bank", s.facts())
    assert not pack["check"]["ok"]
    assert {"code": "missing_fact", "key": "transfer_1_amount"} in pack["check"]["problems"]


# ---------------------------------------------------------------- sealed parts


def test_bank_pack_has_no_chat_or_id(store: Store) -> None:
    keys = {f["key"] for f in rules.build_pack("bank", store.facts())["fields"]}
    assert "chat_excerpt" not in keys and "victim_id" not in keys and "victim_phone" not in keys


def test_family_pack_has_no_accounts_phones_or_id(store: Store) -> None:
    pack = rules.build_pack("family", store.facts())
    keys = {f["key"] for f in pack["fields"]}
    assert keys == {"scam_type", "total_amount"}
    text = " ".join(pack["draft"].values())
    assert "4821" not in text and "1907" not in text and "0912" not in text


def test_no_otp_digits_anywhere(store: Store) -> None:
    dump = json.dumps([rules.build_pack(p, store.facts()) for p in rules.PACK_FIELDS] + [store.case_view()])
    assert not re.search(r"\b\d{6}\b", dump)


# ---------------------------------------------------------------- quorum and grants


def test_quorum_rules() -> None:
    request = {"requester": "fraud.an", "approvals": [], "status": "pending"}
    assert rules.approve(request, "fraud.an", "momo_fraud") == "SELF_APPROVAL"
    assert rules.approve(request, "intern.dung", "intern") == "ROLE_NOT_ALLOWED"
    assert rules.approve(request, "support.binh", "momo_support") == "OK"
    assert rules.approve(request, "support.binh", "momo_support") == "OK"
    assert request["approvals"] == ["support.binh"] and request["status"] == "pending"
    assert rules.approve(request, "claims.chi", "momo_claims") == "OK"
    assert request["status"] == "approved"


def test_grant_expiry() -> None:
    grant = {"active": True, "expires_at": (FIXED + timedelta(days=1)).isoformat()}
    assert rules.grant_active(grant, FIXED)
    assert not rules.grant_active(grant, FIXED + timedelta(days=2))
    assert not rules.grant_active({**grant, "active": False}, FIXED)


def test_checklist_follows_exposures(store: Store) -> None:
    codes = [s["code"] for s in store.case_view()["checklist"]]
    assert codes[:2] == ["turn_off_network", "call_bank_lock"]
    assert "watch_id" in codes
    lock = next(s for s in store.case_view()["checklist"] if s["code"] == "lock_wallet")
    assert lock["simulated"] and lock["owner"] == "momo"

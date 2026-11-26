from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import main, rules
from app.store import Store

ALL = ["E1", "E2", "E3", "E4", "E5", "E6"]


@pytest.fixture()
def client() -> TestClient:
    main.store.reset()
    return TestClient(main.app)


def as_(user: str) -> dict:
    return {"X-Demo-User": user}


def test_case_starts_before_intake(client: TestClient) -> None:
    case = client.get("/api/case").json()
    assert case["intake_done"] is False
    assert case["exposures"] == [] and case["checklist"] == []
    assert case["simulated"] is True


def test_intake_then_contain(client: TestClient) -> None:
    case = client.post("/api/intake", json={"evidence_ids": ALL}).json()
    assert {e["code"] for e in case["exposures"]} == {"remote_app", "otp_shared", "id_photo_shared"}
    assert all(c["ok"] for c in case["completeness"])
    assert case["bank_deadline"]
    steps = client.patch("/api/checklist/call_bank_lock", json={"done": True}).json()
    assert next(s for s in steps if s["code"] == "call_bank_lock")["done"] is True


def test_intake_rejects_unknown_evidence(client: TestClient) -> None:
    response = client.post("/api/intake", json={"evidence_ids": ["E9"]})
    assert response.status_code == 400 and response.json() == {"code": "BAD_REQUEST"}


def test_party_access_follows_share_and_withdraw(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    denied = client.get("/api/packs/police", headers=as_("police"))
    assert denied.status_code == 403 and denied.json() == {"code": "NO_GRANT"}
    log = client.get("/api/access").json()["log"]
    assert log[0]["action"] == "refused" and log[0]["target"] == "police"

    client.post("/api/packs/police/share", headers=as_("victim"))
    assert client.get("/api/packs/police", headers=as_("police")).status_code == 200

    client.post("/api/access/police/withdraw", headers=as_("victim"))
    again = client.get("/api/packs/police", headers=as_("police"))
    assert again.status_code == 403
    actions = [e["action"] for e in client.get("/api/access").json()["log"]]
    assert "withdrew" in actions and actions[0] == "refused"


def test_only_the_victim_shares_or_withdraws(client: TestClient) -> None:
    assert client.post("/api/packs/police/share", headers=as_("fraud.an")).status_code == 403
    assert client.post("/api/access/police/withdraw", headers=as_("police")).status_code == 403


def test_victim_preview_is_not_logged(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    before = len(client.get("/api/access").json()["log"])
    assert client.get("/api/packs/bank", headers=as_("victim")).status_code == 200
    assert len(client.get("/api/access").json()["log"]) == before


def test_staff_quorum_flow(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    assert client.post("/api/requests", json={"reason": "x"}, headers=as_("intern.dung")).status_code == 403
    request = client.post("/api/requests", json={"reason": "check evidence"}, headers=as_("fraud.an")).json()
    rid = request["id"]
    assert client.get("/api/packs/full", headers=as_("fraud.an")).status_code == 403

    self_vote = client.post(f"/api/requests/{rid}/approve", headers=as_("fraud.an"))
    assert self_vote.status_code == 409 and self_vote.json() == {"code": "SELF_APPROVAL"}
    assert client.post(f"/api/requests/{rid}/approve", headers=as_("intern.dung")).status_code == 403

    one = client.post(f"/api/requests/{rid}/approve", headers=as_("support.binh")).json()
    repeat = client.post(f"/api/requests/{rid}/approve", headers=as_("support.binh")).json()
    assert one["status"] == repeat["status"] == "pending" and repeat["approvals"] == ["support.binh"]
    done = client.post(f"/api/requests/{rid}/approve", headers=as_("claims.chi")).json()
    assert done["status"] == "approved"

    assert client.get("/api/packs/full", headers=as_("fraud.an")).status_code == 200
    assert client.get("/api/packs/full", headers=as_("support.binh")).status_code == 403


def test_freeze_request_needs_a_staff_person(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    assert client.post("/api/actions/freeze-request/send", headers=as_("victim")).status_code == 403
    sent = client.post("/api/actions/freeze-request/send", headers=as_("fraud.an")).json()
    assert len(sent["sent"]) == 1


def test_unknown_actor(client: TestClient) -> None:
    response = client.get("/api/packs/police", headers=as_("mallory"))
    assert response.status_code == 400 and response.json() == {"code": "UNKNOWN_ACTOR"}


def test_message_presets_reach_every_verdict(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    client.post("/api/packs/police/share", headers=as_("victim"))
    client.post("/api/packs/bank/share", headers=as_("victim"))
    verdicts = {
        pid: client.post("/api/messages/check", json={"preset_id": pid}).json()["verdict"]
        for pid in ("lawyer_day5", "police_outside_app", "bank_status")
    }
    assert verdicts == {
        "lawyer_day5": "not_on_case",
        "police_outside_app": "on_case_outside_app",
        "bank_status": "matches_grant",
    }
    unclear = client.post("/api/messages/check", json={"text": "Hẹn gặp chiều nay nhé"}).json()
    assert unclear["verdict"] == "unclear"


def test_reset_restores_everything(client: TestClient) -> None:
    client.post("/api/intake", json={"evidence_ids": ALL})
    client.patch("/api/checklist/remove_app", json={"done": True})
    client.post("/api/packs/family/share", headers=as_("victim"))
    client.post("/api/access/family/withdraw", headers=as_("victim"))
    rid = client.post("/api/requests", json={"reason": "r"}, headers=as_("fraud.an")).json()["id"]
    client.post(f"/api/requests/{rid}/approve", headers=as_("support.binh"))

    assert client.post("/api/reset").status_code == 204
    case = client.get("/api/case").json()
    access = client.get("/api/access").json()
    assert case["intake_done"] is False and case["checklist"] == []
    assert [g["party"] for g in access["grants"]] == ["momo_staff"]
    assert [e["action"] for e in access["log"]] == ["viewed", "case_opened"]
    assert client.get("/api/requests").json() == []


def test_shared_grant_expires() -> None:
    now = [datetime(2026, 11, 26, 10, 0, tzinfo=rules.VN_TZ)]
    store = Store(clock=lambda: now[0])
    store.run_intake(ALL)
    store.share("bank", "victim")
    assert store.pack("bank", "bank")["party"] == "bank"
    now[0] = now[0] + timedelta(days=8)
    with pytest.raises(Exception) as err:
        store.pack("bank", "bank")
    assert getattr(err.value, "code", None) == "NO_GRANT"

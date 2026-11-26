"""In-memory demo state: one process, one shared synthetic case. POST /api/reset restores the fixture.

Run uvicorn with a single worker. `--reload` wipes the state on every code change, which is fine for a demo.
"""

from __future__ import annotations

import asyncio
import copy
import json
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path

from . import rules

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "case_demo.json"

# Demo identities. The staff page picks one with an "acting as" control; a real build would use login.
ACTORS: dict[str, str] = {
    "victim": "victim",
    "police": "police",
    "bank": "bank",
    "family": "family",
    "fraud.an": "momo_fraud",
    "support.binh": "momo_support",
    "claims.chi": "momo_claims",
    "intern.dung": "intern",
}
SHAREABLE = ("police", "bank", "family")
SHARE_DAYS = {"police": 30, "bank": 7, "family": None}
FULL_PACK_HOURS = 24


class ApiError(Exception):
    def __init__(self, status: int, code: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code


def iso(moment: datetime) -> str:
    return moment.astimezone(rules.VN_TZ).isoformat(timespec="seconds")


class Store:
    def __init__(self, clock: Callable[[], datetime] | None = None) -> None:
        self.clock = clock or (lambda: datetime.now(rules.VN_TZ))
        self.lock = asyncio.Lock()
        self._fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
        self.reset()

    # ------------------------------------------------------------ lifecycle

    def now(self) -> datetime:
        return self.clock()

    def reset(self) -> None:
        self.fixture = copy.deepcopy(self._fixture)
        now = self.now()
        self.started_at = now - timedelta(minutes=self.fixture["case_started_minutes_ago"])
        self.evidence_at = {
            e["id"]: iso(self.started_at - timedelta(minutes=e["minutes_before_start"]))
            for e in self.fixture["evidence"]
        }
        self.included: set[str] = {e["id"] for e in self.fixture["evidence"]}
        self.intake_done = False
        self.checklist_done: dict[str, bool] = {}
        self.requests: dict[str, dict] = {}
        self.request_seq = 0
        self.grants: list[dict] = [
            {
                "party": "momo_staff",
                "holder": "momo_staff",
                "granted_at": iso(self.started_at),
                "expires_at": iso(self.started_at + timedelta(days=30)),
                "active": True,
                "withdrawn_at": None,
            }
        ]
        self.log: list[dict] = []
        self._log("victim", "case_opened", "case", at=self.started_at)
        self._log("support.binh", "viewed", "case_summary", at=self.started_at + timedelta(minutes=4))

    # ------------------------------------------------------------ helpers

    def role(self, actor: str) -> str:
        if actor not in ACTORS:
            raise ApiError(400, "UNKNOWN_ACTOR")
        return ACTORS[actor]

    def _log(
        self, actor: str, action: str, target: str, at: datetime | None = None, simulated_party: bool = False
    ) -> None:
        self.log.append(
            {
                "at": iso(at or self.now()),
                "actor": actor,
                "action": action,
                "target": target,
                "simulated_party": simulated_party,
            }
        )

    def facts(self) -> list[dict]:
        included = self.included if self.intake_done else set()
        return rules.derive_facts(self.fixture, self.evidence_at, included)

    def _grant(self, party: str, holder: str | None = None) -> dict | None:
        for grant in reversed(self.grants):
            if grant["party"] == party and (holder is None or grant["holder"] == holder):
                return grant
        return None

    def active_parties(self) -> set[str]:
        now = self.now()
        return {g["party"] for g in self.grants if rules.grant_active(g, now)}

    def withdrawn_parties(self) -> set[str]:
        return {g["party"] for g in self.grants if g["withdrawn_at"]}

    # ------------------------------------------------------------ case and intake

    def case_view(self) -> dict:
        included = self.included if self.intake_done else set()
        exposures = rules.derive_exposures(self.fixture, included)
        categories = self.fixture["police_evidence_list"]["categories"]
        evidence = [
            {
                "id": e["id"],
                "kind": e["kind"],
                "at": self.evidence_at[e["id"]],
                "text": e["text"],
                "gloss_en": e["gloss_en"],
                "included": e["id"] in self.included,
                "categories": [cat for cat, ids in categories.items() if e["id"] in ids],
            }
            for e in self.fixture["evidence"]
        ]
        facts = self.facts()
        first_transfer = next((f for f in facts if f["key"] == "transfer_1_time"), None)
        deadline = None
        if first_transfer:
            deadline = iso(datetime.fromisoformat(first_transfer["value"]) + timedelta(days=3))
        return {
            "case_id": self.fixture["case_id"],
            "started_at": iso(self.started_at),
            "now": iso(self.now()),
            "intake_done": self.intake_done,
            "evidence": evidence,
            "facts": facts,
            "exposures": exposures,
            "checklist": rules.derive_checklist(exposures, self.checklist_done),
            "completeness": rules.derive_completeness(self.fixture, included),
            "completeness_source": self.fixture["police_evidence_list"]["source"],
            "bank_deadline": deadline,
            "insurer": self.fixture["insurer"],
            "presets": self.fixture["messages"],
            "simulated": True,
        }

    def run_intake(self, evidence_ids: list[str]) -> dict:
        known = {e["id"] for e in self.fixture["evidence"]}
        unknown = set(evidence_ids) - known
        if unknown or not evidence_ids:
            raise ApiError(400, "BAD_REQUEST")
        self.included = set(evidence_ids)
        self.intake_done = True
        return self.case_view()

    def set_step(self, code: str, done: bool) -> list[dict]:
        if code not in rules.STEP_ORDER:
            raise ApiError(404, "NOT_FOUND")
        self.checklist_done[code] = done
        return self.case_view()["checklist"]

    # ------------------------------------------------------------ packs and sharing

    def pack(self, party: str, actor: str) -> dict:
        role = self.role(actor)
        if party not in rules.PACK_FIELDS:
            raise ApiError(404, "NOT_FOUND")
        if party == "full":
            grant = self._grant("full_pack", holder=actor)
            if grant is None or not rules.grant_active(grant, self.now()):
                self._log(actor, "refused", "full")
                raise ApiError(403, "NO_GRANT")
            self._log(actor, "viewed", "full")
            return rules.build_pack("full", self.facts())
        if role == "victim":
            # The victim previews what each party would see. Their own data; not logged as an access.
            return rules.build_pack(party, self.facts())
        if role != party:
            self._log(actor, "refused", party)
            raise ApiError(403, "NO_GRANT")
        grant = self._grant(party)
        if grant is None or not rules.grant_active(grant, self.now()):
            self._log(actor, "refused", party, simulated_party=True)
            raise ApiError(403, "NO_GRANT")
        self._log(actor, "viewed", party, simulated_party=True)
        return rules.build_pack(party, self.facts())

    def share(self, party: str, actor: str) -> dict:
        if self.role(actor) != "victim":
            raise ApiError(403, "VICTIM_ONLY")
        if party not in SHAREABLE:
            raise ApiError(404, "NOT_FOUND")
        now = self.now()
        days = SHARE_DAYS[party]
        self.grants.append(
            {
                "party": party,
                "holder": party,
                "granted_at": iso(now),
                "expires_at": iso(now + timedelta(days=days)) if days else None,
                "active": True,
                "withdrawn_at": None,
            }
        )
        self._log("victim", "granted", party)
        # Simulated: the party opens its pack as soon as it is shared.
        self._log(party, "viewed", party, at=now, simulated_party=True)
        return self.access_view()

    def withdraw(self, party: str, actor: str) -> dict:
        if self.role(actor) != "victim":
            raise ApiError(403, "VICTIM_ONLY")
        grant = self._grant(party)
        if party not in SHAREABLE or grant is None:
            raise ApiError(404, "NOT_FOUND")
        if grant["active"]:
            grant["active"] = False
            grant["withdrawn_at"] = iso(self.now())
            self._log("victim", "withdrew", party)
        return self.access_view()

    def access_view(self) -> dict:
        now = self.now()
        grants = [{**g, "active": rules.grant_active(g, now)} for g in self.grants]
        # Newest first by time; equal timestamps fall back to logging order, newest first.
        ordered = sorted(enumerate(self.log), key=lambda pair: (pair[1]["at"], pair[0]), reverse=True)
        return {"grants": grants, "log": [entry for _, entry in ordered]}

    # ------------------------------------------------------------ staff: requests and approvals

    def create_request(self, actor: str, reason: str) -> dict:
        role = self.role(actor)
        if role not in rules.REQUEST_ROLES:
            self._log(actor, "refused", "full_pack_request")
            raise ApiError(403, "ROLE_NOT_ALLOWED")
        self.request_seq += 1
        request = {
            "id": f"R{self.request_seq}",
            "scope": "full_pack",
            "reason": reason.strip()[:280],
            "requester": actor,
            "approvals": [],
            "status": "pending",
            "needed": rules.QUORUM,
        }
        self.requests[request["id"]] = request
        self._log(actor, "requested", "full_pack")
        return request

    def approve_request(self, request_id: str, actor: str) -> dict:
        role = self.role(actor)
        request = self.requests.get(request_id)
        if request is None:
            raise ApiError(404, "NOT_FOUND")
        was_approved = request["status"] == "approved"
        outcome = rules.approve(request, actor, role)
        if outcome == "ROLE_NOT_ALLOWED":
            self._log(actor, "approval_refused", request_id)
            raise ApiError(403, "ROLE_NOT_ALLOWED")
        if outcome == "SELF_APPROVAL":
            self._log(actor, "approval_refused", request_id)
            raise ApiError(409, "SELF_APPROVAL")
        self._log(actor, "approved", request_id)
        if request["status"] == "approved" and not was_approved:
            now = self.now()
            self.grants.append(
                {
                    "party": "full_pack",
                    "holder": request["requester"],
                    "granted_at": iso(now),
                    "expires_at": iso(now + timedelta(hours=FULL_PACK_HOURS)),
                    "active": True,
                    "withdrawn_at": None,
                }
            )
            self._log(request["requester"], "granted", "full_pack")
        return request

    def list_requests(self) -> list[dict]:
        return list(self.requests.values())

    # ------------------------------------------------------------ staff: freeze request (sent by a person)

    def freeze_draft(self) -> dict:
        by_key = {f["key"]: f for f in self.facts()}
        draft, check = rules.render_checked(rules.TEMPLATES["freeze"], by_key, rules.FREEZE_FIELDS)
        sent = [e for e in self.log if e["action"] == "freeze_request_sent"]
        return {"draft": draft, "check": check, "sent": sent, "simulated": True}

    def send_freeze(self, actor: str) -> dict:
        if self.role(actor) not in rules.REQUEST_ROLES:
            raise ApiError(403, "ROLE_NOT_ALLOWED")
        if not self.freeze_draft()["check"]["ok"]:
            raise ApiError(400, "BAD_REQUEST")
        self._log(actor, "freeze_request_sent", "receiving_bank")
        return self.freeze_draft()

    # ------------------------------------------------------------ Protect

    def check_message(self, text: str | None, preset_id: str | None) -> dict:
        if preset_id:
            preset = next((m for m in self.fixture["messages"] if m["id"] == preset_id), None)
            if preset is None:
                raise ApiError(404, "NOT_FOUND")
            text = preset["text"]
        if not text or not text.strip():
            raise ApiError(400, "BAD_REQUEST")
        return rules.check_message(text[:2000], self.active_parties(), self.withdrawn_parties())

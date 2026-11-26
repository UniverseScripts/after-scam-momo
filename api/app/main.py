"""FastAPI routes for the prototype. All under /api; the Vite dev server proxies to this process.

The acting user comes from the X-Demo-User header (demo only; a real build would use login).
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Annotated

from fastapi import FastAPI, Header, Request, Response
from fastapi.responses import JSONResponse

from . import schemas
from .rules import REQUEST_ROLES
from .store import ACTORS, ApiError, Store

app = FastAPI(title="Post-scam prototype API", version="0.1.0")
store = Store()

Actor = Annotated[str, Header(alias="X-Demo-User")]


@app.exception_handler(ApiError)
async def api_error(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"code": exc.code})


async def locked[T](fn: Callable[[], T]) -> T:
    async with store.lock:
        return fn()


@app.get("/api/health")
async def health() -> dict:
    return {"ok": True, "simulated": True}


@app.post("/api/reset", status_code=204)
async def reset() -> Response:
    await locked(store.reset)
    return Response(status_code=204)


@app.get("/api/actors", response_model=list[schemas.Actor])
async def actors() -> list[dict]:
    return [{"id": a, "role": r, "can_request": r in REQUEST_ROLES} for a, r in ACTORS.items()]


@app.get("/api/case", response_model=schemas.CaseView)
async def get_case() -> dict:
    return await locked(store.case_view)


@app.post("/api/intake", response_model=schemas.CaseView)
async def intake(body: schemas.IntakeIn) -> dict:
    return await locked(lambda: store.run_intake(body.evidence_ids))


@app.patch("/api/checklist/{code}", response_model=list[schemas.Step])
async def checklist(code: str, body: schemas.ChecklistPatch) -> list[dict]:
    return await locked(lambda: store.set_step(code, body.done))


@app.get("/api/packs/{party}", response_model=schemas.PackView)
async def pack(party: str, x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.pack(party, x_demo_user))


@app.post("/api/packs/{party}/share", response_model=schemas.AccessView)
async def share(party: str, x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.share(party, x_demo_user))


@app.get("/api/access", response_model=schemas.AccessView)
async def access() -> dict:
    return await locked(store.access_view)


@app.post("/api/access/{party}/withdraw", response_model=schemas.AccessView)
async def withdraw(party: str, x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.withdraw(party, x_demo_user))


@app.post("/api/messages/check", response_model=schemas.MessageCheckOut)
async def check_message(body: schemas.MessageCheckIn) -> dict:
    return await locked(lambda: store.check_message(body.text, body.preset_id))


@app.get("/api/requests", response_model=list[schemas.RequestView])
async def list_requests() -> list[dict]:
    return await locked(store.list_requests)


@app.post("/api/requests", response_model=schemas.RequestView)
async def create_request(body: schemas.RequestIn, x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.create_request(x_demo_user, body.reason))


@app.post("/api/requests/{request_id}/approve", response_model=schemas.RequestView)
async def approve_request(request_id: str, x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.approve_request(request_id, x_demo_user))


@app.get("/api/actions/freeze-request", response_model=schemas.FreezeDraft)
async def freeze_draft() -> dict:
    return await locked(store.freeze_draft)


@app.post("/api/actions/freeze-request/send", response_model=schemas.FreezeDraft)
async def freeze_send(x_demo_user: Actor = "victim") -> dict:
    return await locked(lambda: store.send_freeze(x_demo_user))

# Post-scam case file: prototype

A running prototype of one idea for the MoMo Tech Contest 2026 (team Develarper): help a person who has
**already been scammed**. One synthetic case runs through four stages in the victim's time order:

1. **Evidence:** pick screenshots and messages; the AI pulls out the facts and what was exposed.
2. **Lock down** (minutes): an ordered checklist built from what was exposed.
3. **Case file** (hours, before the bank's T+3 deadline): one pack each for the police, the bank and the
   family. Each party sees only its fields; hidden fields show as sealed bands. Drafts are checked so every
   number is tied to evidence.
4. **Shield** (30–90 days): check a message against the parties who really have access to the case.

Plus **Who looked** (every access, refusal and withdrawal) and a **staff console**. In the staff console,
the full file opens only after two approvers other than the requester say yes, and a person sends any hold
request.

This is a prototype for a team comparison, not the contest build.

## What is real and what is simulated

| Runs for real | Simulated |
| :--- | :--- |
| Access rules: per-party packs, two-person approval, requester can't approve, time-limited grants, instant withdrawal, access log | The AI reading the evidence: output is prepared from the synthetic case and filtered by the evidence you include |
| Draft check: numbers only from evidence-backed facts; promise and label wording blocked | Locking the MoMo wallet; parties opening their packs |
| Rule-based message check (works on unaccented text too) | Sending the hold request |
| Vietnamese / English toggle | Check-ins over 30–90 days (described, not built) |

No model is called. A real model would fill the same response shapes (`api/app/schemas.py`).

## Data

Everything is synthetic: every person, phone number, account, bank, link and message is invented
(`api/app/fixtures/case_demo.json`). No OTP is stored. No personal data is collected; there is no login
and no database. State lives in memory and resets with **Reset the demo** or a server restart.

## Run it (Windows, PowerShell)

Needs uv (Python 3.12) and Node 22+.

```powershell
# Terminal 1: API on http://127.0.0.1:8000
cd api
uv sync
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: web app on http://127.0.0.1:5173
cd web
npm install
npm run dev
```

Open http://127.0.0.1:5173. The Vite dev server proxies `/api` to port 8000, so there is no CORS setup.
Run the API as a single process (no `--workers`); `--reload` wipes the demo state on every change.

## Checks

```powershell
cd api; uv run pytest; uv run ruff check .; uv run ruff format --check .
cd web; npm run build      # TypeScript check + production build
```

The API tests cover:
- the access rules, the claim checker and the message check;
- reset;
- that every API code has a key in both dictionaries;
- that no banned wording appears in the UI copy.

## Layout

```
api/   FastAPI. app/main.py (routes), store.py (in-memory state), rules.py (scripted AI + rules),
       schemas.py (shapes and codes), fixtures/case_demo.json, tests/
web/   Vite + React 19 + TypeScript + Tailwind v4 + React Router 7.
       src/routes (screens), src/i18n (vi.ts is the source; en.ts must match), src/api (client, types)
```

## Technologies and libraries

- **API:** Python 3.12, FastAPI, Uvicorn, Pydantic; pytest, httpx and Ruff for development.
- **Web:** React 19, React Router 7, Vite 7, TypeScript 5.9 and Tailwind CSS 4.
- **Fonts and icons:**
  - lucide-react icons;
  - fonts from Fontsource: Be Vietnam Pro, Bricolage Grotesque and JetBrains Mono.
- **Versions:** pinned in `api/uv.lock` and `web/package-lock.json`.

## Pre-existing assets

No code was copied from earlier projects. The prototype borrows *ideas* from the team's own earlier work,
rebuilt here:
- **Unfound:** per-party sealed parts, quorum approval and "Who looked".
- **Ignis:** a claim checker that ties every number to a fact.
- **Alodi:** backend rules that decide, not the prompt.
- **The Lantern:** the model reads, and code checks against a real list.
- **ArchitectureLab:** the AI drafts, and only a person applies.

## AI tools used

To be filled in before any submission.

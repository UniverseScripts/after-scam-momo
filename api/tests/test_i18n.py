"""The web app renders API codes through its dictionaries. Check both stay in step with schemas.py."""

import re
from pathlib import Path
from typing import get_args

import pytest

from app import rules, schemas
from app.store import ACTORS

I18N = Path(__file__).resolve().parents[2] / "web" / "src" / "i18n"
KEY = re.compile(r'^\s*"([a-zA-Z0-9_.]+)":', re.MULTILINE)


def keys(name: str) -> set[str]:
    return set(KEY.findall((I18N / name).read_text(encoding="utf-8")))


def expected() -> set[str]:
    by_prefix = {
        "exposure": schemas.ExposureCode,
        "severity": schemas.Severity,
        "step": schemas.StepCode,
        "evidence": schemas.EvidenceKind,
        "category": schemas.EvidenceCategory,
        "verdict": schemas.Verdict,
        "reason": schemas.Reason,
        "claimed": schemas.ClaimedParty,
        "grant": schemas.GrantParty,
        "pack": schemas.PackName,
        "log": schemas.LogAction,
        "problem": schemas.ProblemCode,
        "error": schemas.ErrorCode,
    }
    out = {f"{prefix}.{code}" for prefix, lit in by_prefix.items() for code in get_args(lit)}
    out |= {f"step.{code}.hint" for code in get_args(schemas.StepCode)}
    out |= {f"verdict.{code}.body" for code in get_args(schemas.Verdict)}
    out |= {f"fact.{key}" for key in rules.ALL_FIELD_KEYS}
    out |= {f"actor.{actor}" for actor in ACTORS}
    targets = ["case", "case_summary", "police", "bank", "family", "full", "full_pack", "full_pack_request"]
    out |= {f"target.{t}" for t in targets + ["receiving_bank"]}
    out.add("code.police_impersonation")
    return out


@pytest.mark.parametrize("name", ["vi.ts", "en.ts"])
def test_every_api_code_has_a_key(name: str) -> None:
    missing = expected() - keys(name)
    assert not missing, f"{name} is missing {sorted(missing)}"


def test_dictionaries_have_the_same_keys() -> None:
    assert keys("vi.ts") == keys("en.ts")


@pytest.mark.parametrize("name", ["vi.ts", "en.ts"])
def test_no_banned_wording_in_ui_copy(name: str) -> None:
    for line in (I18N / name).read_text(encoding="utf-8").splitlines():
        if line.strip().startswith("//"):
            continue
        assert rules.find_banned(line) is None, line

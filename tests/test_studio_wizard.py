"""
"New with AI" wizard: question schema, outline-from-browser validation, and quota behaviour of the build
(success keeps the unit; failure and abort give it back). No LLM and no database: both are faked.

Run: .venv/Scripts/python -m pytest tests -q
"""
import asyncio
import json
import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = ""  # never touch a real database from tests
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient

from src import accounts, api, scenario_generator as gen
from src.accounts import Principal


# ───────────────────────────── fixtures ─────────────────────────────

def blueprint(n=3):
    return {
        "title": "Lift Mein Phanse", "subtitle": "Gulshan, Karachi", "logline": "Four strangers, one stuck lift.",
        "description": " ".join(["word"] * 120),
        "setting": {"location": "A lift", "time": "Evening"},
        "dramatic_engine": {"core_conflict": "Who is to blame", "possible_complications": ["Power cut"]},
        "characters": [{"name": f"Person {i}", "label": f"Person {i} (Role)", "role": "Role", "gender": "male",
                        "description": "desc", "goals": ["a", "b", "c", "d"], "inventory": ["phone"],
                        "fear": "x" * 900, "voice": {"voice": "hi-IN-MadhurNeural", "rate": "+0%", "pitch": "+0Hz"},
                        "color": "amber", "evil_extra_key": "dropped"} for i in range(n)],
        "fallback_conclusion": "Sab ghar chale gaye.",
    }


class Quota:
    """Fake accounts.spend / refund: counts units per kind."""
    def __init__(self):
        self.spent, self.refunded = [], []

    async def spend(self, principal, kind):
        self.spent.append(kind)

    async def refund(self, principal, kind):
        self.refunded.append(kind)


@pytest.fixture
def client(monkeypatch):
    quota = Quota()
    monkeypatch.setattr(accounts, "spend", quota.spend)
    monkeypatch.setattr(accounts, "refund", quota.refund)
    monkeypatch.setattr(accounts, "throttle_ip", lambda *a, **k: None)

    async def ok():
        return True
    monkeypatch.setattr(api.db, "ensure", ok)

    async def unique_id(title):
        return "new_story"
    async def save_scenario(*a, **k):
        return None
    monkeypatch.setattr(api.store, "unique_id", unique_id)
    monkeypatch.setattr(api.store, "save_scenario", save_scenario)

    user = Principal(user_id=7, is_admin=False, name="Guest", region="PK", region_name="Pakistan")
    api.app.dependency_overrides[api.require_user] = lambda: user
    c = TestClient(api.app)  # no `with`: the lifespan (database startup) does not run
    c.quota = quota
    yield c
    api.app.dependency_overrides.clear()


def sse_events(text):
    return [json.loads(line[6:]) for line in text.split("\n\n") if line.startswith("data: ")]


# ───────────────────────────── question schema ─────────────────────────────

def test_questions_valid_and_cleaned():
    data = {"questions": [{"id": "Tone!", "text": "How should it feel?", "why": "Changes the mood", "type": "single",
                           "options": ["Comedy", "Tense", "Bittersweet"]},
                          {"id": "who", "text": "Who must be there?", "why": "The cast", "type": "text", "options": []}],
            "assumptions": ["Set in Karachi"], "ready": False}
    gen.check_questions(data)
    out = gen.clean_questions(data)
    assert out["questions"][0]["id"] == "tone_"
    assert out["ready"] is False and out["assumptions"] == ["Set in Karachi"]


@pytest.mark.parametrize("bad", [
    {"questions": [{"id": "a", "text": "t", "why": "w", "type": "slider", "options": ["1", "2", "3"]}]},
    {"questions": [{"id": "a", "text": "t", "why": "w", "type": "single", "options": ["only one"]}]},
    {"questions": [{"id": "a", "text": "t", "type": "text"}]},                       # no why
    {"questions": []},                                                                # zero but not ready
    {"questions": [{"id": "a", "text": "t", "why": "w", "type": "text"}] * 6},        # too many
])
def test_questions_rejected(bad):
    with pytest.raises(ValueError):
        gen.check_questions(bad)


def test_zero_questions_when_ready():
    gen.check_questions({"questions": [], "ready": True})
    assert gen.clean_questions({"questions": [], "ready": True})["ready"] is True


# ───────────────────────────── outline from the browser ─────────────────────────────

def test_clean_blueprint_caps_and_drops_unknown_keys():
    out = gen.clean_blueprint(blueprint())
    c = out["characters"][0]
    assert "evil_extra_key" not in c
    assert len(c["fear"]) == gen.CHAR_CAPS["fear"]
    assert out["logline"] == "Four strangers, one stuck lift."


@pytest.mark.parametrize("mutate", [
    lambda b: b.update(characters=b["characters"][:1]),                         # too few
    lambda b: b["characters"][1].update(name="Person 0"),                       # duplicate name
    lambda b: b["characters"][0].update(goals=["only one"]),                    # too few goals
    lambda b: b.update(description="too short"),                                # thin description
    lambda b: b.update(title=""),                                               # missing title
    lambda b: b.update(characters="not a list"),
])
def test_clean_blueprint_rejects(mutate):
    b = blueprint()
    mutate(b)
    with pytest.raises(ValueError):
        gen.clean_blueprint(b)


def test_answers_text_skips_empty_answers():
    text = gen._answers_text([{"question": "Tone?", "answer": "Comedy"}, {"question": "Ending?", "answer": ""},
                              {"question": "Focus?", "answer": ["Money", "Honour"]}])
    assert "Tone?: Comedy" in text and "Ending?" not in text and "Money, Honour" in text


# ───────────────────────────── endpoints and quota ─────────────────────────────

def test_generate_rejects_invalid_outline_without_spending(client):
    bad = blueprint()
    bad["characters"] = bad["characters"][:1]
    r = client.post("/api/admin/scenarios/generate", json={"brief": "A lift is stuck in Karachi", "blueprint": bad})
    assert r.status_code == 422
    assert client.quota.spent == []


def test_generate_success_keeps_unit(client, monkeypatch):
    seen = {}

    async def fake(brief, n, region, blueprint=None, answers=None):
        seen.update(blueprint=blueprint, answers=answers)
        yield {"type": "progress", "step": "character_done", "name": "Person 0", "role": "Role", "message": "ready"}
        yield {"type": "done", "scenario": {"title": "Lift"}, "warnings": []}
    monkeypatch.setattr(gen, "generate_scenario", fake)
    r = client.post("/api/admin/scenarios/generate", json={
        "brief": "A lift is stuck in Karachi", "blueprint": blueprint(),
        "answers": [{"id": "tone", "question": "Tone?", "answer": "Comedy"}]})
    events = sse_events(r.text)
    assert [e["type"] for e in events] == ["progress", "done"]
    assert events[0]["name"] == "Person 0"
    assert seen["blueprint"]["characters"][0].get("evil_extra_key") is None  # cleaned before use
    assert seen["answers"][0]["answer"] == "Comedy"
    assert client.quota.spent == ["generate"] and client.quota.refunded == []


def test_generate_failure_refunds(client, monkeypatch):
    async def fake(*a, **k):
        yield {"type": "progress", "step": "characters", "message": "…"}
        raise RuntimeError("503 UNAVAILABLE")
    monkeypatch.setattr(gen, "generate_scenario", fake)
    r = client.post("/api/admin/scenarios/generate", json={"brief": "A lift is stuck in Karachi", "num_characters": 3})
    events = sse_events(r.text)
    assert events[-1]["type"] == "error" and events[-1]["refunded"] is True
    assert client.quota.refunded == ["generate"]


def test_generate_abort_refunds(monkeypatch):
    """The viewer closes the dialog mid-build: the stream is closed before 'done', so the unit comes back."""
    quota = Quota()
    monkeypatch.setattr(accounts, "refund", quota.refund)

    async def fake(*a, **k):
        yield {"type": "progress", "step": "characters", "message": "…"}
        await asyncio.sleep(10)
        yield {"type": "done", "scenario": {"title": "x"}, "warnings": []}
    monkeypatch.setattr(gen, "generate_scenario", fake)

    async def ok():
        return True
    monkeypatch.setattr(api.db, "ensure", ok)
    monkeypatch.setattr(accounts, "spend", quota.spend)

    async def run():
        user = Principal(user_id=7, name="Guest", is_admin=False)
        response = await api.api_admin_generate_scenario({"brief": "A lift is stuck in Karachi"}, user)
        body = response.body_iterator
        await body.__anext__()      # first progress event arrives
        await body.aclose()         # the browser goes away
        await asyncio.sleep(0)      # let the refund task run
        await asyncio.sleep(0)
    asyncio.run(run())
    assert quota.spent == ["generate"] and quota.refunded == ["generate"]


def test_clarify_failure_refunds_cheap_unit(client, monkeypatch):
    async def fail(brief, ui):
        raise ValueError("model output was invalid after retries")
    monkeypatch.setattr(gen, "clarify", fail)
    r = client.post("/api/admin/scenarios/clarify", json={"brief": "A lift is stuck in Karachi"})
    assert r.status_code == 422
    assert client.quota.spent == ["clarify"] and client.quota.refunded == ["clarify"]


def test_clarify_and_outline_use_cheap_quota_not_generate(client, monkeypatch):
    async def questions(brief, ui):
        return {"questions": [], "assumptions": [], "ready": True}
    async def fake_outline(brief, answers, n, region, note):
        assert answers == [{"id": "tone", "question": "Tone?", "answer": "Comedy"}]
        return gen.clean_blueprint(blueprint(n))
    monkeypatch.setattr(gen, "clarify", questions)
    monkeypatch.setattr(gen, "outline", fake_outline)
    assert client.post("/api/admin/scenarios/clarify", json={"brief": "A lift is stuck in Karachi"}).json()["ready"]
    r = client.post("/api/admin/scenarios/outline", json={"brief": "A lift is stuck in Karachi", "num_characters": 3,
                                                          "answers": [{"id": "tone", "question": "Tone?", "answer": "Comedy"}]})
    assert r.status_code == 200 and len(r.json()["characters"]) == 3
    assert client.quota.spent == ["clarify", "clarify"]


def test_short_brief_rejected_before_spending(client):
    r = client.post("/api/admin/scenarios/clarify", json={"brief": "lift"})
    assert r.status_code == 422 and client.quota.spent == []

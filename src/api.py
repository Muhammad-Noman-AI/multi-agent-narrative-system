"""
FastAPI server for the narrative system: story player (SSE), TTS, replay fallback, admin panel API.
Scenarios / characters / prompts / images live in the database (src/scenario_store.py) and every story
run is recorded step by step (src/run_recorder.py).
"""
import asyncio
import base64
import hashlib
import hmac
import io
import json
import os
import sys
import time
import warnings
from pathlib import Path

# A harmless bug inside the Gemini client's error handling prints this on every failed call.
warnings.filterwarnings("ignore", message="coroutine 'ClientResponse.json' was never awaited")

# Windows consoles default to cp1252; story logs contain Urdu text and symbols like "→".
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.stderr.reconfigure(encoding="utf-8", errors="replace")

current_dir = Path(__file__).parent
project_root = current_dir.parent
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

import edge_tts
from fastapi import Body, Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response, StreamingResponse
from src.schemas import StoryState

from src.config import StoryConfig
from src.agents.character_agent import CharacterAgent
from src.agents.director_agent import DirectorAgent
from src.agents.reviewer_agent import ReviewerAgent
from src.graph.narrative_graph import NarrativeGraph
from src.story_state import StoryStateManager
from src import scenarios as scn
from src import db
from src import scenario_generator
from src import scenario_store as store
from src import run_recorder
from src import accounts
from src.messages import UiLanguageMiddleware, msg
from src import languages
from src import live_room
from src.accounts import LimitReached, Principal, optional_principal, require_admin, require_user
from src.run_recorder import RunRecorder
from src.import_data import run_imports
from src.agents.base_agent import BaseAgent, LLMUnavailableError
from contextlib import asynccontextmanager

# In-memory store for the last run (frontend-shaped payload)
last_story: dict | None = None

DEFAULT_VOICE_PROFILE = {"voice": "hi-IN-MadhurNeural", "rate": "+0%", "pitch": "+0Hz"}


def _http_error(e: Exception) -> HTTPException:
    """Map storage errors to HTTP responses."""
    if isinstance(e, HTTPException):
        return e
    if isinstance(e, store.ReadOnlyError):
        return HTTPException(status_code=503, detail=str(e))
    if isinstance(e, store.ScenarioExistsError):
        return HTTPException(status_code=409, detail=str(e))
    if isinstance(e, scn.ScenarioError):
        return HTTPException(status_code=422, detail=str(e))
    if isinstance(e, FileNotFoundError):
        return HTTPException(status_code=404, detail=str(e))
    return HTTPException(status_code=500, detail=str(e))


async def _load_scenario_or_404(scenario_id: str) -> dict:
    try:
        return await store.load_scenario(scenario_id)
    except Exception as e:
        raise _http_error(e)


# ── Who may see what: published scenarios are public; drafts and review states only for the owner/admin ──

def _can_view(scenario: dict, principal: Principal | None) -> bool:
    return scenario.get("status", "published") == "published" or (
        principal is not None and principal.owns(scenario.get("owner_id")))


async def _load_visible(scenario_id: str, principal: Principal | None) -> dict:
    """A scenario the caller may play. Others' private scenarios look like they don't exist."""
    data = await _load_scenario_or_404(scenario_id)
    if not _can_view(data, principal):
        raise HTTPException(status_code=404, detail=msg("scenario_not_found", id=scenario_id))
    return data


async def _load_owned(scenario_id: str, principal: Principal) -> dict:
    """A scenario the caller may edit in Kirdaar Studio (their own, or anything for the super-admin)."""
    data = await _load_scenario_or_404(scenario_id)
    if not principal.owns(data.get("owner_id")):
        raise HTTPException(status_code=404, detail=msg("scenario_not_found", id=scenario_id))
    return data


async def _visible_scenario_ids(principal: Principal | None) -> list[str] | None:
    """Scenario ids whose runs the caller may see; None = all (super-admin)."""
    if principal is not None and principal.is_admin:
        return None
    return [sc["id"] for sc in await store.list_scenarios(include_drafts=True) if _can_view(sc, principal)]


def _user_status(principal: Principal, current: str | None) -> str | None:
    """
    The status a save may set. Admins choose freely (None = keep what was sent). A user's scenario stays a
    draft, and editing one that is published or waiting for review sends it (back) to review.
    """
    if principal.is_admin:
        return None
    return "pending" if current in ("published", "pending") else "draft"


def events_to_frontend_turns(events: list, seed_story: dict, conclusion_reason: str | None,
                             speaker_keys: dict | None = None) -> dict:
    """
    Transform backend events + seed_story + conclusion into frontend payload.
    Returns { title, scenario, turns, conclusion }.
    """
    title = seed_story.get("title", "")
    scenario = seed_story.get("description", "")
    conclusion = conclusion_reason or ""

    turns = []
    i = 0
    while i < len(events):
        e = events[i]
        if e.get("type") == "dialogue":
            # Collect all narrations since last dialogue (or start)
            # (and a live audience shout / event that came in before this turn)
            narrations = []
            audience = None
            j = i - 1
            while j >= 0 and events[j].get("type") in ("narration", "audience"):
                if events[j].get("type") == "audience":
                    audience = {k: events[j].get(k) for k in ("kind", "author", "votes")}
                    audience["text"] = events[j].get("content", "")
                else:
                    narrations.append(events[j].get("content", ""))
                j -= 1
            narrations.reverse()
            narration = " ".join(narrations).strip() if narrations else ""

            speaker = e.get("speaker", "Unknown")
            character = (speaker_keys or {}).get(speaker, speaker.lower().replace(" ", "_")[:10])
            dialogue = e.get("content", "")

            # If next event is action with same turn, attach as actionText
            action_text = ""
            if i + 1 < len(events) and events[i + 1].get("type") == "action" and events[i + 1].get("turn") == e.get("turn"):
                action_text = events[i + 1].get("content", "")

            turn_obj = {
                "turn": len(turns) + 1,
                "speaker": speaker,
                "character": character,
                "narration": narration,
                "dialogue": dialogue,
            }
            if action_text:
                turn_obj["actionText"] = action_text
            if audience:
                turn_obj["audience"] = audience
            turns.append(turn_obj)
            i += 1
            if action_text:
                i += 1
            continue
        i += 1

    return {
        "title": title,
        "scenario": scenario,
        "turns": turns,
        "conclusion": conclusion,
    }


def _build_story(scenario: dict, language: str, recorder: RunRecorder | None = None):
    """Build agents + graph for a scenario. Returns (scenario, seed_story, story_graph, story_manager, agents)."""
    seed_story = {k: scenario.get(k) for k in ("title", "description", "setting")}
    config = StoryConfig.from_scenario(scenario, language=language)
    config.recorder = recorder
    characters = [CharacterAgent(name=char["name"], config=config) for char in scenario["characters"]]
    director = DirectorAgent(config)
    reviewer = ReviewerAgent(config)
    story_manager = StoryStateManager(seed_story, scenario["characters"], config)
    story_graph = NarrativeGraph(config, characters, director, reviewer)
    return scenario, seed_story, story_graph, story_manager, (director, reviewer, characters)


def _speaker_keys(scenario: dict) -> dict:
    return {c["name"]: c["key"] for c in scenario.get("characters", [])}


async def run_narrative(scenario: dict, language: str = "urdu", recorder: RunRecorder | None = None):
    """Run the full narrative. Returns (final_state, scenario, seed_story, director, reviewer, characters)."""
    scenario, seed_story, story_graph, story_manager, (director, reviewer, characters) = \
        _build_story(scenario, language, recorder)
    final_state = await story_graph.run(
        seed_story=seed_story,
        character_profiles=story_manager.state.character_profiles,
        character_memories=story_manager.state.character_memories,
    )
    return final_state, scenario, seed_story, director, reviewer, characters


def _build_graph_and_state(scenario: dict, language: str = "urdu", recorder: RunRecorder | None = None):
    """Build narrative graph and initial state (for streaming). Returns (scenario, seed_story, story_graph, initial_state)."""
    scenario, seed_story, story_graph, story_manager, _ = _build_story(scenario, language, recorder)
    initial_state = StoryState(
        seed_story=seed_story,
        character_profiles=story_manager.state.character_profiles,
        character_memories=story_manager.state.character_memories,
        world_state=story_manager.state.world_state,
    )
    return scenario, seed_story, story_graph, initial_state


def _action_count(turns: list) -> int:
    return sum(1 for t in turns if t.get("actionText"))


def _state_dict(state) -> dict:
    """A graph state (pydantic model or dict) as plain JSON-able data."""
    if isinstance(state, StoryState):
        return state.model_dump(mode="json")
    return StoryState.model_validate(state).model_dump(mode="json")


async def run_narrative_stream(scenario: dict, seed_story: dict, story_graph: NarrativeGraph,
                               initial_state: StoryState, language: str = "urdu",
                               recorder: RunRecorder | None = None, previous_turns: list | None = None):
    """
    Stream the story; yields SSE payloads: meta, turns (newTurns), conclusion, done (or error).
    After every turn the run is checkpointed (turns + full state), so an unfinished run can be continued.
    `previous_turns`: turns already shown when continuing a run; they are sent first.
    """
    global last_story
    title = seed_story.get("title", "")
    description = seed_story.get("description", "")
    speaker_keys = _speaker_keys(scenario)
    run_id = recorder.run_id if recorder else None
    resumed = bool(previous_turns)
    # Live audience room: phones join with the code and send shouts / events into the story
    room = live_room.create(scenario, language)
    story_graph.config.room = room
    yield f"data: {json.dumps({'type': 'meta', 'title': title, 'scenario': description, 'scenarioId': scenario['id'], 'source': 'live', 'runId': run_id, 'resumed': resumed, 'roomCode': room.code, 'hostKey': room.host_key})}\n\n"

    all_turns = list(previous_turns or [])
    if all_turns:
        yield f"data: {json.dumps({'type': 'turns', 'newTurns': all_turns})}\n\n"
    turns_sent = len(all_turns)
    conclusion_reason = ""
    status, error = "aborted", None
    try:
        async for state in story_graph.graph.astream(initial_state, stream_mode="values"):
            data = state.model_dump() if isinstance(state, StoryState) else state
            events = data.get("events") or []
            payload = events_to_frontend_turns(events, seed_story, None, speaker_keys)
            new_turns = payload["turns"][turns_sent:]
            if new_turns:
                turns_sent = len(payload["turns"])
                all_turns.extend(new_turns)
                last = new_turns[-1]
                room.on_turn(len(all_turns), last.get("speaker", ""), last.get("dialogue", ""))
                if recorder:
                    recorder.checkpoint(all_turns, _state_dict(state), _action_count(all_turns))
                yield f"data: {json.dumps({'type': 'turns', 'newTurns': new_turns})}\n\n"
            if data.get("is_concluded") and not conclusion_reason:
                conclusion_reason = data.get("conclusion_reason") or ""
                yield f"data: {json.dumps({'type': 'conclusion', 'conclusion': conclusion_reason})}\n\n"
        status = "completed" if db.is_complete(all_turns, conclusion_reason) else "incomplete"
    except LLMUnavailableError as e:
        status, error = "failed", f"No AI model could answer ({e})"
        print(f"[Story] Stopped: {error}")
    except Exception as e:
        status, error = "failed", str(e) or e.__class__.__name__
        print(f"[Story] Run failed: {e!r}")
        if recorder:
            recorder.event("error", content="Story run failed", error=error)
    finally:
        room.close()
        last_story = {"title": title, "scenario": description, "scenarioId": scenario["id"],
                      "turns": all_turns, "conclusion": conclusion_reason}
        if recorder:
            try:
                await asyncio.shield(recorder.finish(status, turns=all_turns, conclusion=conclusion_reason,
                                                     error=error, turn_count=len(all_turns),
                                                     action_count=_action_count(all_turns)))
            except BaseException:
                pass  # viewer left mid-save; the shielded save still completes
    if status == "failed":
        saved_note = msg("run_saved_note", run=run_id, turns=len(all_turns)) if run_id and all_turns else ""
        if error and error.startswith("No AI model"):
            message = msg("story_stopped_ai", turns=len(all_turns)) + saved_note
        else:
            message = msg("story_stopped_error", error=(error or "")[:300]) + saved_note
        yield f"data: {json.dumps({'type': 'error', 'message': message, 'turns': len(all_turns), 'runId': run_id})}\n\n"
    yield f"data: {json.dumps({'type': 'done', 'runId': run_id})}\n\n"


# ─────────────────────────────── LLM availability + replay ───────────────────────────────

LLM_CHECK_TTL = 120          # seconds to trust a successful check
LLM_CHECK_TIMEOUT = 30       # seconds before a check counts as failed
REPLAY_TURN_DELAY = float(os.getenv("REPLAY_TURN_DELAY", "2.5"))  # pacing so a replay feels live
_llm_ok_until = 0.0


async def llm_available(scenario: dict, language: str) -> bool:
    """One tiny call through the same model + fallback chain the story uses."""
    global _llm_ok_until
    if time.time() < _llm_ok_until:
        return True
    if not (os.getenv("GOOGLE_API_KEY") or os.getenv("OPENAI_API_KEY")):
        print("[LLM] No API key configured.")
        return False
    try:
        # Same model order and cooldowns as a real story: models known to be out of quota are skipped.
        probe = BaseAgent("Health check", StoryConfig.from_scenario(scenario, language=language))
        probe.max_wait = 0
        await asyncio.wait_for(probe.generate_response("Reply with the word OK."), LLM_CHECK_TIMEOUT)
    except Exception as e:
        print(f"[LLM] Unavailable ({str(e)[:120]}) — will replay a saved story.")
        return False
    _llm_ok_until = time.time() + LLM_CHECK_TTL
    return True


async def replay_story_stream(scenario: dict, saved: dict):
    """Stream a saved run exactly as it was generated, turn by turn."""
    global last_story
    yield f"data: {json.dumps({'type': 'meta', 'title': saved['title'], 'scenario': saved['scenario'], 'scenarioId': scenario['id'], 'source': 'saved', 'runId': saved['id']})}\n\n"
    for turn in saved["turns"]:
        await asyncio.sleep(REPLAY_TURN_DELAY)
        yield f"data: {json.dumps({'type': 'turns', 'newTurns': [turn]})}\n\n"
    if saved.get("conclusion"):
        yield f"data: {json.dumps({'type': 'conclusion', 'conclusion': saved['conclusion']})}\n\n"
    last_story = {"title": saved["title"], "scenario": saved["scenario"], "scenarioId": scenario["id"],
                  "turns": saved["turns"], "conclusion": saved.get("conclusion", "")}
    yield f"data: {json.dumps({'type': 'done'})}\n\n"


async def error_stream(message: str):
    yield f"data: {json.dumps({'type': 'error', 'message': message})}\n\n"


async def _startup_maintenance() -> None:
    """Import file scenarios / old stories, close runs cut off by a restart, prune old LLM logs."""
    try:
        await run_imports()
        stale = await run_recorder.close_stale_runs()
        pruned = await run_recorder.cleanup_llm_calls()
        if stale or pruned:
            print(f"[DB] Closed {stale} interrupted run(s); deleted {pruned} LLM log row(s) older than "
                  f"{run_recorder.LLM_LOG_RETENTION_DAYS} days.")
    except Exception as e:
        print(f"[DB] Startup maintenance failed: {e!r}")


async def _daily_cleanup() -> None:
    while True:
        await asyncio.sleep(24 * 60 * 60)
        try:
            await run_recorder.cleanup_llm_calls()
        except Exception as e:
            print(f"[DB] LLM log cleanup failed: {e!r}")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await db.init_db()
    cleanup_task = None
    if db.enabled():
        await _startup_maintenance()
        cleanup_task = asyncio.create_task(_daily_cleanup())
    yield
    if cleanup_task:
        cleanup_task.cancel()
    await db.close_db()


app = FastAPI(title="Unscripted API", lifespan=lifespan)
app.include_router(accounts.router)
app.add_middleware(UiLanguageMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/tts")
async def api_tts(text: str, speaker: str = "", scenario: str = scn.DEFAULT_SCENARIO_ID, lang: str = "",
                  principal: Principal | None = Depends(optional_principal)):
    """Generate TTS with the character's voice profile (pitch + rate) from the scenario."""
    try:
        data = await store.load_scenario(scenario)
        char = scn.get_character(data, speaker) if _can_view(data, principal) else {}
    except (scn.ScenarioError, FileNotFoundError):
        char = {}
    profile = {**DEFAULT_VOICE_PROFILE, **(char.get("voice") or {})}
    profile["voice"] = languages.voice_for(lang, profile["voice"])  # same gender, the story's language
    try:
        communicate = edge_tts.Communicate(
            text=text,
            voice=profile["voice"],
            rate=profile["rate"],
            pitch=profile["pitch"],
        )
        buf = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                buf.write(chunk["data"])
        audio_bytes = buf.getvalue()
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Content-Length": str(len(audio_bytes)),
                "Accept-Ranges": "bytes",
                "Cache-Control": "no-cache",
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/story")
async def get_story(principal: Principal | None = Depends(optional_principal)):
    """Return the last run's story (frontend shape) if the caller may see it. Empty payload otherwise."""
    empty = {"title": None, "scenario": None, "turns": [], "conclusion": None}
    if last_story is None:
        return empty
    try:
        if not _can_view(await store.load_scenario(last_story.get("scenarioId") or ""), principal):
            return empty
    except (scn.ScenarioError, FileNotFoundError):
        return empty
    return last_story


@app.post("/api/run")
async def api_run(lang: str = "urdu", scenario: str = scn.DEFAULT_SCENARIO_ID,
                  principal: Principal | None = Depends(optional_principal)):
    """Run the full narrative once, store result, return frontend-shaped payload."""
    global last_story
    if not languages.is_valid(lang):
        raise HTTPException(status_code=422, detail="lang must be one of: " + ", ".join(languages.CODES))
    if principal is None:
        raise HTTPException(status_code=401, detail=msg("login_to_play"))
    scenario_data = await _load_visible(scenario, principal)
    try:
        await accounts.spend(principal, "run")
    except LimitReached as e:
        raise HTTPException(status_code=429, detail=str(e))
    recorder = RunRecorder(scenario_data, lang, source="api", user_id=principal.user_id if principal else None)
    await recorder.start()
    try:
        final_state, scenario_data, seed_story, director, reviewer, characters = \
            await run_narrative(scenario_data, language=lang, recorder=recorder)
    except Exception as e:
        recorder.event("error", content="Story run failed", error=str(e))
        await recorder.finish("failed", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))

    events = final_state.get("events", [])
    conclusion_reason = final_state.get("conclusion_reason")
    payload = events_to_frontend_turns(events, seed_story, conclusion_reason, _speaker_keys(scenario_data))
    payload["scenarioId"] = scenario_data["id"]
    payload["runId"] = recorder.run_id
    last_story = payload
    await recorder.finish("completed" if db.is_complete(payload["turns"], conclusion_reason or "") else "incomplete",
                          turns=payload["turns"], conclusion=conclusion_reason or "",
                          turn_count=len(payload["turns"]), action_count=_action_count(payload["turns"]))

    # Optionally write files (same as main.py) for consistency
    output_path = project_root / "story_output.json"
    action_count = sum(1 for e in events if e.get("type") == "action")
    output_data = {
        "title": seed_story.get("title"),
        "seed_story": seed_story,
        "events": events,
        "conclusion": conclusion_reason,
        "metadata": {
            "total_turns": final_state["current_turn"],
            "total_actions": action_count,
            "conclusion_reason": conclusion_reason,
        },
    }
    output_path.write_text(json.dumps(output_data, indent=2, default=str))

    all_logs = []
    for log in director.logs:
        log["role"] = "Director"
        all_logs.append(log)
    for log in reviewer.logs:
        log["role"] = "Reviewer"
        all_logs.append(log)
    for char in characters:
        for log in char.logs:
            log["role"] = f"Character ({char.name})"
            all_logs.append(log)
    all_logs.sort(key=lambda x: x["timestamp"])
    prompts_path = project_root / "prompts_log.json"
    prompts_path.write_text(json.dumps(all_logs, indent=2, default=str))

    return payload


@app.get("/api/run/stream")
async def api_run_stream(lang: str = "urdu", scenario: str = scn.DEFAULT_SCENARIO_ID, mode: str = "auto",
                         continue_run: int | None = None,
                         principal: Principal | None = Depends(optional_principal)):
    """
    Stream a story as SSE. Events: meta (title, scenario, source), turns (newTurns), conclusion, done, error.
    mode=auto: generate live if the LLM responds, otherwise replay a saved story.
    mode=live: always generate. mode=saved: always replay a saved story.
    continue_run=<run id>: continue an unfinished run from its last saved turn (same run number).
    Signed-in users pass a view token as ?token=... (EventSource can't send headers); live runs count
    against their daily limit.
    """
    headers = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    if principal is None:  # stories are for signed-in users (no anonymous trial)
        return StreamingResponse(error_stream(msg("login_to_play")), media_type="text/event-stream", headers=headers)
    if continue_run is not None:
        return await _continue_run_stream(continue_run, headers, principal)
    if mode not in ("auto", "live", "saved"):
        raise HTTPException(status_code=422, detail="mode must be auto, live or saved")
    if not languages.is_valid(lang):
        raise HTTPException(status_code=422, detail="lang must be one of: " + ", ".join(languages.CODES))
    scenario_data = await _load_visible(scenario, principal)

    if mode == "saved" or (mode == "auto" and not await llm_available(scenario_data, lang)):
        saved = await run_recorder.pick_replay(scenario_data["id"], lang)
        if saved:
            print(f"[Replay] Serving saved run #{saved['id']} ({saved['language']})")
            return StreamingResponse(replay_story_stream(scenario_data, saved),
                                     media_type="text/event-stream", headers=headers)
        return StreamingResponse(error_stream(msg("ai_down_no_replay")), media_type="text/event-stream", headers=headers)

    try:
        await accounts.spend(principal, "run")
    except LimitReached as e:
        return StreamingResponse(error_stream(str(e)), media_type="text/event-stream", headers=headers)
    recorder = RunRecorder(scenario_data, lang, source="api", user_id=principal.user_id if principal else None)
    await recorder.start()
    try:
        scenario_data, seed_story, story_graph, initial_state = _build_graph_and_state(scenario_data, lang, recorder)
    except Exception as e:
        await recorder.finish("failed", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))
    return StreamingResponse(
        run_narrative_stream(scenario_data, seed_story, story_graph, initial_state, lang, recorder),
        media_type="text/event-stream",
        headers=headers,
    )


async def _continue_run_stream(run_id: int, headers: dict, principal: Principal | None):
    """Pick an unfinished run back up: same memories, world state and run number; the AI writes on."""
    run = await run_recorder.library_run(run_id)
    if run is None or not _may_open_run(run, await _visible_scenario_ids(principal)):
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))
    if run["user_id"] is not None and not (principal and (principal.is_admin or principal.user_id == run["user_id"])):
        raise HTTPException(status_code=403, detail=msg("run_other_user", run=run_id))
    if not run["can_continue"]:
        raise HTTPException(status_code=409, detail=msg("run_cannot_continue", run=run_id))
    scenario_data = await _load_scenario_or_404(run["scenario_id"])
    language = run["language"]
    if not await llm_available(scenario_data, language):
        return StreamingResponse(error_stream(msg("ai_down_continue", run=run_id)), media_type="text/event-stream",
                                 headers=headers)
    try:
        await accounts.spend(principal, "run")
    except LimitReached as e:
        return StreamingResponse(error_stream(str(e)), media_type="text/event-stream", headers=headers)
    recorder = await RunRecorder.resume(run_id, scenario_data)
    if recorder is None:
        raise HTTPException(status_code=409, detail=msg("run_cannot_continue", run=run_id))
    try:
        scenario_data, seed_story, story_graph, _, _ = _build_story(scenario_data, language, recorder)
        initial_state = StoryState.model_validate(recorder.saved["state"])
    except Exception as e:
        await recorder.finish("failed", turns=recorder.saved["turns"], error=f"Could not continue: {e}",
                              turn_count=len(recorder.saved["turns"]))
        raise HTTPException(status_code=500, detail=f"Could not continue run #{run_id}: {e}")
    return StreamingResponse(
        run_narrative_stream(scenario_data, seed_story, story_graph, initial_state, language, recorder,
                             previous_turns=recorder.saved["turns"]),
        media_type="text/event-stream",
        headers=headers,
    )


# ─────────────────────────────── Live audience (shouts / events / votes) ───────────────────────────────
# Public on purpose: the audience joins from their phones without an account. Abuse limits live in
# src/live_room.py (length, per-client cooldown, queue size); the host can remove suggestions.

def _room_or_error(code: str) -> live_room.Room:
    try:
        return live_room.get(code)
    except live_room.RoomError as e:
        raise HTTPException(status_code=e.status, detail=str(e))


def _client_id(request: Request) -> str:
    """An anonymous audience member: the id their browser keeps, tied to their IP."""
    ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "")
    cid = (request.headers.get("x-client-id") or "")[:64]
    return hashlib.sha256(f"{ip}|{cid}".encode()).hexdigest()[:16]


def _is_host(room: live_room.Room, request: Request) -> bool:
    key = request.headers.get("x-host-key") or ""
    return bool(key) and hmac.compare_digest(key, room.host_key)


@app.get("/api/live/{code}")
async def api_live_room(code: str, request: Request):
    """Room state for the phone page and the host panel: last line, pending ideas (best first), applied ones."""
    return _room_or_error(code).public(_client_id(request))


@app.post("/api/live/{code}/suggest")
async def api_live_suggest(code: str, request: Request, payload: dict = Body(...)):
    """Send a shout (kind=shout) or a world event (kind=event). The host's go to the front of the queue."""
    room = _room_or_error(code)
    client = _client_id(request)
    try:
        s = room.submit(str(payload.get("kind") or ""), str(payload.get("text") or ""),
                        str(payload.get("author") or ""), client, host=_is_host(room, request))
    except live_room.RoomError as e:
        raise HTTPException(status_code=e.status, detail=str(e))
    return s.public(client)


@app.post("/api/live/{code}/vote/{suggestion_id}")
async def api_live_vote(code: str, suggestion_id: int, request: Request):
    """Upvote an idea (tap again to take the vote back). The top idea enters the story at the next turn."""
    room = _room_or_error(code)
    client = _client_id(request)
    try:
        return room.vote(suggestion_id, client).public(client)
    except live_room.RoomError as e:
        raise HTTPException(status_code=e.status, detail=str(e))


@app.delete("/api/live/{code}/suggestions/{suggestion_id}")
async def api_live_remove(code: str, suggestion_id: int, request: Request):
    """Host only: remove an idea from the queue (moderation)."""
    room = _room_or_error(code)
    if not _is_host(room, request):
        raise HTTPException(status_code=403, detail="Only the host can remove ideas.")
    try:
        room.remove(suggestion_id)
    except live_room.RoomError as e:
        raise HTTPException(status_code=e.status, detail=str(e))
    return {"ok": True}


# ─────────────────────────────── Saved runs (player library) ───────────────────────────────

def _may_open_run(run: dict, visible: list[str] | None) -> bool:
    return visible is None or run["scenario_id"] in visible


@app.get("/api/runs")
async def api_library(scenario: str | None = None, continuable: bool = False, limit: int = 50, offset: int = 0,
                      principal: Principal | None = Depends(optional_principal)):
    """
    Saved runs for the player: every run with at least one turn, newest first. continuable=true → only unfinished.
    Only runs of scenarios the caller may see (published ones, plus their own).
    """
    return await run_recorder.library(scenario, continuable, limit, offset,
                                      scenario_ids=await _visible_scenario_ids(principal))


@app.get("/api/runs/{run_id}")
async def api_library_run(run_id: int, principal: Principal | None = Depends(optional_principal)):
    """One saved run (turns + ending) to play in the player."""
    run = await run_recorder.library_run(run_id)
    if run is None or not _may_open_run(run, await _visible_scenario_ids(principal)):
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))
    return run


# ─────────────────────────────── Scenarios (public) ───────────────────────────────

@app.get("/api/scenarios")
async def api_list_scenarios(principal: Principal | None = Depends(optional_principal)):
    """Scenarios for the story player: published ones, plus the caller's own (marked mine)."""
    items = []
    for sc in await store.list_scenarios(include_drafts=True):
        # The super-admin's own scenarios are the official ones (no owner)
        mine = principal is not None and sc.get("owner_id") == principal.user_id
        if sc["status"] == "published" or mine:
            items.append({"id": sc["id"], "title": sc["title"], "status": sc["status"], "mine": mine,
                          "region": sc.get("region", "")})
    home = principal.region if principal else ""
    items.sort(key=lambda x: (0 if home and x["region"] == home else 1 if not x["region"] else 2, x["title"].lower()))
    return {"scenarios": items, "default": scn.DEFAULT_SCENARIO_ID, "region": home}


@app.get("/api/scenarios/{scenario_id}")
async def api_get_scenario_public(scenario_id: str, principal: Principal | None = Depends(optional_principal)):
    """Scenario info for the story player (characters, images, colors) — no prompts."""
    return scn.public_view(await _load_visible(scenario_id, principal))


@app.get("/api/images/{image_id}")
async def api_image(image_id: str):
    """An image stored in the database (uploaded from the admin panel or imported)."""
    found = await store.get_image(image_id)
    if not found:
        raise HTTPException(status_code=404, detail="Image not found")
    data, content_type = found
    return Response(content=data, media_type=content_type,
                    headers={"Cache-Control": "public, max-age=31536000, immutable"})


@app.get("/api/scenarios/{scenario_id}/images/{filename}")
def api_scenario_image(scenario_id: str, filename: str):
    """Legacy: an image file in scenarios/<id>/images/ (new uploads are stored in the database)."""
    try:
        images_dir = (scn.scenario_dir(scenario_id) / "images").resolve()
    except scn.ScenarioError as e:
        raise HTTPException(status_code=400, detail=str(e))
    path = (images_dir / filename).resolve()
    if path.parent != images_dir or not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(path)


# ─────────────────────── Kirdaar Studio (users edit their own; the super-admin edits all) ───────────────────────

ALLOWED_IMAGE_TYPES = {".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


@app.get("/api/admin/meta")
async def api_admin_meta(principal: Principal = Depends(require_user)):
    """Editor helpers: placeholders per prompt, TTS voices, colors, default settings, database status."""
    return {
        "prompts": scn.PROMPT_PLACEHOLDERS,
        "voices": scn.TTS_VOICES,
        "colors": scn.CHARACTER_COLORS,
        "default_settings": scn.DEFAULT_SETTINGS,
        "database": await db.ensure(),
        "llm_log": {"enabled": run_recorder.LLM_LOG_ENABLED, "retention_days": run_recorder.LLM_LOG_RETENTION_DAYS},
        "is_admin": principal.is_admin,
    }


@app.get("/api/admin/scenarios")
async def api_admin_list_scenarios(principal: Principal = Depends(require_user)):
    """
    The scenarios the caller edits (all of them for the super-admin, else their own) and the published
    scenarios a user may copy as a starting point ("templates").
    """
    all_items = await store.list_scenarios(include_drafts=True)
    if principal.is_admin:
        mine = all_items
    else:
        mine = [sc for sc in all_items if sc.get("owner_id") == principal.user_id]
    templates = [{"id": sc["id"], "title": sc["title"]} for sc in all_items
                 if sc["status"] == "published" and sc not in mine]
    if principal.is_admin and await db.ensure():
        emails = await accounts.emails_for([sc["owner_id"] for sc in mine if sc.get("owner_id")])
        mine = [{**sc, "owner_email": emails.get(sc.get("owner_id"), "")} for sc in mine]
    return {"scenarios": mine, "templates": templates, "default": scn.DEFAULT_SCENARIO_ID,
            "writable": store.writable()}


_background_tasks: set = set()


def _refund_later(principal: Principal, kind: str) -> None:
    """Refund in its own task: it must finish even when the viewer's disconnect cancels the stream."""
    task = asyncio.create_task(accounts.refund(principal, kind))
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)


async def _spend_cheap(request: Request, principal: Principal) -> None:
    """Quota for the cheap wizard steps: per user (clarify kind) and per IP (guests are cheap to create)."""
    accounts.throttle_ip(request, "wizard", 120, 3600)
    try:
        await accounts.spend(principal, "clarify")
    except LimitReached as e:
        raise HTTPException(status_code=429, detail=str(e))


def _brief_from(payload: dict) -> str:
    brief = str(payload.get("brief", "")).strip()
    if len(brief) < 10:
        raise HTTPException(status_code=422, detail="Describe the scene in at least one sentence.")
    return brief[:scenario_generator.MAX_BRIEF]


def _answers_from(payload: dict) -> list:
    answers = payload.get("answers") or []
    if not isinstance(answers, list):
        raise HTTPException(status_code=422, detail="answers must be a list")
    return [a for a in answers[:8] if isinstance(a, dict)]


async def _wizard_call(principal: Principal, coro):
    """Run one cheap wizard step; a failed call gives the quota unit back."""
    try:
        return await coro
    except ValueError as e:
        await accounts.refund(principal, "clarify")
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        await accounts.refund(principal, "clarify")
        print(f"[Wizard] Failed: {e!r}")
        raise HTTPException(status_code=502, detail=scenario_generator.friendly_error(e))


@app.post("/api/admin/scenarios/clarify")
async def api_admin_clarify(request: Request, payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """New with AI, step 2: 0-5 questions about what the idea leaves open. Body {brief, ui_language}."""
    brief = _brief_from(payload)
    ui_language = str(payload.get("ui_language") or request.headers.get("x-ui-lang") or "en")[:5]
    await _spend_cheap(request, principal)
    return await _wizard_call(principal, scenario_generator.clarify(brief, ui_language))


@app.post("/api/admin/scenarios/outline")
async def api_admin_outline(request: Request, payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """New with AI, step 3: the outline (title, logline, setting, cast) to approve before the expensive build.
    Body {brief, answers[{id, question, answer}], num_characters, note}."""
    brief = _brief_from(payload)
    try:
        num_characters = int(payload.get("num_characters", 4))
    except (TypeError, ValueError):
        raise HTTPException(status_code=422, detail="num_characters must be a number")
    await _spend_cheap(request, principal)
    return await _wizard_call(principal, scenario_generator.outline(
        brief, _answers_from(payload), num_characters, principal.region_name, str(payload.get("note") or "")))


@app.post("/api/admin/scenarios/outline/character")
async def api_admin_outline_character(request: Request, payload: dict = Body(...),
                                      principal: Principal = Depends(require_user)):
    """New with AI: replace one character of the outline. Body {blueprint, character_name, instruction}."""
    if not isinstance(payload.get("blueprint"), dict):
        raise HTTPException(status_code=422, detail="blueprint must be an object")
    await _spend_cheap(request, principal)
    character = await _wizard_call(principal, scenario_generator.replace_character(
        payload["blueprint"], str(payload.get("character_name") or ""), str(payload.get("instruction") or "")))
    return {"character": character}


@app.post("/api/admin/scenarios/generate")
async def api_admin_generate_scenario(payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """
    "New with AI": stream progress while the model writes a full scenario from a short idea.
    Body {brief, num_characters, blueprint?, answers?}: with `blueprint` (the outline approved in the wizard)
    the design step is skipped. Events: progress {step, message, name?, role?}, done {id, title, warnings},
    error {message}. Saved as a draft. The daily unit is given back if the build fails or is stopped.
    """
    if not await db.ensure():
        raise _http_error(store.ReadOnlyError())
    brief = _brief_from(payload)
    try:
        num_characters = int(payload.get("num_characters", 4))
    except (TypeError, ValueError):
        raise HTTPException(status_code=422, detail="num_characters must be a number")
    blueprint = payload.get("blueprint")
    if blueprint is not None:
        try:
            blueprint = scenario_generator.clean_blueprint(blueprint)  # never trust the browser's shape
        except ValueError as e:
            raise HTTPException(status_code=422, detail=f"The outline is not valid: {e}")
    answers = _answers_from(payload)
    try:
        await accounts.spend(principal, "generate")
    except LimitReached as e:
        raise HTTPException(status_code=429, detail=str(e))

    async def stream():
        delivered = False
        try:
            async for event in scenario_generator.generate_scenario(brief, num_characters, principal.region_name,
                                                                    blueprint=blueprint, answers=answers):
                if event["type"] == "done":
                    scenario = event["scenario"]
                    new_id = await store.unique_id(scenario["title"])
                    scenario.setdefault("region", principal.region)
                    await store.save_scenario(new_id, scenario, note="Generated with AI", create=True,
                                              owner_id=principal.user_id, status="draft")
                    delivered = True
                    print(f"[Generator] Saved draft scenario '{new_id}'")
                    yield f"data: {json.dumps({'type': 'done', 'id': new_id, 'title': scenario['title'], 'warnings': event['warnings']})}\n\n"
                else:
                    yield f"data: {json.dumps(event)}\n\n"
        except Exception as e:
            print(f"[Generator] Failed: {e!r}")
            yield f"data: {json.dumps({'type': 'error', 'message': scenario_generator.friendly_error(e), 'refunded': True})}\n\n"
        finally:
            if not delivered:  # failed, or the creator stopped it / closed the tab
                _refund_later(principal, "generate")

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/admin/scenarios/import")
async def api_admin_import_scenario(payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """Import a scenario exported from Kirdaar Studio (or a plain scenario.json) as a new scenario."""
    try:
        return await store.import_scenario(payload, owner_id=principal.user_id,
                                           status=None if principal.is_admin else "draft")
    except Exception as e:
        raise _http_error(e)


@app.get("/api/admin/scenarios/{scenario_id}")
async def api_admin_get_scenario(scenario_id: str, principal: Principal = Depends(require_user)):
    return await _load_owned(scenario_id, principal)


@app.put("/api/admin/scenarios/{scenario_id}")
async def api_admin_save_scenario(scenario_id: str, payload: dict = Body(...),
                                  principal: Principal = Depends(require_user)):
    current = await _load_owned(scenario_id, principal)
    try:
        return await store.save_scenario(scenario_id, payload, status=_user_status(principal, current.get("status")))
    except Exception as e:
        raise _http_error(e)


@app.post("/api/admin/scenarios")
async def api_admin_create_scenario(payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """Create a scenario by copying one the caller may see (default: the built-in scenario)."""
    new_id = str(payload.get("id", "")).strip()
    source_id = payload.get("copy_from") or scn.DEFAULT_SCENARIO_ID
    await _load_visible(source_id, principal)
    try:
        scn._check_id(new_id)
        if await store.exists(new_id):  # ids are shared by everyone: pick a free one instead of failing
            new_id = await store.unique_id(str(payload.get("title") or new_id))
        return await store.create_copy(new_id, source_id, payload.get("title"), owner_id=principal.user_id,
                                       status=None if principal.is_admin else "draft")
    except Exception as e:
        raise _http_error(e)


@app.delete("/api/admin/scenarios/{scenario_id}")
async def api_admin_delete_scenario(scenario_id: str, principal: Principal = Depends(require_user)):
    if scenario_id == scn.DEFAULT_SCENARIO_ID:
        raise HTTPException(status_code=400, detail="The default scenario cannot be deleted.")
    await _load_owned(scenario_id, principal)
    try:
        await store.delete_scenario(scenario_id)
    except Exception as e:
        raise _http_error(e)
    return {"deleted": scenario_id}


@app.get("/api/admin/scenarios/{scenario_id}/versions")
async def api_admin_versions(scenario_id: str, principal: Principal = Depends(require_user)):
    await _load_owned(scenario_id, principal)
    try:
        return {"versions": await store.list_versions(scenario_id)}
    except Exception as e:
        raise _http_error(e)


@app.get("/api/admin/scenarios/{scenario_id}/versions/{version}")
async def api_admin_version(scenario_id: str, version: int, principal: Principal = Depends(require_user)):
    await _load_owned(scenario_id, principal)
    try:
        return await store.get_version(scenario_id, version)
    except Exception as e:
        raise _http_error(e)


@app.post("/api/admin/scenarios/{scenario_id}/versions/{version}/restore")
async def api_admin_restore_version(scenario_id: str, version: int, principal: Principal = Depends(require_user)):
    current = await _load_owned(scenario_id, principal)
    try:
        return await store.restore_version(scenario_id, version, status=_user_status(principal, current.get("status")))
    except Exception as e:
        raise _http_error(e)


@app.get("/api/admin/scenarios/{scenario_id}/export")
async def api_admin_export_scenario(scenario_id: str, principal: Principal = Depends(require_user)):
    await _load_owned(scenario_id, principal)
    try:
        data = await store.export_scenario(scenario_id)
    except Exception as e:
        raise _http_error(e)
    return Response(content=json.dumps(data, ensure_ascii=False, indent=2), media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="{scenario_id}.scenario.json"'})


@app.post("/api/admin/scenarios/{scenario_id}/images")
async def api_admin_upload_image(scenario_id: str, payload: dict = Body(...),
                                 principal: Principal = Depends(require_user)):
    """Upload an image as base64 ({filename, data}); stored in the database. Returns the URL to use."""
    await _load_owned(scenario_id, principal)
    filename = str(payload.get("filename", ""))
    if Path(filename).suffix.lower() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=422, detail=msg("image_type"))
    data = str(payload.get("data", ""))
    if "," in data and data.startswith("data:"):
        data = data.split(",", 1)[1]
    try:
        raw = base64.b64decode(data, validate=True)
    except ValueError:
        raise HTTPException(status_code=422, detail="Image data is not valid base64.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=msg("image_too_big"))
    try:
        return {"url": await store.save_image(scenario_id, filename, raw)}
    except Exception as e:
        raise _http_error(e)


# ─────────────────────────────── Publishing: user asks, super-admin reviews ───────────────────────────────

@app.post("/api/admin/scenarios/{scenario_id}/submit")
async def api_admin_submit_scenario(scenario_id: str, principal: Principal = Depends(require_user)):
    """A user asks for their scenario to be published (it waits for the super-admin's review)."""
    data = await _load_owned(scenario_id, principal)
    if data.get("owner_id") is None:
        raise HTTPException(status_code=400, detail="Official scenarios are published by setting their status.")
    if data.get("status") not in ("draft", "rejected"):
        raise HTTPException(status_code=409, detail=msg("already_submitted"))
    try:
        return await store.set_status(scenario_id, "pending")
    except Exception as e:
        raise _http_error(e)


@app.post("/api/admin/scenarios/{scenario_id}/withdraw")
async def api_admin_withdraw_scenario(scenario_id: str, principal: Principal = Depends(require_user)):
    """Take a scenario back to private (cancels a pending review, or unpublishes it)."""
    data = await _load_owned(scenario_id, principal)
    if data.get("owner_id") is None:
        raise HTTPException(status_code=400, detail="Official scenarios are unpublished by setting their status.")
    try:
        return await store.set_status(scenario_id, "draft")
    except Exception as e:
        raise _http_error(e)


@app.get("/api/admin/reviews")
async def api_admin_reviews(_: Principal = Depends(require_admin)):
    """Scenarios waiting for review, oldest first, with who made them."""
    pending = [sc for sc in await store.list_scenarios(include_drafts=True) if sc["status"] == "pending"]
    emails = await accounts.emails_for([sc["owner_id"] for sc in pending if sc.get("owner_id")])
    items = []
    for sc in sorted(pending, key=lambda x: x.get("updated_at") or ""):
        data = await store.load_scenario(sc["id"])
        items.append({**sc, "owner_email": emails.get(sc.get("owner_id"), ""),
                      "description": data.get("description", ""), "characters": len(data.get("characters", []))})
    return {"reviews": items}


@app.post("/api/admin/scenarios/{scenario_id}/review")
async def api_admin_review_scenario(scenario_id: str, payload: dict = Body(...),
                                    _: Principal = Depends(require_admin)):
    """Approve (publish for everyone) or reject (back to the user, with a note) a pending scenario."""
    data = await _load_scenario_or_404(scenario_id)
    if data.get("status") != "pending":
        raise HTTPException(status_code=409, detail="This scenario is not waiting for review.")
    approve = bool(payload.get("approve"))
    note = str(payload.get("note", "")).strip()[:1000]
    if not approve and not note:
        raise HTTPException(status_code=422, detail="Reject karne ki wajah likhein, taake user use theek kar sake.")
    try:
        return await store.set_status(scenario_id, "published" if approve else "rejected", "" if approve else note)
    except Exception as e:
        raise _http_error(e)


# ─────────────────────────────── Kirdaar Studio: story runs ───────────────────────────────

async def _require_runs_db() -> None:
    if not await db.ensure():
        raise HTTPException(status_code=503, detail="The database is not connected — story runs are unavailable.")


async def _owned_run_or_404(run_id: int, principal: Principal) -> None:
    """Users may open only runs they started; the super-admin opens any."""
    if principal.is_admin:
        return
    found, user_id = await run_recorder.run_user(run_id)
    if not found or user_id != principal.user_id:
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))


@app.get("/api/admin/runs")
async def api_admin_runs(scenario: str | None = None, status: str | None = None, language: str | None = None,
                         limit: int = 50, offset: int = 0, principal: Principal = Depends(require_user)):
    """Recorded story runs, newest first (a user sees only their own)."""
    await _require_runs_db()
    return await run_recorder.list_runs(scenario, status, language, limit, offset,
                                        user_id=None if principal.is_admin else principal.user_id)


@app.get("/api/admin/runs/{run_id}")
async def api_admin_run(run_id: int, principal: Principal = Depends(require_user)):
    """One run with every recorded event, in order."""
    await _require_runs_db()
    await _owned_run_or_404(run_id, principal)
    run = await run_recorder.get_run(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))
    return run


@app.get("/api/admin/runs/{run_id}/llm-calls")
async def api_admin_run_llm_calls(run_id: int, principal: Principal = Depends(require_user)):
    """Every prompt and response of a run (kept for LLM_LOG_RETENTION_DAYS)."""
    await _require_runs_db()
    await _owned_run_or_404(run_id, principal)
    return {"calls": await run_recorder.get_llm_calls(run_id)}


@app.patch("/api/admin/runs/{run_id}")
async def api_admin_update_run(run_id: int, payload: dict = Body(...), _: Principal = Depends(require_admin)):
    """Include or exclude a run from the offline replay pool."""
    await _require_runs_db()
    if "in_replay_pool" not in payload:
        raise HTTPException(status_code=422, detail="Send {\"in_replay_pool\": true|false}")
    if not await run_recorder.set_replay_pool(run_id, bool(payload["in_replay_pool"])):
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))
    return await run_recorder.get_run(run_id)


@app.delete("/api/admin/runs/{run_id}")
async def api_admin_delete_run(run_id: int, principal: Principal = Depends(require_user)):
    await _require_runs_db()
    await _owned_run_or_404(run_id, principal)
    if not await run_recorder.delete_run(run_id):
        raise HTTPException(status_code=404, detail=msg("run_not_found", run=run_id))
    return {"deleted": run_id}

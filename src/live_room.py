"""
Audience intervention: a live "room" per streaming story.

Every live story gets a short room code. The host (the player screen) and the audience (phones that scan the
QR code and open /live/<code>) can send suggestions into it:

    shout  -> a line yelled by someone in the crowd ("The BMW was speeding, I saw it!")
    event  -> something that happens in the world ("It starts pouring rain", "A TV reporter arrives")

The audience upvotes suggestions. Before every Director turn the story graph takes the top-voted suggestion
(host suggestions go first) and weaves it into the scene: the Director narrates it, it lands in every
character's memory, and the next speaker must react to it.

Rooms live in memory (one API process). They close when the story ends and are forgotten after an hour.
"""
from __future__ import annotations

import secrets
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional

KINDS = ("shout", "event")
MAX_TEXT = 160
MAX_AUTHOR = 24
MAX_PENDING = 40
SUBMIT_COOLDOWN = 12.0      # seconds between suggestions from the same audience member
ROOM_TTL = 60 * 60          # forget rooms an hour after their last activity
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I: easy to read off a projector


class RoomError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


@dataclass
class Suggestion:
    id: int
    kind: str
    text: str
    author: str
    from_host: bool
    created: float = field(default_factory=time.time)
    voters: set = field(default_factory=set)
    applied_turn: Optional[int] = None

    def public(self, client_id: str = "") -> Dict:
        return {"id": self.id, "kind": self.kind, "text": self.text, "author": self.author,
                "fromHost": self.from_host, "votes": len(self.voters), "voted": client_id in self.voters,
                "appliedTurn": self.applied_turn}


@dataclass
class Room:
    code: str
    host_key: str
    title: str
    scenario_id: str
    characters: List[Dict]
    language: str
    status: str = "live"            # live | ended
    turn: int = 0
    last_line: Optional[Dict] = None
    suggestions: List[Suggestion] = field(default_factory=list)
    last_submit: Dict[str, float] = field(default_factory=dict)
    touched: float = field(default_factory=time.time)
    _next_id: int = 1

    # ── audience side ──
    def submit(self, kind: str, text: str, author: str, client_id: str, host: bool = False) -> Suggestion:
        if self.status != "live":
            raise RoomError("This story has ended.", 409)
        if kind not in KINDS:
            raise RoomError("kind must be shout or event")
        text = " ".join((text or "").split())[:MAX_TEXT]
        if len(text) < 3:
            raise RoomError("Write a little more.")
        author = " ".join((author or "").split())[:MAX_AUTHOR] or ("Host" if host else "Someone in the crowd")
        now = time.time()
        if not host:
            if now - self.last_submit.get(client_id, 0) < SUBMIT_COOLDOWN:
                raise RoomError("Easy! Wait a few seconds before the next one.", 429)
            if len(self.pending()) >= MAX_PENDING:
                raise RoomError("The queue is full. Vote for an idea instead.", 429)
            self.last_submit[client_id] = now
        s = Suggestion(id=self._next_id, kind=kind, text=text, author=author, from_host=host)
        s.voters.add(client_id)  # you back your own idea
        self._next_id += 1
        self.suggestions.append(s)
        self.touched = now
        return s

    def vote(self, suggestion_id: int, client_id: str) -> Suggestion:
        s = self._get(suggestion_id)
        if s.applied_turn is not None:
            raise RoomError("Already in the story.", 409)
        if client_id in s.voters:
            s.voters.discard(client_id)   # tap again to take the vote back
        else:
            s.voters.add(client_id)
        self.touched = time.time()
        return s

    def remove(self, suggestion_id: int) -> None:
        s = self._get(suggestion_id)
        if s.applied_turn is None:
            self.suggestions.remove(s)

    # ── story side ──
    def pending(self) -> List[Suggestion]:
        """Waiting suggestions, best first: host picks, then most votes, then oldest."""
        waiting = [s for s in self.suggestions if s.applied_turn is None]
        return sorted(waiting, key=lambda s: (not s.from_host, -len(s.voters), s.created))

    def take_next(self, turn: int) -> Optional[Suggestion]:
        """The suggestion that enters the story at this turn (or None)."""
        if self.status != "live":
            return None
        waiting = self.pending()
        if not waiting:
            return None
        s = waiting[0]
        s.applied_turn = turn
        self.touched = time.time()
        return s

    def on_turn(self, turn: int, speaker: str, dialogue: str) -> None:
        self.turn = turn
        self.last_line = {"speaker": speaker, "dialogue": dialogue[:240]}
        self.touched = time.time()

    def close(self) -> None:
        self.status = "ended"
        self.touched = time.time()

    def public(self, client_id: str = "") -> Dict:
        applied = sorted((s for s in self.suggestions if s.applied_turn is not None),
                         key=lambda s: s.applied_turn, reverse=True)
        return {"code": self.code, "title": self.title, "status": self.status, "turn": self.turn,
                "language": self.language, "characters": self.characters, "lastLine": self.last_line,
                "pending": [s.public(client_id) for s in self.pending()],
                "applied": [s.public(client_id) for s in applied[:10]]}

    def _get(self, suggestion_id: int) -> Suggestion:
        for s in self.suggestions:
            if s.id == suggestion_id:
                return s
        raise RoomError("Suggestion not found.", 404)


_rooms: Dict[str, Room] = {}


def _prune() -> None:
    cutoff = time.time() - ROOM_TTL
    for code in [c for c, r in _rooms.items() if r.touched < cutoff]:
        del _rooms[code]


def create(scenario: Dict, language: str) -> Room:
    _prune()
    code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
    while code in _rooms:
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
    chars = [{"name": c["name"], "label": c.get("label") or c["name"], "color": c.get("color"),
              "image": c.get("image")} for c in scenario.get("characters", [])]
    room = Room(code=code, host_key=secrets.token_urlsafe(16), title=scenario.get("title", ""),
                scenario_id=scenario.get("id", ""), characters=chars, language=language)
    _rooms[code] = room
    return room


def get(code: str) -> Room:
    room = _rooms.get((code or "").upper())
    if room is None:
        raise RoomError("No live story with that code.", 404)
    return room

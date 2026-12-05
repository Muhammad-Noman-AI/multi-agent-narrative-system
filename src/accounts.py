"""
Kirdaar Studio accounts: sign-up and login, session tokens, who is calling, daily AI limits, and the
super-admin's user dashboard.

Tokens (sent as "Authorization: Bearer <token>"):
  <expiry>.<sig>               the super-admin, from the ADMIN_PASSWORD login (same format as before)
  u.<user id>.<expiry>.<sig>   a user session (7 days)
  v.<user id>.<expiry>.<sig>   a short-lived "view" token for URLs (EventSource, <audio>): read and run only,
                               accepted only as ?token=..., never as a session

User tokens are signed with AUTH_SECRET (falls back to a key derived from ADMIN_PASSWORD). Changing it
logs every user out; changing ADMIN_PASSWORD logs the super-admin out.
"""
import base64
import hashlib
import hmac
import os
import re
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Body, Depends, Header, HTTPException, Query, Request
from sqlalchemy import func, select

from . import db
from .messages import msg
from . import languages
from .models import Character, Scenario, StoryRun, UsageEvent, User

ADMIN_TOKEN_TTL = 12 * 60 * 60
USER_TOKEN_TTL = 7 * 24 * 60 * 60
VIEW_TOKEN_TTL = 15 * 60
LAST_SEEN_EVERY = 5 * 60  # seconds between last_seen_at writes per user

# Per user, per rolling 24 hours. A negative value means no limit.
DAILY_LIMITS = {
    "generate": int(os.getenv("USER_DAILY_GENERATIONS", "3")),
    "run": int(os.getenv("USER_DAILY_RUNS", "10")),
    # Cheap "New with AI" steps (questions, outline, replace one character): generous, but not a free LLM proxy
    "clarify": int(os.getenv("USER_DAILY_CLARIFY", "40")),
}
ALLOW_SIGNUP = os.getenv("ALLOW_SIGNUP", "true").strip().lower() not in ("0", "false", "no", "off")
MIN_PASSWORD_LENGTH = 8
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@dataclass(frozen=True)
class Principal:
    """Who is calling. user_id is None for the ADMIN_PASSWORD super-admin."""
    user_id: Optional[int]
    is_admin: bool
    email: str = ""
    name: str = ""
    region: str = ""
    region_name: str = ""
    story_language: str = "english"

    def owns(self, owner_id: Optional[int]) -> bool:
        """May this caller edit something owned by owner_id (None = official)?"""
        return self.is_admin or (self.user_id is not None and owner_id == self.user_id)


SUPER_ADMIN = Principal(user_id=None, is_admin=True, name="Super admin")


class LimitReached(Exception):
    """A user hit a daily limit. The message is shown to them as-is."""


# ─────────────────────────────── passwords ───────────────────────────────

def _b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2 ** 14, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt, digest = stored.split("$")
        if algo != "scrypt":
            return False
        expected = base64.b64decode(digest)
        actual = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p),
                                dklen=len(expected))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


# ─────────────────────────────── tokens ───────────────────────────────

def _admin_password() -> str:
    password = os.getenv("ADMIN_PASSWORD", "")
    if not password:
        raise HTTPException(status_code=503, detail="Kirdaar Studio is disabled: set ADMIN_PASSWORD in .env and "
                                                    "restart the API.")
    return password


def _admin_key() -> bytes:
    return hashlib.sha256(("admin-token:" + _admin_password()).encode()).digest()


def _user_key() -> bytes:
    secret = os.getenv("AUTH_SECRET", "").strip() or "user-token:" + _admin_password()
    return hashlib.sha256(secret.encode()).digest()


def _sign(key: bytes, message: str) -> str:
    return hmac.new(key, message.encode(), hashlib.sha256).hexdigest()


def admin_token() -> Dict:
    expiry = int(time.time()) + ADMIN_TOKEN_TTL
    return {"token": f"{expiry}.{_sign(_admin_key(), str(expiry))}", "expires": expiry}


def user_token(user_id: int, kind: str = "u") -> Dict:
    expiry = int(time.time()) + (VIEW_TOKEN_TTL if kind == "v" else USER_TOKEN_TTL)
    body = f"{kind}.{user_id}.{expiry}"
    return {"token": f"{body}.{_sign(_user_key(), body)}", "expires": expiry}


_last_seen: Dict[int, float] = {}


async def _principal(token: str, from_url: bool = False) -> Principal:
    """
    Raises 401 for a bad, expired or disabled token. A token in a URL must be a short view token (URLs end up
    in logs and browser history); a view token is never accepted as a session.
    """
    parts = token.split(".")
    if (parts[0] == "v") != from_url:
        raise HTTPException(status_code=401, detail=msg("not_logged_in"))
    if len(parts) == 2:
        expiry, signature = parts
        if not expiry.isdigit() or not hmac.compare_digest(signature, _sign(_admin_key(), expiry)):
            raise HTTPException(status_code=401, detail=msg("not_logged_in"))
        if int(expiry) < time.time():
            raise HTTPException(status_code=401, detail=msg("session_expired"))
        return SUPER_ADMIN
    if len(parts) != 4 or parts[0] not in ("u", "v"):
        raise HTTPException(status_code=401, detail=msg("not_logged_in"))
    kind, user_id, expiry, signature = parts
    if not (user_id.isdigit() and expiry.isdigit()) or \
            not hmac.compare_digest(signature, _sign(_user_key(), f"{kind}.{user_id}.{expiry}")):
        raise HTTPException(status_code=401, detail=msg("not_logged_in"))
    if int(expiry) < time.time():
        raise HTTPException(status_code=401, detail=msg("session_expired"))
    if not await db.ensure():
        raise HTTPException(status_code=503, detail="The database is not connected — accounts are unavailable.")
    uid = int(user_id)
    async with db.session() as s, s.begin():
        user = await s.get(User, uid)
        if user is None or not user.is_active:
            raise HTTPException(status_code=401, detail=msg("account_disabled"))
        if time.time() - _last_seen.get(uid, 0) > LAST_SEEN_EVERY:
            user.last_seen_at = datetime.now(timezone.utc)
            _last_seen[uid] = time.time()
        return Principal(user_id=user.id, is_admin=user.is_admin, email=user.email, name=user.name,
                         region=user.region, region_name=user.region_name, story_language=user.story_language)


def _bearer(authorization: str) -> str:
    return authorization.removeprefix("Bearer ").strip()


async def optional_principal(authorization: str = Header(default=""),
                             token: str = Query(default="")) -> Optional[Principal]:
    """The caller if signed in, else None. A stale token counts as anonymous (the player keeps working)."""
    try:
        if _bearer(authorization):
            return await _principal(_bearer(authorization))
        if token:
            return await _principal(token, from_url=True)
    except HTTPException as e:
        if e.status_code != 401:
            raise
    return None


async def require_user(authorization: str = Header(default="")) -> Principal:
    if not _bearer(authorization):
        raise HTTPException(status_code=401, detail=msg("not_logged_in"))
    return await _principal(_bearer(authorization))


async def require_admin(principal: Principal = Depends(require_user)) -> Principal:
    if not principal.is_admin:
        raise HTTPException(status_code=403, detail="Only the super-admin can do this.")
    return principal


# ─────────────────────────────── daily limits ───────────────────────────────

def _since() -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=24)


async def usage(user_id: int) -> Dict:
    async with db.session() as s:
        rows = dict((await s.execute(select(UsageEvent.kind, func.count()).where(
            UsageEvent.user_id == user_id, UsageEvent.created_at >= _since()).group_by(UsageEvent.kind))).all())
    return {kind: {"used": rows.get(kind, 0), "limit": limit} for kind, limit in DAILY_LIMITS.items()}


async def spend(principal: Optional[Principal], kind: str) -> None:
    """Count one AI-costly action against a signed-in user's daily limit. Admins and anonymous players are free."""
    if principal is None or principal.is_admin or principal.user_id is None:
        return
    limit = DAILY_LIMITS[kind]
    if limit < 0 or not await db.ensure():
        return
    async with db.session() as s, s.begin():
        used = (await s.execute(select(func.count()).select_from(UsageEvent).where(
            UsageEvent.user_id == principal.user_id, UsageEvent.kind == kind,
            UsageEvent.created_at >= _since()))).scalar()
        if used >= limit:
            raise LimitReached(msg(f"limit_{kind}", limit=limit))
        s.add(UsageEvent(user_id=principal.user_id, kind=kind))


async def refund(principal: Optional[Principal], kind: str) -> None:
    """Give back the newest unit of `kind` (the action failed or was stopped before it delivered anything)."""
    if principal is None or principal.is_admin or principal.user_id is None or not await db.ensure():
        return
    async with db.session() as s, s.begin():
        newest = (await s.execute(select(UsageEvent).where(
            UsageEvent.user_id == principal.user_id, UsageEvent.kind == kind,
            UsageEvent.created_at >= _since()).order_by(UsageEvent.created_at.desc()).limit(1))).scalar()
        if newest is not None:
            await s.delete(newest)


def throttle_ip(request: Request, kind: str, limit: int, window: int) -> None:
    """Per-IP limit on top of the per-user one (guest users are cheap to create)."""
    _throttle(f"{kind}:{_client_ip(request)}", limit, window)


async def emails_for(user_ids: List[int]) -> Dict[int, str]:
    if not user_ids:
        return {}
    async with db.session() as s:
        return dict((await s.execute(select(User.id, User.email).where(User.id.in_(set(user_ids))))).all())


# ─────────────────────────────── login throttling ───────────────────────────────

_attempts: Dict[str, List[float]] = {}


def _client_ip(request: Request) -> str:
    return (request.headers.get("cf-connecting-ip") or request.headers.get("x-real-ip")
            or (request.client.host if request.client else "?"))


def _throttle(key: str, limit: int, window: int) -> None:
    now = time.time()
    recent = [t for t in _attempts.get(key, []) if now - t < window]
    if len(recent) >= limit:
        raise HTTPException(status_code=429, detail=msg("too_many_attempts"))
    recent.append(now)
    _attempts[key] = recent


# ─────────────────────────────── persona ───────────────────────────────

REGION_RE = re.compile(r"^[A-Z]{2}$")
STORY_LANGUAGES = languages.CODES


def default_story_language(region: str) -> str:
    return languages.default_for_region(region)


def _persona(payload: dict, require_region: bool) -> Dict:
    """Region (ISO country code + its name) and story language from a request body."""
    out: Dict = {}
    if "region" in payload or require_region:
        region = str(payload.get("region", "")).strip().upper()
        if not REGION_RE.match(region):
            raise HTTPException(status_code=422, detail=msg("region_required"))
        out["region"] = region
        out["region_name"] = str(payload.get("region_name", "")).strip()[:80] or region
    if "story_language" in payload or require_region:
        language = str(payload.get("story_language") or default_story_language(out.get("region", ""))).strip()
        if language not in STORY_LANGUAGES:
            raise HTTPException(status_code=422, detail=msg("bad_story_language", options=" / ".join(STORY_LANGUAGES)))
        out["story_language"] = language
    return out


# ─────────────────────────────── endpoints ───────────────────────────────

router = APIRouter()


def _user_out(user: User) -> Dict:
    return {"id": user.id, "email": user.email, "name": user.name, "is_admin": user.is_admin,
            "region": user.region, "region_name": user.region_name, "story_language": user.story_language,
            "is_active": user.is_active, "created_at": user.created_at.isoformat() if user.created_at else None,
            "last_seen_at": user.last_seen_at.isoformat() if user.last_seen_at else None}


async def _require_db() -> None:
    if not await db.ensure():
        raise HTTPException(status_code=503, detail="The database is not connected — accounts are unavailable.")


@router.post("/api/auth/signup")
async def signup(request: Request, payload: dict = Body(...)):
    if not ALLOW_SIGNUP:
        raise HTTPException(status_code=403, detail=msg("signup_closed"))
    await _require_db()
    _throttle(f"signup:{_client_ip(request)}", 30, 3600)  # a venue or office shares one IP
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))
    name = str(payload.get("name", "")).strip()[:80]
    if not EMAIL_RE.match(email) or len(email) > 254:
        raise HTTPException(status_code=422, detail=msg("bad_email"))
    if len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=422, detail=msg("short_password", n=MIN_PASSWORD_LENGTH))
    if not name:
        raise HTTPException(status_code=422, detail=msg("name_required"))
    persona = _persona(payload, require_region=True)
    async with db.session() as s, s.begin():
        if (await s.execute(select(User.id).where(User.email == email))).scalar_one_or_none() is not None:
            raise HTTPException(status_code=409, detail=msg("email_taken"))
        user = User(email=email, name=name, password_hash=hash_password(password),
                    last_seen_at=datetime.now(timezone.utc), **persona)
        s.add(user)
        await s.flush()
        out = _user_out(user)
    print(f"[Accounts] New user #{out['id']} ({email})")
    return {**user_token(out["id"]), "user": out}


@router.post("/api/auth/login")
async def login(request: Request, payload: dict = Body(...)):
    await _require_db()
    email = str(payload.get("email", "")).strip().lower()
    _throttle(f"login-ip:{_client_ip(request)}", 20, 900)
    _throttle(f"login-email:{email}", 8, 900)
    async with db.session() as s, s.begin():
        user = (await s.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if user is None or not verify_password(str(payload.get("password", "")), user.password_hash):
            raise HTTPException(status_code=401, detail=msg("wrong_login"))
        if not user.is_active:
            raise HTTPException(status_code=403, detail=msg("account_disabled"))
        user.last_seen_at = datetime.now(timezone.utc)
        out = _user_out(user)
    return {**user_token(out["id"]), "user": out}


@router.post("/api/admin/login")
def admin_login(request: Request, payload: dict = Body(...)):
    """The super-admin login with ADMIN_PASSWORD (unchanged token format)."""
    expected = _admin_password()
    _throttle(f"admin:{_client_ip(request)}", 10, 900)
    if not hmac.compare_digest(str(payload.get("password", "")).encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Wrong password")
    return admin_token()


@router.get("/api/auth/me")
async def me(principal: Principal = Depends(require_user)):
    if principal.user_id is None:
        return {"user": {"id": None, "email": "", "name": principal.name, "is_admin": True,
                         "region": "", "region_name": "", "story_language": "english"}, "usage": None}
    async with db.session() as s:
        user = await s.get(User, principal.user_id)
        out = _user_out(user)
    return {"user": out, "usage": None if principal.is_admin else await usage(principal.user_id)}


@router.patch("/api/auth/me")
async def update_me(payload: dict = Body(...), principal: Principal = Depends(require_user)):
    """Change your name, region or story language."""
    if principal.user_id is None:
        raise HTTPException(status_code=400, detail="The super-admin has no profile.")
    changes = _persona(payload, require_region=False)
    if "name" in payload:
        name = str(payload["name"]).strip()[:80]
        if not name:
            raise HTTPException(status_code=422, detail=msg("name_required"))
        changes["name"] = name
    async with db.session() as s, s.begin():
        user = await s.get(User, principal.user_id)
        for key, value in changes.items():
            setattr(user, key, value)
        out = _user_out(user)
    return {"user": out}


@router.get("/api/auth/region-hint")
def region_hint(request: Request):
    """The visitor's country as Cloudflare sees it, to pre-fill the sign-up form ("" when unknown)."""
    country = request.headers.get("cf-ipcountry", "").upper()
    return {"region": country if REGION_RE.match(country) and country not in ("XX", "T1") else ""}


@router.get("/api/auth/summary")
async def summary(principal: Principal = Depends(require_user)):
    """Numbers for the user's Kirdaar Studio dashboard."""
    await _require_db()
    if principal.user_id is None:
        raise HTTPException(status_code=400, detail="The super-admin dashboard is at /admin.")
    uid = principal.user_id
    async with db.session() as s:
        by_status = dict((await s.execute(select(Scenario.status, func.count()).where(Scenario.owner_id == uid)
                                          .group_by(Scenario.status))).all())
        characters = (await s.execute(select(func.count(Character.id)).join(Scenario, Character.scenario_id == Scenario.id)
                                      .where(Scenario.owner_id == uid))).scalar() or 0
        runs = (await s.execute(select(func.count()).select_from(StoryRun).where(StoryRun.user_id == uid))).scalar() or 0
        recent = (await s.execute(select(Scenario.id, Scenario.title, Scenario.status, Scenario.updated_at)
                                  .where(Scenario.owner_id == uid).order_by(Scenario.updated_at.desc()).limit(5))).all()
        recent_runs = (await s.execute(select(StoryRun).where(StoryRun.user_id == uid)
                                       .order_by(StoryRun.id.desc()).limit(5))).scalars().all()
    return {
        "scenarios": {"total": sum(by_status.values()), **{k: by_status.get(k, 0) for k in ("draft", "pending", "published", "rejected")}},
        "characters": characters,
        "runs": runs,
        "usage": await usage(uid),
        "recent_scenarios": [{"id": r.id, "title": r.title, "status": r.status,
                              "updated_at": r.updated_at.isoformat() if r.updated_at else None} for r in recent],
        "recent_runs": [{"id": r.id, "scenario_id": r.scenario_id, "title": r.title, "status": r.status,
                         "turn_count": r.turn_count, "language": r.language,
                         "started_at": r.started_at.isoformat() if r.started_at else None} for r in recent_runs],
    }


@router.get("/api/auth/view-token")
async def view_token(principal: Principal = Depends(require_user)):
    """A 15-minute token for URLs the browser opens itself (story stream, audio)."""
    if principal.user_id is None:
        return {"token": None}  # the super-admin sees everything published; private views use a user account
    return user_token(principal.user_id, kind="v")


# ─────────────────────────────── super-admin: users dashboard ───────────────────────────────

async def _per_user_counts(s) -> Dict[str, Dict[int, int]]:
    scenarios = dict((await s.execute(select(Scenario.owner_id, func.count()).where(Scenario.owner_id.is_not(None))
                                      .group_by(Scenario.owner_id))).all())
    characters = dict((await s.execute(select(Scenario.owner_id, func.count(Character.id))
                                       .join(Character, Character.scenario_id == Scenario.id)
                                       .where(Scenario.owner_id.is_not(None)).group_by(Scenario.owner_id))).all())
    published = dict((await s.execute(select(Scenario.owner_id, func.count())
                                      .where(Scenario.owner_id.is_not(None), Scenario.status == "published")
                                      .group_by(Scenario.owner_id))).all())
    runs = dict((await s.execute(select(StoryRun.user_id, func.count()).where(StoryRun.user_id.is_not(None))
                                 .group_by(StoryRun.user_id))).all())
    return {"scenarios": scenarios, "characters": characters, "published": published, "runs": runs}


@router.get("/api/admin/dashboard")
async def dashboard(_: Principal = Depends(require_admin)):
    await _require_db()
    now = datetime.now(timezone.utc)
    week, day = now - timedelta(days=7), now - timedelta(hours=24)

    async def count(stmt):
        return (await s.execute(stmt)).scalar() or 0

    async with db.session() as s:
        return {
            "users": {
                "total": await count(select(func.count()).select_from(User)),
                "active_7d": await count(select(func.count()).select_from(User).where(User.last_seen_at >= week)),
                "active_24h": await count(select(func.count()).select_from(User).where(User.last_seen_at >= day)),
                "new_7d": await count(select(func.count()).select_from(User).where(User.created_at >= week)),
                "disabled": await count(select(func.count()).select_from(User).where(User.is_active.is_(False))),
            },
            "content": {
                "user_scenarios": await count(select(func.count()).select_from(Scenario)
                                              .where(Scenario.owner_id.is_not(None))),
                "user_characters": await count(select(func.count(Character.id))
                                               .join(Scenario, Character.scenario_id == Scenario.id)
                                               .where(Scenario.owner_id.is_not(None))),
                "published_user_scenarios": await count(select(func.count()).select_from(Scenario).where(
                    Scenario.owner_id.is_not(None), Scenario.status == "published")),
                "pending_reviews": await count(select(func.count()).select_from(Scenario)
                                               .where(Scenario.status == "pending")),
            },
            "activity": {
                "runs_24h": await count(select(func.count()).select_from(StoryRun).where(StoryRun.started_at >= day)),
                "user_runs_7d": await count(select(func.count()).select_from(StoryRun).where(
                    StoryRun.user_id.is_not(None), StoryRun.started_at >= week)),
                "generations_24h": await count(select(func.count()).select_from(UsageEvent).where(
                    UsageEvent.kind == "generate", UsageEvent.created_at >= day)),
            },
            "limits": DAILY_LIMITS,
        }


@router.get("/api/admin/users")
async def list_users(_: Principal = Depends(require_admin)):
    await _require_db()
    async with db.session() as s:
        users = (await s.execute(select(User).order_by(User.created_at.desc()))).scalars().all()
        counts = await _per_user_counts(s)
    return {"users": [{**_user_out(u), **{k: v.get(u.id, 0) for k, v in counts.items()}} for u in users]}


@router.get("/api/admin/users/{user_id}")
async def user_detail(user_id: int, _: Principal = Depends(require_admin)):
    await _require_db()
    async with db.session() as s:
        user = await s.get(User, user_id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        chars = func.count(Character.id).label("characters")
        scenarios = (await s.execute(
            select(Scenario.id, Scenario.title, Scenario.status, Scenario.updated_at, chars)
            .outerjoin(Character, Character.scenario_id == Scenario.id)
            .where(Scenario.owner_id == user_id).group_by(Scenario.id)
            .order_by(Scenario.updated_at.desc()))).all()
        runs = (await s.execute(select(StoryRun).where(StoryRun.user_id == user_id)
                                .order_by(StoryRun.id.desc()).limit(50))).scalars().all()
        out = _user_out(user)
    return {
        "user": out,
        "usage": await usage(user_id),
        "scenarios": [{"id": r.id, "title": r.title, "status": r.status, "characters": r.characters,
                       "updated_at": r.updated_at.isoformat() if r.updated_at else None} for r in scenarios],
        "runs": [{"id": r.id, "scenario_id": r.scenario_id, "title": r.title, "status": r.status,
                  "language": r.language, "turn_count": r.turn_count,
                  "started_at": r.started_at.isoformat() if r.started_at else None} for r in runs],
    }


@router.patch("/api/admin/users/{user_id}")
async def update_user(user_id: int, payload: dict = Body(...), principal: Principal = Depends(require_admin)):
    """Enable/disable an account or make it a super-admin."""
    await _require_db()
    if principal.user_id == user_id and (payload.get("is_active") is False or payload.get("is_admin") is False):
        raise HTTPException(status_code=400, detail="You can't disable or demote your own account.")
    async with db.session() as s, s.begin():
        user = await s.get(User, user_id)
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")
        for field in ("is_active", "is_admin"):
            if field in payload:
                setattr(user, field, bool(payload[field]))
        out = _user_out(user)
    return out

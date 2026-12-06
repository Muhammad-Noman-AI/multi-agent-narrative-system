# Unscripted: Implementation Plan

Product: **Unscripted** (by Quadgentics), live AI street theatre. Users describe a situation and AI characters
play it out. Live at https://unscripted.quadgentics.com.

This file tracks what is built, what comes next, and why. Update the status boxes as work lands.

---

## Goal

Make Unscripted a **global** product. Today the site, the stories and the setting are mostly Pakistani and
Roman Urdu. That fits Pakistan well but limits everyone else. Three things are separated so each user gets
their own:

1. **Website language**: buttons, menus, landing page.
2. **Story language**: the language the characters speak.
3. **Story style and culture**: the format (visual novel, chat, webtoon…) and the setting (Karachi
   rickshaw vs. Tokyo konbini).

### Why (research summary)

- Manga and Korean webtoons are ~58% of the global comics market; Asia-Pacific is ~60% of revenue. Webtoon
  revenue: Asia ~55%, North America ~22%, Europe ~14%.
- AI character apps skew young (~52% of Character.AI users are 18–24). Top traffic: USA ~25%, India ~9%,
  Philippines ~9%. South and South-East Asia are core markets, not an afterthought.
- Local-language story apps in India (Hindi, Tamil, Telugu, Bengali) grew several-fold in 2023–2025.
  Indonesia and Brazil show demand with little local content.
- Japan and China have a long visual novel tradition. The current player is already a visual novel.

---

## Routes

| URL | Who | What |
|---|---|---|
| `/` | everyone | Landing page. Every "Try now" opens the Studio on a guest session (no sign-up). |
| `/login`, `/signup` | everyone | Removed for now: both redirect to `/studio`. Email accounts return later (see git history). |
| `/play` | everyone | Story player on an anonymous guest session (`POST /api/auth/guest`), one per browser. |
| `/studio` | everyone (guest session) | Kirdaar Studio: dashboard first, then "Meri kahaniyan" and "Stories". |
| `/admin` | super-admin only | Users dashboard, reviews, every scenario and run. |

---

## Phase 0: Launch foundation ✅ done

- [x] Landing page (3D, scroll story), Unscripted name, logo, favicon, link previews
- [x] Deployed on the VPS (Docker API on 127.0.0.1:8010, nginx, Cloudflare, Let's Encrypt)
- [x] Kirdaar Studio accounts: email + password, private stories, publish requests reviewed by the super-admin
- [x] Daily limits per user: 3 AI scenarios, 10 story runs (`USER_DAILY_GENERATIONS`, `USER_DAILY_RUNS`)
- [x] Super-admin dashboard: users, activity, stories and characters per user, enable/disable, reviews
- [x] No anonymous trial: playing a story needs an account (UI and API)
- [x] `/signup`, `/login`, `/studio` (user dashboard) and `/admin` (super-admin) split
- [x] User persona: country at sign-up (pre-filled from Cloudflare `CF-IPCountry`), default story language
      from the country, AI-made scenarios set in the user's country
- [x] Fixed leaks: other users' drafts, runs and the last story were visible to anyone

## Phase 1: Global first impression ✅ done

Goal: a visitor from anywhere understands the site in the first 5 seconds.

- [x] **Profile page** in `/studio`: change name, country, story language (API exists: `PATCH /api/auth/me`).
      Needed now: 2 users signed up before country was asked and have none.
- [x] **Website language (i18n)** for the landing page and `/signup`, `/login`: English, Roman Urdu, Hindi.
      Picked from the visitor's saved choice → browser language → country (`CF-IPCountry`: PK → Roman Urdu,
      IN → Hindi) → English, with a switcher in the header (`src/i18n/i18n.js`). The real-run dialogue on
      the landing page is shown translated in English and Hindi, and says so.
- [x] Translate the player (`/play`) and the user side of Kirdaar Studio (`/studio`: header, dashboard,
      profile, publishing status, new-story and AI dialogs, messages), with a language switcher in both.
      Strings: `src/i18n/player.js`, `src/i18n/studio.js`.
- [x] Scenario editor (Story, Characters, Prompts, Settings, History) and the Stories timeline:
      `tr("English")` with translations in `src/i18n/editor.js`; untranslated text falls back to English.
- [ ] Super-admin screens (`/admin`) stay English / Roman Urdu; translate only if other admins join.
- [x] Server messages in the user's language: the frontend sends `X-UI-Lang` (or `?ui=` on the story stream),
      `UiLanguageMiddleware` keeps it per request, and `src/messages.py` holds the user-facing messages.
      Admin and technical errors stay English.
- [ ] **Story language separate from website language**: the player and Studio show the story language
      from the user's profile; changing the website language does not change the story language.
- [ ] Landing copy per language (taglines like "Ek hadsa. Chaar kirdaar." need real translations, not
      word-for-word).

## Phase 2: Stories for every region (in progress)

- [x] **Story engine: language as a code** (`src/languages.py`). Roman Urdu and English keep their own
      per-scenario prompts; every other language reuses the English-mode prompts plus built-in rules: the
      characters speak it (dialogue and action description), the Reviewer judges it, the Director writes
      narration, twist and ending in it, and TTS picks a voice of that language with the character's gender.
      Every existing scenario runs in every language without new prompts.
- [x] Languages: Hindi (Devanagari), Spanish, Indonesian, Japanese (kanji/kana, never romaji). Default per
      country: PK Roman Urdu, IN Hindi, ID Indonesian, JP Japanese, Spanish-speaking countries Spanish.
      Checked with real model calls: Hindi and Japanese turns came back in the right script.
- [ ] A full story run in each new language (needs AI quota; check narration, twist and ending).
- [ ] **Regional scenario packs**: 2–3 official scenarios per region (Mumbai local train, Tokyo konbini,
      New York subway, Jakarta ojek, São Paulo…). Write them with "New with AI", then edit by hand.
- [x] Scenario `region` (ISO country code, empty = global), set in the Story tab of the editor; AI-made
      scenarios take the author's country. The four official scenarios are tagged PK (files and production).
      No per-scenario language tag: every scenario runs in every story language.
- [x] Player groups stories: "From your country", "Global", "More stories".

## Phase 3: Story styles

| Style | Popular in | Effort |
|---|---|---|
| Visual novel (current) | Japan, China, everywhere | built |
| Chat (messaging app look) | Character.AI-style users, US, Philippines | low: same turns |
| Audio drama (voices only) | South Asia, commuters | low: TTS exists |
| Webtoon (vertical scroll panels) | Korea, US teens, South-East Asia | medium |
| Manga / anime art | Japan, South-East Asia, anime fans | high: art per style |

- [ ] Chat mode
- [ ] Audio mode
- [ ] Webtoon mode
- [ ] Art style per scenario (manga, comic, realistic) for generated images

## Phase 4: Accounts and trust

- [ ] **Password reset** by email (needs an email service such as Resend or SMTP; reuse it for email
      verification). Today a user who forgets their password has no way back in.
- [ ] Email verification (cuts fake accounts)
- [ ] Optional: Google sign-in

## Phase 5: Running costs and reliability

- [ ] Gemini billing or OpenAI credits. The free tier allows ~20 requests per model per day; one story turn
      uses 3–4 calls, so a full story needs a paid plan. Currently stories stop after ~5 turns.
- [ ] Fewer LLM calls per turn (review every 2–3 turns, rule-based next-speaker choice)
- [ ] Cheaper fallback model (`gpt-5-mini` instead of `gpt-5`)
- [ ] Mark OpenAI "insufficient_quota" as a key problem, not a rate limit (`src/agents/base_agent.py`)
- [ ] A few completed official stories in the replay pool, so a demo never stops when the AI is down

---

## Operations

- **Deploy backend**: upload the repo (without `.env`, `frontend`, `.git`) to `/opt/unscripted`, then
  `docker build -t unscripted-api:new .`, tag the running image as `unscripted-api:prev`, and recreate the
  `unscripted-api` container (`--env-file /opt/unscripted/.env -p 127.0.0.1:8010:7860 --memory 700m`).
  Migrations run on start. Roll back by running `unscripted-api:prev`.
- **Deploy frontend**: `VITE_API_URL= npm run build` (empty = same origin), upload `dist` to
  `/var/www/unscripted.new` and swap it with `/var/www/unscripted`.
- **Server settings** (`/opt/unscripted/.env`): `ADMIN_PASSWORD`, `AUTH_SECRET`,
  `USER_DAILY_GENERATIONS`, `USER_DAILY_RUNS`. Restart the container after changes.
- **Local development** connects to the production database through `.env`; use a separate database for
  testing.

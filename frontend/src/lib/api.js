import { countryList, defaultLanguage, storyLanguageLabel } from './countries';

// Default: the API on port 8080 of whatever host served the page, so phones on the same Wi-Fi
// (opening http://<laptop-ip>:5173/live/CODE) reach it too.
export const API_BASE = import.meta.env.VITE_API_URL ?? `${window.location.protocol}//${window.location.hostname}:8080`;

// Kirdaar Studio login, shared with the player so signed-in users see their own private scenarios.
export const TOKEN_KEY = "narrative-admin-token";

export function readSession() {
  try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}

// There is no login for now: each browser starts an anonymous guest session (a user row with no password).
// Returns the token, or "" if the server could not be reached.
export async function ensureSession() {
  const existing = readSession();
  if (existing) return existing;
  try {
    const hint = await fetch(`${API_BASE}/api/auth/region-hint`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const region = hint.region || '';
    const regionName = region ? (countryList().find(([code]) => code === region)?.[1] ?? region) : '';
    const res = await fetch(`${API_BASE}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-UI-Lang': uiLanguage() },
      body: JSON.stringify(region ? { region, region_name: regionName, story_language: defaultLanguage(region) } : {}),
    });
    if (!res.ok) return '';
    const { token } = await res.json();
    localStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return '';
  }
}

// The saved session is no longer valid (expired, or the user was removed): start a fresh guest session.
export async function renewSession() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
  return ensureSession();
}

// The website language (set on <html lang> by src/i18n), sent so server messages come back in it.
export function uiLanguage() {
  const lang = document.documentElement.dataset.uiLang || 'en';
  return ['ur', 'hi'].includes(lang) ? lang : 'en';
}

export function authHeaders() {
  const token = readSession();
  return { 'X-UI-Lang': uiLanguage(), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

// EventSource can't send headers, so a signed-in user's stream URL carries a short-lived view token.
export async function withViewToken(url) {
  url = `${url}&ui=${uiLanguage()}`;
  if (!readSession()) return url;
  try {
    const res = await fetch(`${API_BASE}/api/auth/view-token`, { headers: authHeaders() });
    const token = res.ok ? (await res.json()).token : null;
    return token ? `${url}&token=${encodeURIComponent(token)}` : url;
  } catch {
    return url;
  }
}

// Images uploaded from the admin panel are served by the API ("/api/..."); others live in /public.
export function assetUrl(path) {
  if (!path) return "";
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  if (path.startsWith("/api/")) return `${API_BASE}${path}`;
  return path;
}

// Full class strings (Tailwind only generates classes it can see written out).
export const CHARACTER_COLORS = {
  amber:   { bg: "from-amber-500 to-orange-600",  text: "text-amber-900",   bubble: "bg-amber-50 border-amber-300",     swatch: "bg-amber-500" },
  blue:    { bg: "from-blue-600 to-indigo-700",   text: "text-blue-900",    bubble: "bg-blue-50 border-blue-300",       swatch: "bg-blue-600" },
  slate:   { bg: "from-slate-500 to-slate-700",   text: "text-slate-900",   bubble: "bg-slate-50 border-slate-300",     swatch: "bg-slate-500" },
  emerald: { bg: "from-emerald-500 to-teal-600",  text: "text-emerald-900", bubble: "bg-emerald-50 border-emerald-300", swatch: "bg-emerald-500" },
  rose:    { bg: "from-rose-500 to-pink-600",     text: "text-rose-900",    bubble: "bg-rose-50 border-rose-300",       swatch: "bg-rose-500" },
  violet:  { bg: "from-violet-500 to-purple-700", text: "text-violet-900",  bubble: "bg-violet-50 border-violet-300",   swatch: "bg-violet-500" },
  cyan:    { bg: "from-cyan-500 to-sky-600",      text: "text-cyan-900",    bubble: "bg-cyan-50 border-cyan-300",       swatch: "bg-cyan-500" },
  orange:  { bg: "from-orange-500 to-red-600",    text: "text-orange-900",  bubble: "bg-orange-50 border-orange-300",   swatch: "bg-orange-500" },
};

export function colorsFor(name) {
  return CHARACTER_COLORS[name] ?? CHARACTER_COLORS.slate;
}

// ── Helpers for the public site (landing, player, book, compare) ──

// GET JSON with the session headers. A rejected session is renewed once and the request retried.
export async function getJson(path, signal) {
  let res = await fetch(`${API_BASE}${path}`, { signal, headers: authHeaders() });
  if (res.status === 401 && readSession()) {
    await renewSession();
    res = await fetch(`${API_BASE}${path}`, { signal, headers: authHeaders() });
  }
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export function langLabel(language) {
  return storyLanguageLabel(language);
}

export function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

export function initialsOf(name) {
  return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

// One accent for the whole public UI. Characters are told apart by portrait and name, not colour.
export const ACCENT = '#e8336d';
export function accentFor() {
  return ACCENT;
}

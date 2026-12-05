import { useSyncExternalStore } from 'react';
import { API_BASE } from '../lib/api';

// Website language (buttons, menus, landing page). Separate from the story language in the user's profile.
// Order: the visitor's own choice → their browser language → their country (Cloudflare) → English.

export const LANGUAGES = [['en', 'English'], ['ur', 'Roman Urdu'], ['hi', 'हिन्दी']];
const KEY = 'unscripted-ui-lang';
const COUNTRY_LANGUAGE = { PK: 'ur', IN: 'hi' };

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

function fromBrowser() {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = String(tag).toLowerCase().split('-')[0];
    if (base === 'ur') return 'ur';
    if (base === 'hi') return 'hi';
  }
  return null;
}

let current = saved() || fromBrowser() || 'en';
const listeners = new Set();

// Roman Urdu is Latin script: the page says "en" so browsers and extensions don't switch it to right-to-left
// Arabic-script Urdu (missing spaces, mirrored layout). The chosen language lives in data-ui-lang.
function markPage(lang) {
  const html = document.documentElement;
  html.lang = lang === 'ur' ? 'en' : lang;
  html.dir = 'ltr';
  html.dataset.uiLang = lang;
}

function apply(lang) {
  current = lang;
  markPage(lang);
  listeners.forEach((fn) => fn());
}

export function setLanguage(lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* remembered for this visit only */ }
  apply(lang);
}

// No choice yet and the browser didn't say: guess from the visitor's country.
if (!saved() && !fromBrowser()) {
  fetch(`${API_BASE}/api/auth/region-hint`)
    .then((r) => (r.ok ? r.json() : {}))
    .then(({ region }) => { if (COUNTRY_LANGUAGE[region] && !saved()) apply(COUNTRY_LANGUAGE[region]); })
    .catch(() => {});
}
markPage(current);

export function currentLanguage() {
  return current;
}

export function useLanguage() {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => current);
}

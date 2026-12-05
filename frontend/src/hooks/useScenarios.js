import { useCallback, useEffect, useState } from 'react';
import { assetUrl, getJson } from '../lib/api';
import { SHOWCASE } from '../lib/showcase';

const CACHE = 'narrative-worlds-cache';
function loads(src) {
  if (!src) return Promise.resolve(false);
  return new Promise((done) => {
    const img = new Image();
    const t = setTimeout(() => done(false), 4000);
    img.onload = () => { clearTimeout(t); done(true); };
    img.onerror = () => { clearTimeout(t); done(false); };
    img.src = src;
  });
}
function cached() {
  try { const v = JSON.parse(localStorage.getItem(CACHE) ?? 'null'); return Array.isArray(v) && v.length ? v : null; } catch { return null; }
}

// Published scenarios with full public view (art, cast) and a saved-run count.
// status: 'loading' | 'ready'. When the server is unreachable the page still gets worlds (the last
// ones seen, else the built-in showcase) with stale: true, and keeps retrying quietly.
export function useScenarios() {
  // Show the last worlds seen at once, then refresh them in the background.
  const [state, setState] = useState(() => {
    const prev = cached();
    return prev ? { status: 'ready', scenarios: prev, stale: false } : { status: 'loading', scenarios: [] };
  });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      try {
        const list = await getJson('/api/scenarios', signal);
        // Titles first, so pickers fill in while art, cast and runs load.
        setState((prev) => (prev.scenarios.length ? prev : { status: 'ready', scenarios: list.scenarios ?? [], defaultId: list.default, stale: false }));
        const full = await Promise.all(
          (list.scenarios ?? []).map(async (sc) => {
            const [detail, runs] = await Promise.all([
              getJson(`/api/scenarios/${encodeURIComponent(sc.id)}`, signal).catch(() => null),
              getJson(`/api/runs?scenario=${encodeURIComponent(sc.id)}&limit=100`, signal).catch(() => null),
            ]);
            const saved = runs?.runs ?? [];
            return {
              ...sc,
              ...(detail ?? {}),
              runCount: runs?.total ?? saved.length,
              completedRuns: saved.filter((r) => r.complete),
              languages: [...new Set(saved.map((r) => r.language))],
            };
          }),
        );
        setState({ status: 'ready', scenarios: full, defaultId: list.default, stale: false });
        // Art the server lists but cannot serve falls back to the built-in picture for that world.
        const fixed = await Promise.all(full.map(async (w) => {
          const local = SHOWCASE.find((x) => x.id === w.id)?.background_image;
          return local && !(await loads(assetUrl(w.background_image))) ? { ...w, background_image: local } : w;
        }));
        if (signal.aborted) return;
        if (fixed.some((w, i) => w !== full[i])) setState({ status: 'ready', scenarios: fixed, defaultId: list.default, stale: false });
        try { localStorage.setItem(CACHE, JSON.stringify(fixed)); } catch { /* full or private */ }
      } catch (e) {
        if (e?.name !== 'AbortError') setState({ status: 'ready', scenarios: cached() ?? SHOWCASE, stale: true });
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  // While the server is unreachable, quietly try again so the page fills in by itself.
  useEffect(() => {
    if (!state.stale) return undefined;
    const t = setTimeout(() => setAttempt((n) => n + 1), 5000);
    return () => clearTimeout(t);
  }, [state.stale, attempt]);

  return { ...state, retry };
}

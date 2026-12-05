import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE, getJson, withViewToken } from '../lib/api';

const EMPTY = { title: null, scenario: null, turns: [], conclusion: '', runId: null, source: null, roomCode: null, hostKey: null };

// Owns the story being watched: a live/continued SSE stream, or a saved run loaded in one request.
// `onTurns({ total, previous, resumedJump })` lets the player follow new turns while streaming.
export function useStoryStream({ onTurns } = {}) {
  const [story, setStory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const esRef = useRef(null);
  const onTurnsRef = useRef(onTurns);
  useEffect(() => { onTurnsRef.current = onTurns; }, [onTurns]);

  const close = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
  }, []);

  useEffect(() => close, [close]);

  const reset = useCallback(() => {
    close();
    setStory(null);
    setLoading(false);
    setError(null);
  }, [close]);

  // url: /api/run/stream?... (new story, continue, or replay fallback served by the API).
  // EventSource cannot send headers, so the session rides along as a short-lived view token.
  const stream = useCallback(async (url, { onDone } = {}) => {
    close();
    setLoading(true);
    setError(null);
    setStory({ ...EMPTY });
    const es = new EventSource(await withViewToken(url));
    esRef.current = es;
    let draft = { ...EMPTY };
    let resumed = false;
    let jumped = false;
    const finish = () => { es.close(); if (esRef.current === es) esRef.current = null; setLoading(false); };

    es.onmessage = (ev) => {
      let data;
      try { data = JSON.parse(ev.data); } catch { return; }
      if (data.type === 'meta') {
        resumed = Boolean(data.resumed);
        draft = { ...EMPTY, title: data.title, scenario: data.scenario, runId: data.runId, source: data.source, roomCode: data.roomCode ?? null, hostKey: data.hostKey ?? null };
        setStory({ ...draft });
      } else if (data.type === 'turns' && Array.isArray(data.newTurns)) {
        const previous = draft.turns.length;
        draft = { ...draft, turns: [...draft.turns, ...data.newTurns] };
        setStory(draft);
        const resumedJump = resumed && !jumped;
        if (resumedJump) jumped = true;
        onTurnsRef.current?.({ total: draft.turns.length, previous, resumedJump });
      } else if (data.type === 'conclusion') {
        draft = { ...draft, conclusion: data.conclusion ?? '' };
        setStory(draft);
      } else if (data.type === 'done') {
        finish();
        onDone?.({ resumed, runId: data.runId ?? draft.runId });
      } else if (data.type === 'error') {
        finish();
        setError(data.message || 'The story could not be started. Please try again.');
        onDone?.({ resumed, error: true });
      }
    };
    es.onerror = () => {
      finish();
      setError('Connection lost. Progress up to the last turn is saved; open the saved runs to continue it.');
      onDone?.({ resumed, error: true });
    };
  }, [close]);

  const startNew = useCallback((scenarioId, language, opts) =>
    stream(`${API_BASE}/api/run/stream?lang=${language}&scenario=${encodeURIComponent(scenarioId ?? '')}`, opts), [stream]);

  const continueRun = useCallback((runId, opts) =>
    stream(`${API_BASE}/api/run/stream?continue_run=${runId}`, opts), [stream]);

  const loadRun = useCallback(async (runId) => {
    close();
    setLoading(true);
    setError(null);
    try {
      const data = await getJson(`/api/runs/${runId}`);
      const next = { title: data.title, scenario: data.scenario, turns: data.turns ?? [], conclusion: data.conclusion ?? '', runId: data.id, source: 'saved', scenarioId: data.scenario_id, language: data.language };
      setStory(next);
      setLoading(false);
      return next;
    } catch {
      setLoading(false);
      setError(`Run #${runId} could not be loaded.`);
      return null;
    }
  }, [close]);

  return { story, loading, error, startNew, continueRun, loadRun, reset, setError };
}

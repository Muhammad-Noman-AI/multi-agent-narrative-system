import { useEffect, useMemo, useState } from 'react';
import { accentFor, formatDate, getJson, langLabel } from '../lib/api';
import { href, navigate } from '../lib/router';
import Link from '../components/Link';
import Logo from '../components/Logo';
import { Skeleton } from '../components/ui';
import ShareBars from '../components/ShareBars';
import { turnStats } from '../lib/stats';

function useRun(id) {
  const [state, setState] = useState({ run: null, error: null, loading: Boolean(id) });
  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    getJson(`/api/runs/${id}`, controller.signal)
      .then((run) => setState({ run, error: null, loading: false }))
      .catch((e) => { if (e?.name !== 'AbortError') setState({ run: null, error: `Run #${id} could not be loaded.`, loading: false }); });
    return () => controller.abort();
  }, [id]);
  return id ? state : { run: null, error: null, loading: false };
}

function RunPicker({ label, value, runs, onChange }) {
  return (
    <label className="block">
      <span className="text-sm text-mute">{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-xl bg-night border border-white/15 px-3 py-2.5 text-sm text-bone">
        <option value="">Choose a run</option>
        {runs.map((r) => <option key={r.id} value={r.id}>Run #{r.id}, {r.turn_count} turns, {langLabel(r.language)}, {formatDate(r.started_at)}</option>)}
      </select>
    </label>
  );
}

function Column({ run, charByKey }) {
  const stats = useMemo(() => turnStats(run?.turns ?? [], charByKey), [run, charByKey]);
  if (!run) return null;
  const actions = run.turns.filter((t) => t.actionText).length;
  return (
    <div className="space-y-3">
      <p className="font-display font-bold text-xl">Run #{run.id}</p>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        {[['Turns', run.turns.length], ['Actions', actions], ['Language', langLabel(run.language)]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-night border border-white/10 p-3"><dt className="text-xs text-mute">{k}</dt><dd className="font-semibold mt-0.5">{v}</dd></div>
        ))}
      </dl>
      <ShareBars stats={stats} total={run.turns.length} />
    </div>
  );
}

function TurnCell({ turn, charByKey }) {
  if (!turn) return <div className="rounded-xl border border-dashed border-white/10 p-3 text-xs text-mute">This run ended earlier.</div>;
  const c = accentFor(charByKey[turn.character]?.color);
  return (
    <div className="rounded-xl bg-night border-l-4 p-3" style={{ borderLeftColor: c }}>
      <p className="text-sm font-semibold" style={{ color: c }}>{turn.speaker}</p>
      <p className="mt-1 text-sm text-bone/85 leading-relaxed">{turn.dialogue}</p>
      {turn.actionText && <p className="mt-1 text-xs italic text-mute">{turn.actionText}</p>}
    </div>
  );
}

export default function Compare({ params }) {
  const [info, setInfo] = useState(null);
  const [runs, setRuns] = useState([]);
  const a = useRun(params.a);
  const b = useRun(params.b);
  const scenarioId = params.scenario ?? a.run?.scenario_id ?? null;

  useEffect(() => { document.title = 'Compare runs · Unscripted'; }, []);

  useEffect(() => {
    if (!scenarioId) return undefined;
    const controller = new AbortController();
    getJson(`/api/scenarios/${encodeURIComponent(scenarioId)}`, controller.signal).then(setInfo).catch(() => {});
    getJson(`/api/runs?scenario=${encodeURIComponent(scenarioId)}&limit=100`, controller.signal).then((d) => setRuns(d.runs ?? [])).catch(() => {});
    return () => controller.abort();
  }, [scenarioId]);

  const charByKey = useMemo(() => Object.fromEntries((info?.characters ?? []).map((c) => [c.key, c])), [info]);
  const set = (key, id) => navigate(href('/compare', { scenario: scenarioId, a: params.a, b: params.b, [key]: id }));
  const rows = Math.max(a.run?.turns.length ?? 0, b.run?.turns.length ?? 0);

  return (
    <div className="min-h-svh bg-ink text-bone">
      <header className="h-16 border-b border-white/10">
        <div className="mx-auto max-w-6xl h-full px-5 md:px-8 flex items-center justify-between">
          <Logo />
          <Link to={href('/play', { scenario: scenarioId })} className="text-sm text-bone/80 hover:text-white">Back to player</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 md:px-8 py-10">
        <h1 className="font-display font-extrabold tracking-tight text-4xl md:text-5xl">Same seed, different story</h1>
        <p className="mt-3 max-w-xl text-bone/75">{info ? `Two runs of ${info.title}, side by side. Same setting, same cast, different choices.` : 'Pick two saved runs of one world and read them side by side.'}</p>

        {!scenarioId && <p className="mt-8 text-mute">Open this page from a world or a finished story so we know which runs to compare.</p>}

        {scenarioId && (
          <div className="mt-8 grid sm:grid-cols-2 gap-4">
            <RunPicker label="First run" value={params.a} runs={runs} onChange={(id) => set('a', id)} />
            <RunPicker label="Second run" value={params.b} runs={runs} onChange={(id) => set('b', id)} />
          </div>
        )}
        {scenarioId && runs.length < 2 && <p className="mt-6 text-sm text-mute">You need at least two saved runs of this world to compare. Write another story from the player.</p>}

        {(a.error || b.error) && <p role="alert" className="mt-6 text-gulabi">{a.error ?? b.error}</p>}
        {(a.loading || b.loading) && <Skeleton className="mt-8 h-64" />}

        {a.run && b.run && (
          <>
            <div className="mt-10 grid md:grid-cols-2 gap-8"><Column run={a.run} charByKey={charByKey} /><Column run={b.run} charByKey={charByKey} /></div>
            <h2 className="mt-14 font-display font-bold text-2xl">Turn by turn</h2>
            <div className="mt-4 space-y-3">
              {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="grid md:grid-cols-2 gap-3">
                  <TurnCell turn={a.run.turns[i]} charByKey={charByKey} />
                  <TurnCell turn={b.run.turns[i]} charByKey={charByKey} />
                </div>
              ))}
            </div>
            <h2 className="mt-14 font-display font-bold text-2xl">How they ended</h2>
            <div className="mt-4 grid md:grid-cols-2 gap-6">
              {[a.run, b.run].map((r) => <p key={r.id} className="font-voice italic text-lg leading-relaxed text-bone/90">{r.conclusion || 'No ending was written for this run.'}</p>)}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

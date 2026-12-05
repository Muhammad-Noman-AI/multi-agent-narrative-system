import { useEffect, useState } from 'react';
import { STORY_LANGUAGES } from '../../lib/countries';
import { formatDate, getJson, langLabel } from '../../lib/api';
import { href } from '../../lib/router';
import Link from '../../components/Link';
import { CastStack } from '../ui';
import { btnClass } from '../../lib/ui';

function SavedRuns({ scenarioId, version, onPlay, onContinue }) {
  const [runs, setRuns] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!scenarioId) return undefined;
    const controller = new AbortController();
    getJson(`/api/runs?scenario=${encodeURIComponent(scenarioId)}&limit=100`, controller.signal)
      .then((d) => { setFailed(false); setRuns(d.runs ?? []); })
      .catch((e) => { if (e?.name !== 'AbortError') setFailed(true); });
    return () => controller.abort();
  }, [scenarioId, version]);

  if (failed) return <p className="text-sm text-gulabi">Saved stories could not be loaded. Try again in a moment.</p>;
  if (runs === null) return <p className="text-sm text-mute">Loading saved stories</p>;
  if (runs.length === 0) return <p className="text-sm text-mute">No saved stories for this world yet. Every story you run is saved here.</p>;

  return (
    <ul className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
      {runs.map((run) => (
        <li key={run.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
          <div className="flex-1 min-w-40">
            <p className="text-sm font-semibold">Run #{run.id}
              <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${run.complete ? 'bg-bone/15 text-bone' : 'border border-white/15 text-mute'}`}>{run.complete ? 'Finished' : 'Unfinished'}</span>
            </p>
            <p className="text-xs text-mute mt-0.5">{run.turn_count} turns, {langLabel(run.language)}, {formatDate(run.started_at)}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onPlay(run)} className={btnClass('quiet', 'sm')}>Watch</button>
            <a href={href('/book', { run: run.id })} target="_blank" rel="noreferrer" className={btnClass('quiet', 'sm')}>Book</a>
            {run.can_continue && !run.complete && <button onClick={() => onContinue(run)} className={btnClass('primary', 'sm')}>Continue</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Lobby({ scenarioInfo, scenarioId, language, setLanguage, loading, error, version, onNew, onPlay, onContinue }) {
  const title = scenarioInfo?.title ?? '';
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="min-h-full flex items-end md:items-center">
        <div className="mx-auto w-full max-w-5xl px-5 md:px-8 py-10 grid md:grid-cols-[1.1fr_1fr] gap-8 md:gap-12">
          <div>
            <h1 className="font-display font-extrabold tracking-tight text-4xl md:text-6xl leading-[0.98]">{title}</h1>
            {scenarioInfo?.subtitle && <p className="mt-2 text-bone/70">{scenarioInfo.subtitle.trim()}</p>}
            <p className="mt-5 font-voice italic text-lg md:text-xl leading-relaxed text-bone/90 max-w-xl">{scenarioInfo?.description}</p>
            <div className="mt-6 flex items-center gap-3">
              <CastStack characters={scenarioInfo?.characters} size={44} max={6} />
              <p className="text-sm text-mute">{scenarioInfo?.characters?.map((c) => c.name).join(', ')}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-ink/85 backdrop-blur-md border border-white/10 p-5 md:p-6 space-y-6">
            <fieldset>
              <legend className="text-sm text-mute mb-2">Story language</legend>
              <div className="inline-flex flex-wrap rounded-2xl bg-white/8 p-1">
                {STORY_LANGUAGES.map(([key, label]) => (
                  <label key={key} className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-bone ${language === key ? 'bg-bone text-ink' : 'text-bone/80 hover:text-white'}`}>
                    <input type="radio" name="lang" className="sr-only" checked={language === key} onChange={() => setLanguage(key)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <button onClick={onNew} disabled={loading || !scenarioId} className={`${btnClass('primary', 'lg')} w-full`}>
                {loading ? 'Starting the story' : 'Start a new story with this cast'}
              </button>
              <p className="mt-2 text-xs text-mute">The characters write a fresh story every time. The first scene can take up to a minute.</p>
              {error && <p role="alert" className="mt-3 text-sm text-gulabi">{error}</p>}
            </div>

            <div>
              <h2 className="font-display font-bold text-lg mb-3">Saved stories</h2>
              <SavedRuns scenarioId={scenarioId} version={version} onPlay={onPlay} onContinue={onContinue} />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link to="/create" className="inline-block text-sm text-bone/70 hover:text-white underline underline-offset-4">Write your own world</Link>
              <Link to={href('/compare', { scenario: scenarioId })} className="inline-block text-sm text-bone/70 hover:text-white underline underline-offset-4">Compare two runs</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

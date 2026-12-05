import { useEffect, useState } from 'react';
import { STORY_LANGUAGES } from '../../lib/countries';
import { AnimatePresence, motion } from 'framer-motion';
import { assetUrl, formatDate, getJson, langLabel } from '../../lib/api';
import { href, navigate } from '../../lib/router';
import { btnClass } from '../../lib/ui';
import { Avatar } from '../ui';
import Art from '../Art';

// Popup content for "Start a story". Left: pick a world and a language, then start. Right: the
// chosen world on its stage (art and standing cast) and the stories already played in it.
function useRuns(id) {
  const [state, setState] = useState({ id: null, runs: [] });
  useEffect(() => {
    if (!id) return undefined;
    const c = new AbortController();
    getJson(`/api/runs?scenario=${encodeURIComponent(id)}&limit=6`, c.signal)
      .then((r) => setState({ id, runs: r.runs ?? [] }))
      .catch(() => setState({ id, runs: [] }));
    return () => c.abort();
  }, [id]);
  return state.id === id ? state.runs : null; // null while loading
}

function Figure({ character }) {
  const [failed, setFailed] = useState(false);
  if (!character?.image || failed) return null;
  return <img src={assetUrl(character.image)} alt="" onError={() => setFailed(true)} className="h-full w-full object-contain object-bottom drop-shadow-[0_10px_20px_rgb(0_0_0_/_0.6)]" />;
}

function Stage({ world }) {
  const cast = (world?.characters ?? []).slice(0, 4);
  const standing = cast.filter((c) => c.image);
  return (
    <div className="relative aspect-16/10 overflow-hidden rounded-2xl bg-dusk">
      <AnimatePresence mode="sync">
        <motion.div key={world?.id} className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <Art src={world?.background_image ? assetUrl(world.background_image) : null} className="w-full h-full object-cover" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/30 to-transparent" />
      <div aria-hidden="true" className="absolute inset-0 mix-blend-screen" style={{ background: 'radial-gradient(40% 80% at 50% 0%, rgb(255 236 214 / 0.18), transparent 70%)' }} />

      {standing.length > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-[72%] flex items-end justify-center gap-0 px-4">
          {standing.map((c, i) => (
            <motion.div key={`${world.id}-${c.key}`} className="h-full flex-1 max-w-[26%] -mx-[2%]"
              initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}>
              <Figure character={c} />
            </motion.div>
          ))}
        </div>
      )}
      {standing.length === 0 && (
        <div className="absolute left-5 bottom-5 flex -space-x-2">
          {cast.map((c) => <Avatar key={c.key} character={c} size={44} ring />)}
        </div>
      )}
    </div>
  );
}

function Runs({ world }) {
  const runs = useRuns(world?.id);
  if (runs === null) return <div className="space-y-2">{[0, 1, 2].map((n) => <div key={n} className="h-14 rounded-xl bg-white/5 animate-pulse" />)}</div>;
  if (runs.length === 0) {
    return <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-bone/70">No stories in this world yet. Yours will be the first one saved here.</p>;
  }
  return (
    <ul className="divide-y divide-white/8 rounded-xl border border-white/10">
      {runs.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">Story {r.id}<span className="text-mute font-normal">, {langLabel(r.language)}</span></p>
            <p className="text-xs text-mute">{formatDate(r.started_at)}, {r.turn_count} turns, {r.complete ? 'finished' : 'unfinished'}</p>
          </div>
          <button type="button" onClick={() => navigate(href('/play', { scenario: world.id, run: r.id }))} className={btnClass('quiet', 'sm')}>Watch</button>
          {!r.complete && r.can_continue && (
            <button type="button" onClick={() => navigate(href('/play', { scenario: world.id, continue: r.id }))} className={btnClass('ghost', 'sm')}>Continue</button>
          )}
          <a href={href('/book', { run: r.id })} target="_blank" rel="noreferrer" className={`hidden sm:inline-flex ${btnClass('ghost', 'sm')}`}>Book</a>
        </li>
      ))}
    </ul>
  );
}

export default function StartStory({ scenarios, initialId, onWrite }) {
  const [id, setId] = useState(initialId ?? scenarios[0]?.id);
  const [lang, setLang] = useState('urdu');
  const world = scenarios.find((w) => w.id === id) ?? scenarios[0];

  return (
    <div className="grid lg:grid-cols-[1fr_1.1fr] gap-8 lg:gap-10">
      <div className="min-w-0">
        <h2 id="start-title" className="font-display font-extrabold tracking-tight text-[clamp(2rem,4vw,3rem)] leading-[0.95] pr-10 lg:pr-0">
          Choose tonight’s story
        </h2>
        <p className="mt-3 text-bone/70 max-w-md">Pick a world. Its cast writes a new story the moment you press start, and no two runs end the same way.</p>

        <div role="radiogroup" aria-label="World" className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {scenarios.length === 0 && [0, 1].map((n) => <div key={n} aria-hidden="true" className="aspect-square rounded-xl bg-white/5 animate-pulse" />)}
          {scenarios.map((w) => {
            const on = w.id === world?.id;
            return (
              <button key={w.id} type="button" role="radio" aria-checked={on} onClick={() => setId(w.id)}
                className={`group relative aspect-square overflow-hidden rounded-xl border-2 text-left transition-[translate,border-color] duration-300 hover:-translate-y-0.5 ${on ? 'border-gulabi' : 'border-transparent hover:border-white/25'}`}>
                <Art src={w.background_image ? assetUrl(w.background_image) : null} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/30 to-transparent" />
                <p className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm leading-tight">{w.title}</p>
              </button>
            );
          })}
          <button type="button" onClick={onWrite}
            className="aspect-square rounded-xl border-2 border-dashed border-white/20 hover:border-gulabi/60 p-3 text-left flex flex-col justify-end transition-colors">
            <span className="font-display font-bold text-sm leading-tight">Write your own</span>
            <span className="mt-1 text-xs text-mute">Two lines is enough</span>
          </button>
        </div>

        <fieldset className="mt-6 flex items-center gap-3">
          <legend className="sr-only">Story language</legend>
          <span className="text-sm text-bone/80">Language</span>
          <div className="inline-flex flex-wrap rounded-2xl bg-white/8 p-1">
            {STORY_LANGUAGES.map(([key, label]) => (
              <label key={key} className={`cursor-pointer rounded-full px-4 h-9 inline-flex items-center text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-bone ${lang === key ? 'bg-bone text-ink' : 'text-bone/80 hover:text-white'}`}>
                <input type="radio" name="start-lang" className="sr-only" checked={lang === key} onChange={() => setLang(key)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="button" disabled={!world} onClick={() => navigate(href('/play', { scenario: world.id, lang, start: 1 }))}
          className={`mt-6 w-full sm:w-auto ${btnClass('primary', 'lg')}`}>
          Start a new story
        </button>
        <p className="mt-2 text-xs text-mute">The first scene can take up to a minute.</p>
      </div>

      <div className="min-w-0">
        <Stage world={world} />
        <div className="mt-4">
          <p className="font-display font-bold text-xl leading-tight">{world?.title}</p>
          {world?.description && <p className="mt-1 text-sm text-bone/70 line-clamp-2">{world.description}</p>}
        </div>
        <h3 className="mt-6 mb-3 font-display font-bold">Stories already played here</h3>
        <Runs world={world} />
      </div>
    </div>
  );
}

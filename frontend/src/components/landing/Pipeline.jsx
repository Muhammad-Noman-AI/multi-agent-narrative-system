import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { assetUrl, getJson } from '../../lib/api';
import Art from '../Art';
import { btnClass } from '../../lib/ui';

// "How a scene gets made", told on a real world: its art, its cast and a real line from a saved run.
// Wide screens pin the stage and scrolling walks one turn through the engine; small screens tap.
const STEPS = [
  { id: 'seed', name: 'Seed', short: 'You describe the situation',
    does: 'A place, a problem and who is there. Written by hand, or drafted by the engine from two lines.' },
  { id: 'cast', name: 'Cast', short: 'Characters with their own agenda',
    does: 'Every character gets a persona, goals and a memory. They want different things from the same moment.' },
  { id: 'director', name: 'Director', short: 'Chooses who speaks next',
    does: 'Reads the story so far, narrates the scene, picks the next speaker and keeps any one voice from taking over.' },
  { id: 'character', name: 'Character', short: 'Thinks, then speaks or acts',
    does: 'The chosen character weighs their goals and answers in their own voice. Actions change the scene.' },
  { id: 'reviewer', name: 'Reviewer', short: 'Checks every line',
    does: 'Catches lines that are out of character, illogical or repeated, and sends them back once to be rewritten.' },
  { id: 'stream', name: 'Live', short: 'You watch it happen',
    does: 'Approved turns stream to the player as they are written. Every story is saved to replay, continue, compare or download as a book.' },
];
const LOOP = [2, 3, 4];

function useWide() {
  const q = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const h = () => setOn(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return on;
}

// One real turn from a finished run of this world, so the demo uses the engine's own words.
function useSampleTurn(world) {
  const [turn, setTurn] = useState(null);
  const runId = world?.completedRuns?.[0]?.id;
  useEffect(() => {
    if (!runId) return undefined;
    const c = new AbortController();
    getJson(`/api/runs/${runId}`, c.signal)
      .then((r) => setTurn((r.turns ?? []).find((t) => t.dialogue && t.narration) ?? null))
      .catch(() => {});
    return () => c.abort();
  }, [runId]);
  return turn;
}

function firstSentence(text = '') {
  const t = text.replace(/\s+/g, ' ').trim();
  const m = t.match(/^.{30,180}?[.!?](\s|$)/);
  return m ? m[0].trim() : t.slice(0, 160);
}

function Figure({ character, className = '', style }) {
  const [failed, setFailed] = useState(false);
  if (!character?.image || failed) {
    return (
      <div className={`grid place-items-end ${className}`} style={style}>
        <span className="mb-3 grid place-items-center size-16 rounded-full bg-dusk border border-white/15 font-display font-bold text-xl">
          {(character?.name ?? '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}
        </span>
      </div>
    );
  }
  return <img src={assetUrl(character.image)} alt="" onError={() => setFailed(true)} className={`object-contain object-bottom ${className}`} style={style} />;
}

function Stage({ step, world, sample }) {
  const cast = (world?.characters ?? []).slice(0, 5);
  const speaker = cast.find((c) => c.key === sample?.character) ?? cast[0];
  const line = sample?.dialogue ?? 'Pehle meri baat suno, phir faisla karna.';
  const narration = sample?.narration ?? 'The crowd presses closer as the argument turns.';
  const art = world?.background_image ? assetUrl(world.background_image) : null;
  const s = STEPS[step].id;
  const spotX = cast.length ? ((Math.max(0, cast.indexOf(speaker)) + 0.5) / cast.length) * 100 : 50;
  const show = (ids) => ids.includes(s);

  return (
    <div className="relative aspect-4/5 sm:aspect-16/11 lg:aspect-auto lg:h-[72svh] w-full overflow-hidden rounded-3xl bg-dusk border border-white/10">
      <motion.div className="absolute inset-0" animate={{ scale: s === 'seed' ? 1.12 : 1, filter: s === 'seed' ? 'blur(10px) brightness(0.45)' : s === 'cast' ? 'blur(3px) brightness(0.55)' : 'blur(0px) brightness(0.8)' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
        <Art src={art} className="w-full h-full object-cover" />
      </motion.div>
      <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent" />

      {/* Spotlight on whoever the Director picked */}
      <motion.div aria-hidden="true" className="absolute inset-0 pointer-events-none"
        animate={{ opacity: show(['director', 'character', 'reviewer']) ? 1 : 0 }} transition={{ duration: 0.6 }}
        style={{ background: `radial-gradient(45% 70% at ${spotX}% 85%, transparent 30%, rgb(13 12 19 / 0.75) 75%)` }} />

      {/* The cast stands on the scene */}
      <div className="absolute inset-x-0 bottom-0 h-[70%] flex items-end justify-center px-2">
        {cast.map((c, i) => {
          const isSpeaker = c.key === speaker?.key;
          const visible = !show(['seed']);
          const focus = show(['director', 'character', 'reviewer', 'stream']);
          return (
            <motion.div key={c.key} className="relative h-full flex-1 max-w-[36%] -mx-[4%]"
              initial={false}
              animate={{
                y: visible ? 0 : 60,
                opacity: !visible ? 0 : focus && !isSpeaker ? 0.28 : 1,
                scale: focus && isSpeaker ? (s === 'character' ? 1.12 : 1.05) : 1,
                filter: focus && !isSpeaker ? 'grayscale(0.8)' : 'grayscale(0)',
              }}
              transition={{ duration: 0.7, delay: visible && s === 'cast' ? i * 0.08 : 0, ease: [0.22, 1, 0.36, 1] }}
              style={{ zIndex: isSpeaker ? 5 : 1, transformOrigin: 'bottom center' }}>
              <Figure character={c} className="absolute inset-0 w-full h-full" />
              <AnimatePresence>
                {s === 'cast' && (
                  <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.3 + i * 0.08 }}
                    className="absolute bottom-3 inset-x-0 text-center text-sm font-display font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{c.name}</motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Per-step overlay */}
      <div className="absolute inset-x-0 top-0 p-5 sm:p-8">
        <AnimatePresence mode="wait">
          {s === 'seed' && (
            <motion.div key="seed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-xl">
              <p className="text-sm text-bone/60">{world?.title ?? 'Your world'}</p>
              <p className="mt-3 font-voice italic text-2xl sm:text-3xl leading-snug">“{firstSentence(world?.description) || 'A crash on a busy road, and everyone has an opinion.'}”</p>
            </motion.div>
          )}
          {s === 'director' && (
            <motion.div key="dir" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="inline-flex flex-col max-w-md rounded-2xl bg-ink/80 backdrop-blur border border-white/10 p-4">
              <span className="text-xs text-mute">Director</span>
              <span className="mt-1 font-voice italic text-lg leading-snug">{narration}</span>
              <span className="mt-3 text-sm"><span className="text-mute">Next to speak:</span> <b className="font-display">{speaker?.name}</b></span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Caption: sits above the cast, like a speech card */}
      <div className="absolute inset-x-0 top-0 p-5 sm:p-8">
        <AnimatePresence mode="wait">
          {show(['character', 'reviewer', 'stream']) && (
            <motion.div key="cap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="relative max-w-lg rounded-2xl bg-ink/85 backdrop-blur border border-white/10 p-4 sm:p-5">
              <p className="font-display font-bold text-gulabi">{speaker?.name}</p>
              <p className="mt-1 text-lg leading-snug">{line}</p>
              {s === 'reviewer' && (
                <motion.span initial={{ scale: 1.6, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  className="absolute -bottom-5 right-4 rounded-md border-2 border-bone px-3 py-1 font-display font-extrabold text-bone bg-ink/90">
                  Approved
                </motion.span>
              )}
              {s === 'stream' && (
                <div className="mt-4 flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold"><span className="size-2 rounded-full bg-gulabi animate-pulse" />Live</span>
                  <span className="flex-1 flex gap-1">
                    {Array.from({ length: 14 }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < 6 ? 'bg-gulabi' : 'bg-white/15'}`} />)}
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Pipeline({ scenarios = [] }) {
  const world = useMemo(() => scenarios.find((w) => w.background_image && w.characters?.length) ?? scenarios[0], [scenarios]);
  const sample = useSampleTurn(world);
  const [active, setActive] = useState(0);
  const wide = useWide();
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!wide) return;
    const next = Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length)));
    setActive((a) => (a === next ? a : next));
  });

  const pick = (idx) => {
    setActive(idx);
    if (wide && track.current) {
      const top = track.current.offsetTop;
      const span = track.current.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + ((idx + 0.5) / STEPS.length) * span, behavior: 'smooth' });
    }
  };

  return (
    <section id="how" ref={track} className={`relative bg-ink scroll-mt-16 ${wide ? 'h-[480vh]' : 'py-20'}`}>
      <div className={wide ? 'sticky top-0 h-svh flex items-center' : ''}>
        <div className="mx-auto w-full max-w-7xl px-5 md:px-8 grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-8 lg:gap-14 items-center">
          <div>
            <h2 className="font-display font-extrabold tracking-tight text-4xl md:text-5xl leading-[0.95]">How a scene gets made</h2>
            <p className="mt-4 text-bone/70 max-w-md">One turn of {world?.title ?? 'a story'}, through the engine. The middle three steps repeat until the story earns its ending.</p>

            <ol className="mt-8 hidden lg:block border-l border-white/10">
              {STEPS.map((s, idx) => {
                const on = idx === active;
                return (
                  <li key={s.id} className="relative">
                    <span aria-hidden="true" className={`absolute -left-px top-0 bottom-0 w-0.5 transition-colors duration-300 ${on ? 'bg-gulabi' : 'bg-transparent'}`} />
                    <button onClick={() => pick(idx)} aria-current={on ? 'step' : undefined} className="w-full text-left pl-6 py-2.5">
                      <span className="flex items-baseline gap-3">
                        <span className={`font-display font-bold text-xl transition-colors ${on ? 'text-white' : 'text-bone/45 hover:text-bone/80'}`}>{s.name}</span>
                        {LOOP.includes(idx) && <span className="text-xs text-mute">repeats</span>}
                      </span>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="block overflow-hidden">
                            <span className="block pt-1.5 text-bone/75 leading-relaxed max-w-sm">{s.does}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="min-w-0">
            <Stage step={active} world={world} sample={sample} />
            {/* Small screens: step chips under the stage */}
            <div className="lg:hidden">
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Steps">
                {STEPS.map((s, idx) => (
                  <button key={s.id} role="tab" aria-selected={idx === active} onClick={() => pick(idx)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm ${idx === active ? 'bg-bone text-ink font-semibold' : 'border border-white/15 text-bone/70'}`}>
                    {s.name}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-bone/75 leading-relaxed min-h-18" aria-live="polite">{STEPS[active].does}</p>
              <button onClick={() => pick((active + 1) % STEPS.length)} className={`mt-3 ${btnClass('quiet', 'sm')}`}>
                {active === STEPS.length - 1 ? 'Watch it again' : `Next: ${STEPS[active + 1].name}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

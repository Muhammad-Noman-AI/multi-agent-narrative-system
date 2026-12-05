import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CrowdPanel, { AudienceBanner } from '../live/CrowdPanel.jsx';
import { STORY_LANGUAGES } from '../lib/countries';
import { AnimatePresence, motion } from 'framer-motion';
import { assetUrl, accentFor, getJson } from '../lib/api';
import { href, navigate } from '../lib/router';
import Link from '../components/Link';
import { useStoryStream } from '../hooks/useStoryStream';
import { useTTS } from '../hooks/useTTS';
import { useParallax } from '../lib/useParallax';
import { Avatar, Wave } from '../components/ui';
import { btnClass } from '../lib/ui';
import Timeline from '../components/player/Timeline';
import Transcript from '../components/player/Transcript';
import Backstage from '../components/player/Backstage';
import Lobby from '../components/player/Lobby';
import Waiting from '../components/player/Waiting';
import Art from '../components/Art';
import { spriteFor } from '../lib/sprites';

const SPEEDS = [1, 1.5, 2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Reveals text like a typewriter; click/tap to finish instantly.
function Typed({ text, speed }) {
  const [count, setCount] = useState(() => (reducedMotion() ? text.length : 0));
  const done = count >= text.length;
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const step = Math.max(8, 22 / speed);
    const t = setInterval(() => setCount((c) => (c >= text.length ? c : c + 1)), step);
    return () => clearInterval(t);
  }, [text, speed]);
  return (
    <p onClick={() => setCount(text.length)} className={`font-display font-medium leading-snug text-[clamp(1.15rem,2.4vw,1.75rem)] text-white ${done ? '' : 'cursor-pointer'}`} aria-hidden="true">
      {text.slice(0, count).split('\n').map((line, i, arr) => <span key={i}>{line}{i < arr.length - 1 && <><br /><br /></>}</span>)}
      {!done && <span className="inline-block w-0.5 h-[1em] bg-white ml-1 align-middle animate-blink" />}
    </p>
  );
}

function Panel({ title, onClose, children }) {
  return (
    <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.25 }}
      className="absolute z-30 inset-x-0 bottom-0 h-[62%] md:h-auto md:inset-y-0 md:left-auto md:right-0 md:w-[400px] bg-night/95 backdrop-blur-xl border-t md:border-t-0 md:border-l border-white/10 flex flex-col"
      aria-label={title}>
      <div className="flex items-center justify-between px-5 h-12 shrink-0 border-b border-white/10">
        <h2 className="font-display font-bold">{title}</h2>
        <button onClick={onClose} aria-label={`Close ${title}`} className="size-8 grid place-items-center rounded-full hover:bg-white/10">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 2l10 10M12 2L2 12" /></svg>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </motion.aside>
  );
}

const Icon = {
  prev: <path d="M10 3L5 8l5 5" />,
  next: <path d="M6 3l5 5-5 5" />,
  play: <path d="M5 3l8 5-8 5z" fill="currentColor" stroke="none" />,
  pause: <path d="M5 3v10M11 3v10" />,
  voice: <path d="M3 6h2l3-3v10l-3-3H3zM11 5.5a3.5 3.5 0 010 5" />,
};
function Ico({ name }) {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{Icon[name]}</svg>;
}

export default function Player({ params }) {
  const [scenarioId, setScenarioId] = useState(params.scenario ?? null);
  const [scenarioInfo, setScenarioInfo] = useState(null);
  const [language, setLanguage] = useState(STORY_LANGUAGES.some(([c]) => c === params.lang) ? params.lang : 'urdu');
  const [index, setIndex] = useState(-1);          // -1 intro, 0..n-1 turns, n ending
  const [panel, setPanel] = useState(null);        // 'transcript' | 'backstage' | null
  const [auto, setAuto] = useState(false);
  const [voice, setVoice] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [version, setVersion] = useState(0);
  const [narrationOpen, setNarrationOpen] = useState(false);
  const [guess, setGuess] = useState(false);     // 'Guess the next voice' game
  const [guesses, setGuesses] = useState({});     // turn index -> character key, or null when skipped
  const [filter, setFilter] = useState(null);     // transcript filter by character
  const [toast, setToast] = useState('');
  const playedRef = useRef(-2);
  const parallax = useParallax(10);

  const onTurns = useCallback(({ total, previous, resumedJump }) => {
    setIndex((i) => (resumedJump ? total - 1 : i >= 0 && i === previous - 1 ? total - 1 : i));
  }, []);
  const { story, loading, error, startNew, continueRun, loadRun, reset } = useStoryStream({ onTurns });

  const characters = useMemo(() => scenarioInfo?.characters ?? [], [scenarioInfo]);
  const charByKey = useMemo(() => Object.fromEntries(characters.map((c) => [c.key, c])), [characters]);
  const nameOf = useCallback((key) => charByKey[key]?.name ?? '', [charByKey]);
  const tts = useTTS(scenarioId, nameOf, language);

  const turns = story?.turns ?? [];
  const total = turns.length;
  const turn = index >= 0 && index < total ? turns[index] : null;
  const atEnding = total > 0 && index >= total;
  const maxIndex = loading ? total - 1 : total;
  const inLobby = !story;
  const accent = accentFor(charByKey[turn?.character]?.color);
  const pending = Boolean(guess && turn && index > 0 && guesses[index] === undefined);
  const answered = Object.entries(guesses).filter(([, g]) => typeof g === 'string');
  const correct = answered.filter(([i, g]) => turns[i]?.character === g).length;

  // ── load scenario info
  useEffect(() => {
    if (!scenarioId) return undefined;
    const controller = new AbortController();
    getJson(`/api/scenarios/${encodeURIComponent(scenarioId)}`, controller.signal).then(setScenarioInfo).catch(() => {});
    return () => controller.abort();
  }, [scenarioId]);

  // ── open a saved run from the URL (?run=)
  useEffect(() => {
    if (!params.run) return;
    loadRun(params.run).then((s) => {
      if (!s) return;
      if (s.scenarioId) setScenarioId(s.scenarioId);
      if (s.language) setLanguage(s.language);
      const t = Number(params.turn);
      setIndex(Number.isInteger(t) && t >= 1 ? Math.min(t, s.turns.length + 1) - 1 : -1);
    });
  }, [params.run, params.turn, loadRun]);

  // ── start straight away when the home page's "Start a story" sent us here (?start=1)
  const autoStartRef = useRef(false);
  useEffect(() => {
    if ((params.start !== '1' && !params.continue) || params.run || !scenarioId || autoStartRef.current) return;
    autoStartRef.current = true;
    window.history.replaceState({}, '', href('/play', { scenario: scenarioId }));
    if (params.continue) { continueRun(params.continue, { onDone: () => setVersion((v) => v + 1) }); return; }
    startNew(scenarioId, STORY_LANGUAGES.some(([c]) => c === params.lang) ? params.lang : 'urdu', { onDone: () => setVersion((v) => v + 1) });
  }, [params.start, params.continue, params.run, params.lang, scenarioId, startNew, continueRun]);

  useEffect(() => {
    document.title = scenarioInfo?.title ? `${scenarioInfo.title} · Unscripted` : 'Unscripted';
  }, [scenarioInfo]);

  const stopAll = useCallback(() => { setAuto(false); tts.stop(); }, [tts]);
  const flash = useCallback((msg) => { setToast(msg); setTimeout(() => setToast(''), 2200); }, []);

  const seek = useCallback((i) => {
    setIndex(Math.min(Math.max(i, -1), maxIndex));
    setNarrationOpen(false);
  }, [maxIndex]);

  const toLobby = () => {
    stopAll();
    reset();
    setIndex(-1);
    setPanel(null);
    setGuesses({});
    setFilter(null);
    setVersion((v) => v + 1);
    navigate(href('/play', { scenario: scenarioId }));
  };

  const onDone = useCallback(() => setVersion((v) => v + 1), []);
  const handleNew = () => { setGuesses({}); setIndex(-1); startNew(scenarioId, language, { onDone }); };
  const handleContinue = (run) => { setGuesses({}); setIndex(-1); setLanguage(run.language); continueRun(run.id, { onDone }); };
  const handlePlay = async (run) => {
    const s = await loadRun(run.id);
    if (s) { setGuesses({}); setIndex(-1); }
  };

  // ── autoplay + voice: one loop per displayed turn
  useEffect(() => {
    if (!turn || pending) return undefined;
    let cancelled = false;
    (async () => {
      const isTail = loading && index === total - 1;
      if (voice && playedRef.current !== index) {
        playedRef.current = index;
        const ok = await tts.speak(turn.dialogue, turn.character);
        if (cancelled) return;
        if (!ok && auto) await sleep((1500 + turn.dialogue.length * 35) / speed);
        else await sleep(450 / speed);
      } else if (auto && playedRef.current !== index) {
        playedRef.current = index;
        await sleep((1800 + turn.dialogue.length * 55) / speed);
      }
      if (cancelled || !auto || isTail) return;
      if (index >= total - 1 && !loading) { setIndex(total); setAuto(false); return; }
      setIndex((i) => i + 1);
    })();
    return () => { cancelled = true; if (voice) tts.stop(); };
  }, [index, auto, voice, speed, total, loading, pending]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!voice) tts.stop(); }, [voice]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── keyboard
  useEffect(() => {
    const onKey = (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.target.getAttribute?.('role') === 'slider') return;
      if (e.key === 'ArrowRight') seek(index + 1);
      else if (e.key === 'ArrowLeft') seek(index - 1);
      else if (e.key === ' ' && story && !(e.target.tagName === 'BUTTON')) { e.preventDefault(); setAuto((a) => !a); }
      else if (e.key.toLowerCase() === 'b') setPanel((p) => (p === 'backstage' ? null : 'backstage'));
      else if (e.key.toLowerCase() === 't') setPanel((p) => (p === 'transcript' ? null : 'transcript'));
      else if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [seek, index, story]);

  const share = async () => {
    const url = `${window.location.origin}${href('/play', { scenario: scenarioId, run: story?.runId, turn: index >= 0 ? index + 1 : undefined })}`;
    try { await navigator.clipboard.writeText(url); flash('Link to this moment copied'); } catch { flash(url); }
  };

  const art = scenarioInfo?.background_image ? assetUrl(scenarioInfo.background_image) : null;
  const side = Math.max(0, characters.findIndex((c) => c.key === turn?.character)) % 2 === 0 ? 'left' : 'right';
  const speaking = tts.status === 'speaking';
  const sprite = spriteFor(charByKey[turn?.character], turn);

  return (
    <div className="h-dvh flex flex-col bg-ink text-bone overflow-hidden">
      {/* top bar */}
      <header className="h-12 shrink-0 flex items-center gap-3 px-3 md:px-5 border-b border-white/10 bg-ink z-40">
        <Link to="/" className="size-8 grid place-items-center rounded-full hover:bg-white/10" aria-label="Back to home"><Ico name="prev" /></Link>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold leading-none truncate">{story?.title ?? scenarioInfo?.title ?? 'Story player'}</p>
          {scenarioInfo?.subtitle && <p className="text-xs text-mute truncate mt-0.5">{scenarioInfo.subtitle.trim()}</p>}
        </div>
        {loading && story && <span className="inline-flex items-center gap-1.5 rounded-full bg-gulabi/15 text-gulabi px-2.5 py-1 text-xs font-medium"><span className="size-1.5 rounded-full bg-gulabi animate-pulse" />Live</span>}
        {story && <button onClick={toLobby} className={btnClass('ghost', 'sm')}>Saved stories</button>}
      </header>

      {/* stage */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-night" onMouseMove={parallax.onMove}>
        <motion.div className="absolute inset-0" style={parallax.style}>
          <Art src={art} className="w-full h-full object-cover" fallbackClass="bg-linear-to-br from-dusk via-night to-ink" />
        </motion.div>
        <div className="absolute inset-0 bg-ink/55" />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-transparent" />

        {inLobby && (
          <Lobby scenarioInfo={scenarioInfo} scenarioId={scenarioId} language={language} setLanguage={setLanguage}
            loading={loading} error={error} version={version} onNew={handleNew} onPlay={handlePlay} onContinue={handleContinue} />
        )}

        {/* cast row */}
        {story && characters.length > 0 && (
          <ul className="absolute top-3 left-3 md:left-5 z-10 flex gap-2" aria-label="Cast">
            {characters.map((c) => (
              <li key={c.key}>
                <button onClick={() => { setFilter(c.key); setPanel('transcript'); }} title={`${c.name}: see their lines`} aria-label={`${c.name}: see their lines`} className="rounded-full transition-transform hover:scale-110">
                  <Avatar character={c} size={36} ring={turn?.character === c.key} className={turn && turn.character !== c.key ? 'opacity-45' : ''} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* waiting for first turn */}
        {/* Live audience: while a new story is being written, phones can join with the room code and nudge it */}
        {story?.roomCode && loading && <CrowdPanel code={story.roomCode} hostKey={story.hostKey} />}
        {turn?.audience && <AudienceBanner key={`aud-${index}`} audience={turn.audience} />}
        {story && total === 0 && loading && <Waiting scenarioInfo={scenarioInfo} seed={story.scenario || scenarioInfo?.description} />}
        {story && total === 0 && !loading && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center z-10">
            <div>
              <p role="alert" className="text-gulabi max-w-md">{error ?? 'This story has no turns.'}</p>
              <button onClick={toLobby} className={`${btnClass('quiet')} mt-4`}>Back to saved stories</button>
            </div>
          </div>
        )}

        {/* intro */}
        <AnimatePresence>
          {story && total > 0 && index === -1 && (
            <motion.div key="intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 overflow-y-auto">
              <div className="min-h-full flex items-center justify-center p-6">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs text-mute">Scene</p>
                  <p className="mt-3 font-voice italic text-xl md:text-3xl leading-relaxed text-white">{story.scenario}</p>
                  <button onClick={() => seek(0)} className={`${btnClass('primary', 'lg')} mt-8`}>Begin</button>
                  {error && <p role="alert" className="mt-4 text-sm text-gulabi">{error}</p>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* guess chooser */}
        <AnimatePresence>
          {pending && (
            <motion.div key={`guess-${index}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center p-4 bg-ink/70 backdrop-blur-sm">
              <div className="text-center max-w-xl">
                <h2 className="font-display font-extrabold text-3xl md:text-4xl tracking-tight">Who speaks next?</h2>
                <p className="mt-2 text-bone/75">Turn {index + 1}. Out-guess the Director.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-4">
                  {characters.map((c) => (
                    <button key={c.key} onClick={() => setGuesses((g) => ({ ...g, [index]: c.key }))} className="group flex flex-col items-center gap-2 rounded-2xl p-3 hover:bg-white/10 transition-colors">
                      <Avatar character={c} size={72} className="transition-transform group-hover:scale-105" />
                      <span className="text-sm font-medium">{c.name}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => setGuesses((g) => ({ ...g, [index]: null }))} className="mt-4 text-sm text-bone/60 hover:text-white underline underline-offset-4">Skip this one</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* turn: portrait + caption */}
        <AnimatePresence mode="wait">
          {turn && !pending && (
            <motion.div key={index} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
              className={`absolute inset-x-0 bottom-0 top-14 z-10 flex flex-col ${side === 'left' ? 'md:flex-row' : 'md:flex-row-reverse'} items-stretch md:items-end`}>
              <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1, duration: 0.4 }}
                className="flex-1 min-h-24 md:flex-none md:w-[34%] flex justify-center items-end px-4">
                {sprite.src
                  ? <img src={assetUrl(sprite.src)} alt={`${turn.speaker}, ${sprite.mood}`} className="max-h-full max-w-full object-contain object-bottom drop-shadow-[0_10px_30px_rgba(0,0,0,0.6)]" />
                  : <Avatar character={charByKey[turn.character] ?? { name: turn.speaker }} size={140} />}
              </motion.div>

              <div className="md:flex-1 max-h-[58%] md:max-h-full overflow-y-auto px-4 md:px-8 pb-4 md:pb-6 flex flex-col justify-end" onClick={() => setNarrationOpen(false)}>
                <div className="max-w-3xl w-full mx-auto md:mx-0">
                  {turn.narration && (
                    <div className="mb-3">
                      <p className={`font-voice italic text-bone/75 leading-relaxed ${narrationOpen ? '' : 'line-clamp-2'}`}>{turn.narration}</p>
                      {turn.narration.length > 130 && (
                        <button onClick={(e) => { e.stopPropagation(); setNarrationOpen((o) => !o); }} className="text-xs text-bone/60 hover:text-white underline underline-offset-4 mt-1">
                          {narrationOpen ? 'Show less' : 'Read more'}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mb-2">
                    <span className="size-2.5 rounded-full" style={{ background: accent }} aria-hidden="true" />
                    <span className="font-display font-bold" style={{ color: accent }}>{turn.speaker}</span>
                    {speaking && <Wave className="text-bone/70" />}
                    {typeof guesses[index] === 'string' && (
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${guesses[index] === turn.character ? 'bg-bone text-ink' : 'bg-white/10 text-bone/70'}`}>
                        {guesses[index] === turn.character ? 'You called it' : `You guessed ${charByKey[guesses[index]]?.name ?? 'someone else'}`}
                      </span>
                    )}
                  </div>
                  <Typed text={turn.dialogue} speed={speed} />
                  <p className="sr-only" aria-live="polite">{turn.speaker}: {turn.dialogue}</p>
                  {turn.actionText && <p className="mt-3 text-sm italic text-bone/60">{turn.actionText}</p>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ending */}
        <AnimatePresence>
          {atEnding && (
            <motion.div key="end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 overflow-y-auto bg-ink/60">
              <div className="min-h-full flex items-center justify-center p-6">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs text-mute">Ending</p>
                  <h2 className="mt-2 font-display font-extrabold text-3xl md:text-5xl tracking-tight">{story.title}</h2>
                  <p className="mt-5 font-voice italic text-lg md:text-2xl leading-relaxed text-bone/90">
                    {story.conclusion || 'The scene settles and the street goes back to its day.'}
                  </p>
                  {answered.length > 0 && <p className="mt-5 text-bone/80">You read the Director right {correct} of {answered.length} times.</p>}
                  <div className="mt-8 flex flex-wrap gap-3">
                    <button onClick={() => { setIndex(-1); }} className={btnClass('quiet')}>Watch again</button>
                    {story.runId && <a href={href('/book', { run: story.runId })} target="_blank" rel="noreferrer" className={btnClass('primary')}>Download as a book</a>}
                    {story.runId && <Link to={href('/compare', { scenario: scenarioId, a: story.runId })} className={btnClass('quiet')}>Compare with another run</Link>}
                    <button onClick={toLobby} className={btnClass('quiet')}>Saved stories</button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {toast && <div role="status" className="absolute z-40 top-4 left-1/2 -translate-x-1/2 rounded-full bg-bone text-ink px-4 py-2 text-sm font-medium shadow-xl">{toast}</div>}
        <AnimatePresence>
          {panel === 'transcript' && <Panel key="t" title="Transcript" onClose={() => setPanel(null)}><Transcript story={story} index={index} charByKey={charByKey} characters={characters} filter={filter} setFilter={setFilter} onSeek={seek} /></Panel>}
          {panel === 'backstage' && <Panel key="b" title="Backstage" onClose={() => setPanel(null)}><Backstage story={story} index={index} charByKey={charByKey} /></Panel>}
        </AnimatePresence>
      </div>

      {/* controls */}
      {story && total > 0 && (
        <footer className="shrink-0 bg-ink border-t border-white/10 px-3 md:px-5 pt-3 pb-3 space-y-3 z-40">
          <Timeline turns={turns} index={index} charByKey={charByKey} loading={loading} onSeek={seek} />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <button onClick={() => seek(index - 1)} disabled={index <= -1} aria-label="Previous" className={`${btnClass('quiet', 'sm')} px-2.5`}><Ico name="prev" /></button>
            <button onClick={() => seek(index + 1)} disabled={index >= maxIndex} aria-label="Next" className={`${btnClass('quiet', 'sm')} px-2.5`}><Ico name="next" /></button>
            <span className="text-xs text-mute tabular-nums w-24">{index === -1 ? 'Intro' : atEnding ? 'Ending' : `Turn ${index + 1} of ${total}${loading ? '+' : ''}`}</span>
            <button onClick={() => { if (index === -1) seek(0); setAuto((a) => !a); }} aria-pressed={auto}
              className={btnClass(auto ? 'primary' : 'quiet', 'sm')}><Ico name={auto ? 'pause' : 'play'} />{auto ? 'Pause' : 'Auto-play'}</button>
            <button onClick={() => setVoice((v) => !v)} aria-pressed={voice} className={btnClass(voice ? 'primary' : 'quiet', 'sm')}><Ico name="voice" />Voice {voice ? 'on' : 'off'}</button>
            <button onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])} aria-label={`Speed ${speed}x, change`} className={`${btnClass('quiet', 'sm')} tabular-nums`}>{speed}x</button>
            <button onClick={() => setGuess((g) => !g)} aria-pressed={guess} className={btnClass(guess ? 'primary' : 'quiet', 'sm')}>Guess{guess && answered.length > 0 ? ` ${correct}/${answered.length}` : ''}</button>
            <button onClick={share} className={btnClass('quiet', 'sm')} disabled={!story.runId}>Share moment</button>
            {story.runId && <a href={href('/book', { run: story.runId })} target="_blank" rel="noreferrer" className={btnClass('quiet', 'sm')}>Book (PDF)</a>}
            <span className="flex-1" />
            <button onClick={() => setPanel((p) => (p === 'transcript' ? null : 'transcript'))} aria-pressed={panel === 'transcript'} className={btnClass(panel === 'transcript' ? 'primary' : 'quiet', 'sm')}>Transcript</button>
            <button onClick={() => setPanel((p) => (p === 'backstage' ? null : 'backstage'))} aria-pressed={panel === 'backstage'} className={btnClass(panel === 'backstage' ? 'primary' : 'quiet', 'sm')}>Backstage</button>
          </div>
          {error && story && <p role="alert" className="text-sm text-gulabi">{error}</p>}
        </footer>
      )}
    </div>
  );
}

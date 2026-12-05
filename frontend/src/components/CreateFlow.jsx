import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { API_BASE, authHeaders, ensureSession, renewSession } from '../lib/api';
import { href, navigate } from '../lib/router';
import { btnClass } from '../lib/ui';

// Write-your-own-story: a seed goes in, the engine writes a full world (setting, cast, personas),
// then the user lands straight in the player with it. Used by the /create page and the home popup.
// Runs on the visitor's guest session (created on first visit), so no login or key is needed.

const SEEDS = [
  'Lahore ki shaadi mein khana waqt se pehle khatam ho gaya. Dulhe ka baap, caterer, dulhan ki phuppo aur photographer aamne saamne.',
  'Karachi ki ek building mein lift phans gayi: landlord, naya kirayedar, chowkidar aur ek aunty jo sab jaanti hai.',
  'A night bus to Murree breaks down in the snow. The driver, a honeymoon couple and a retired schoolteacher have one blanket.',
  'Exam hall mein light chali gayi. Invigilator, topper, ek nervous student aur principal ka beta.',
];

async function* sse(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop();
    for (const part of parts) if (part.startsWith('data: ')) yield JSON.parse(part.slice(6));
  }
}

export default function CreateFlow({ initialSeed = '', compact = false }) {
  const [brief, setBrief] = useState(initialSeed);
  const [count, setCount] = useState(4);
  const [phase, setPhase] = useState('form'); // form | writing | done
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const [made, setMade] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const Heading = compact ? 'h2' : 'h1';
  const tooShort = brief.trim().length < 10;

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setPhase('writing');
    setLog([]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await ensureSession();
      const send = () => fetch(`${API_BASE}/api/admin/scenarios/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ brief, num_characters: count }),
        signal: controller.signal,
      });
      let res = await send();
      if (res.status === 401) { await renewSession(); res = await send(); }
      if (!res.ok || !res.body) {
        const detail = await res.json().then((d) => d.detail).catch(() => '');
        throw new Error(detail || 'The engine could not start writing. Try again in a moment.');
      }
      for await (const ev of sse(res)) {
        if (ev.type === 'progress') setLog((l) => [...l, ev.message]);
        else if (ev.type === 'error') throw new Error(ev.message);
        else if (ev.type === 'done') { setMade(ev); setPhase('done'); return; }
      }
      throw new Error('The connection closed before the story was finished.');
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message);
      setPhase('form');
    }
  };

  return (
    <AnimatePresence mode="wait">
      {phase === 'form' && (
        <motion.form key="form" onSubmit={create} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Heading id="create-title" className={`font-display font-extrabold tracking-tight ${compact ? 'text-[clamp(2rem,4vw,3rem)]' : 'text-[clamp(2.4rem,5vw,4rem)]'} leading-[0.95]`}>
            What happens in your story?
          </Heading>
          <p className="mt-4 text-bone/70 max-w-xl text-lg">
            One or two lines is enough: a place, a problem, who is there. The engine writes the world and the cast, then they play it out.
          </p>

          <label htmlFor="seed" className="sr-only">Your story seed</label>
          <textarea
            id="seed" value={brief} onChange={(e) => setBrief(e.target.value)} rows={5} maxLength={1200}
            placeholder="Karachi ki ek building mein lift phans gayi..."
            className="mt-8 w-full rounded-2xl bg-night border border-white/10 focus:border-gulabi/60 outline-none p-5 font-voice text-xl leading-relaxed placeholder:text-bone/30 resize-y"
          />
          <div className="mt-2 flex justify-between text-xs text-mute">
            <span>{tooShort ? 'A few more words' : 'Good seed'}</span>
            <span>{brief.length}/1200</span>
          </div>

          <p className="mt-6 text-sm text-mute">Or start from one of these</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {SEEDS.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => setBrief(s)}
                  className="text-left text-sm rounded-full border border-white/10 hover:border-gulabi/50 hover:bg-white/5 px-3.5 py-1.5 max-w-[22rem] truncate">
                  {s}
                </button>
              </li>
            ))}
          </ul>

          <fieldset className="mt-8 flex items-center gap-4">
            <legend className="sr-only">Cast size</legend>
            <span className="text-sm text-bone/80">Characters</span>
            <div className="flex rounded-full border border-white/10 overflow-hidden">
              {[2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="button" onClick={() => setCount(n)} aria-pressed={count === n}
                  className={`w-10 h-10 text-sm ${count === n ? 'bg-bone text-ink font-semibold' : 'hover:bg-white/5'}`}>{n}</button>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert" className="mt-6 text-sm text-gulabi">{error}</p>}

          <button type="submit" disabled={tooShort} className={`mt-8 ${btnClass('primary', 'lg')} disabled:opacity-40`}>
            Write my story
          </button>
        </motion.form>
      )}

      {phase === 'writing' && (
        <motion.div key="writing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-live="polite">
          <p className="text-sm text-mute">Writing your world, about a minute</p>
          <blockquote className="mt-4 font-voice italic text-2xl leading-snug text-bone/90 max-w-xl">“{brief.trim()}”</blockquote>
          <ol className="mt-10 space-y-3 border-l border-white/10 pl-6">
            {(log.length ? log : ['Reading your seed']).map((m, i, all) => (
              <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
                className={`relative ${i === all.length - 1 ? 'text-bone' : 'text-bone/45'}`}>
                <span className={`absolute -left-[1.85rem] top-2 size-2.5 rounded-full ${i === all.length - 1 ? 'bg-gulabi animate-pulse' : 'bg-white/25'}`} />
                {m}
              </motion.li>
            ))}
          </ol>
          <button type="button" onClick={() => { abortRef.current?.abort(); setPhase('form'); }} className={`mt-10 ${btnClass('ghost', 'sm')}`}>
            Stop
          </button>
        </motion.div>
      )}

      {phase === 'done' && made && (
        <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <p className="text-sm text-mute">Your world is ready</p>
          <Heading id="create-title" className={`mt-3 font-display font-extrabold tracking-tight ${compact ? 'text-[clamp(2rem,4vw,3rem)]' : 'text-[clamp(2.4rem,5vw,4rem)]'} leading-[0.95]`}>{made.title}</Heading>
          <p className="mt-4 text-bone/70 max-w-lg">{count} characters are waiting. Press play and watch them live it, or open the studio to add art and voices first.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={() => navigate(href('/play', { scenario: made.id }))} className={btnClass('primary', 'lg')}>Play it now</button>
            <a href="/studio" className={btnClass('quiet', 'lg')}>Add art and voices</a>
            <button onClick={() => { setMade(null); setBrief(''); setPhase('form'); }} className={btnClass('ghost', 'lg')}>Write another</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

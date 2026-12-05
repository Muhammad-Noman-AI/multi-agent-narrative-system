import { useEffect, useMemo, useState } from 'react';
import { assetUrl, formatDate, getJson, langLabel } from '../lib/api';
import { turnStats } from '../lib/stats';
import { href } from '../lib/router';
import Link from '../components/Link';
import { btnClass } from '../lib/ui';

// A saved (or still running) story as an illustrated book. On screen it reads like an ebook;
// "Download PDF" prints it as A5 pages (Save as PDF) using the print styles in index.css.
const CHAPTER = 5;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function Portrait({ character, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  const cls = size === 'lg' ? 'size-40' : size === 'sm' ? 'size-11' : 'size-16';
  if (character?.image && !failed) {
    return <img src={assetUrl(character.image)} alt="" onError={() => setFailed(true)} className={`${cls} rounded-full object-cover object-top bg-[#e9e1d3] shrink-0`} />;
  }
  const initials = (character?.name ?? '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  return <span className={`${cls} rounded-full bg-[#2a2433] text-[#f4efe6] font-display font-bold grid place-items-center shrink-0`}>{initials}</span>;
}

export default function Book({ params }) {
  const [run, setRun] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!params.run) return undefined;
    const c = new AbortController();
    getJson(`/api/runs/${params.run}`, c.signal)
      .then((r) => {
        setRun(r);
        return getJson(`/api/scenarios/${encodeURIComponent(r.scenario_id)}`, c.signal).then(setInfo).catch(() => {});
      })
      .catch((e) => { if (e?.name !== 'AbortError') setError('This story could not be found.'); });
    return () => c.abort();
  }, [params.run]);

  useEffect(() => { if (run) document.title = `${run.title} (Run ${run.id}) · Unscripted`; }, [run]);

  const charByKey = useMemo(() => Object.fromEntries((info?.characters ?? []).map((c) => [c.key, c])), [info]);
  const chapters = useMemo(() => {
    const t = run?.turns ?? [];
    const out = [];
    for (let i = 0; i < t.length; i += CHAPTER) out.push(t.slice(i, i + CHAPTER).map((turn, n) => ({ turn, n: i + n })));
    return out;
  }, [run]);
  const stats = useMemo(() => turnStats(run?.turns ?? [], charByKey), [run, charByKey]);

  if (!params.run) return <Shell><p className="text-bone/80">Open a book from a story in the player.</p></Shell>;
  if (error) return <Shell><p className="text-bone/80">{error}</p></Shell>;
  if (!run) return <Shell><p className="text-bone/60">Binding the book</p></Shell>;

  const art = info?.background_image ? assetUrl(info.background_image) : null;
  const lead = (turns) => {
    const count = {};
    turns.forEach(({ turn }) => { count[turn.character] = (count[turn.character] ?? 0) + 1; });
    const key = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return charByKey[key] ?? { name: turns[0]?.turn.speaker };
  };
  const unfinished = !run.complete;

  return (
    <div className="book-root min-h-svh bg-ink text-bone">
      <header className="no-print sticky top-0 z-20 bg-ink/90 backdrop-blur border-b border-white/10">
        <div className="mx-auto max-w-5xl h-14 px-5 flex items-center gap-3">
          <Link to={href('/play', { scenario: run.scenario_id, run: run.id })} className="text-sm text-bone/80 hover:text-white">Back to the story</Link>
          <span className="flex-1" />
          <span className="hidden sm:block text-sm text-mute">{run.turns.length} turns{unfinished ? ', still being written' : ''}</span>
          <button onClick={() => window.print()} className={btnClass('primary', 'sm')}>Download PDF</button>
        </div>
      </header>

      <main className="book mx-auto py-10 px-4 flex flex-col items-center gap-10">
        {/* Cover */}
        <section className="page page-cover relative overflow-hidden text-[#f4efe6]">
          {art ? <img src={art} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <div className="absolute inset-0 bg-[#2a2433]" />}
          <div className="absolute inset-0 bg-linear-to-t from-[#120f18] via-[#120f18]/50 to-transparent" />
          <div className="relative h-full flex flex-col justify-end p-[9%]">
            <p className="font-voice italic text-lg opacity-85">{info?.subtitle?.trim()}</p>
            <h1 className="mt-2 font-display font-extrabold tracking-tight leading-[0.95] text-[2.9rem]">{run.title}</h1>
            <div className="mt-6 h-0.5 w-16 bg-[#e8336d]" />
            <p className="mt-5 text-sm opacity-85">Played by {stats.map((s) => s.name).join(', ')}</p>
            <p className="mt-1 text-xs opacity-70">{langLabel(run.language)}, {formatDate(run.started_at)}, run {run.id}</p>
          </div>
        </section>

        {/* Cast */}
        <section className="page paper">
          <h2 className="font-display font-extrabold text-3xl tracking-tight">The cast</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8">
            {(info?.characters ?? []).map((c) => (
              <li key={c.key} className="flex flex-col items-center text-center">
                <Portrait character={c} size="lg" />
                <p className="mt-3 font-display font-bold text-lg">{c.name}</p>
                <p className="text-sm text-[#6b6275]">{(c.label ?? '').replace(c.name, '').replace(/[()]/g, '').trim()}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Setting */}
        <section className="page paper overflow-hidden">
          {art && (
            <figure className="-mx-[14mm] -mt-[16mm] mb-8 print:mx-0 print:mt-0">
              <img src={art} alt="" className="w-full h-[78mm] object-cover" />
            </figure>
          )}
          <h2 className="font-display font-extrabold text-3xl tracking-tight">The scene</h2>
          <p className="mt-6 font-voice text-[1.2rem] leading-[1.75] first-letter:float-left first-letter:font-display first-letter:font-extrabold first-letter:text-6xl first-letter:leading-[0.85] first-letter:mr-2 first-letter:text-[#e8336d]">
            {run.scenario}
          </p>
        </section>

        {/* Chapters */}
        {chapters.map((turns, ci) => {
          const who = lead(turns);
          return (
            <section key={ci} className="page paper flow">
              <div className="chapter-head flex items-center gap-4 mb-8">
                <Portrait character={who} />
                <div>
                  <p className="text-xs text-[#6b6275]">Chapter {ROMAN[ci] ?? ci + 1}, turns {turns[0].n + 1} to {turns[turns.length - 1].n + 1}</p>
                  <h2 className="font-display font-extrabold text-2xl tracking-tight leading-tight">{chapterTitle(turns)}</h2>
                </div>
              </div>
              {turns.map(({ turn, n }) => (
                <article key={n} className="turn mb-7">
                  {turn.narration && turn.narration !== run.turns[n - 1]?.narration && <p className="font-voice italic text-[1.02rem] leading-[1.7] text-[#4a4252] mb-3">{turn.narration}</p>}
                  <div className="flex gap-3">
                    <Portrait character={charByKey[turn.character] ?? { name: turn.speaker }} size="sm" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-[#b81f52]">{turn.speaker}</p>
                      <p className="text-[1.05rem] leading-[1.65]">{turn.dialogue}</p>
                      {turn.actionText && <p className="mt-1.5 text-sm italic text-[#6b6275]">{turn.actionText}</p>}
                    </div>
                  </div>
                </article>
              ))}
            </section>
          );
        })}

        {/* Ending */}
        <section className="page paper">
          <h2 className="font-display font-extrabold text-3xl tracking-tight">{unfinished ? 'To be continued' : 'The end'}</h2>
          <p className="mt-8 font-voice italic text-[1.2rem] leading-[1.75]">
            {run.conclusion || (unfinished ? 'This story is still being written. Continue it in the player and download the book again.' : 'The scene settles and the day goes on.')}
          </p>
          <div className="mt-12">
            <h3 className="font-display font-bold text-lg">Who spoke</h3>
            <ul className="mt-4 space-y-3">
              {stats.map((s) => (
                <li key={s.key}>
                  <div className="flex justify-between text-sm"><span>{s.name}</span><span className="text-[#6b6275]">{s.count} turns, {s.words} words</span></div>
                  <div className="mt-1 h-1.5 bg-[#e9e1d3] rounded-full"><div className="h-full bg-[#e8336d] rounded-full" style={{ width: `${(s.count / run.turns.length) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-12 text-xs text-[#6b6275]">Written turn by turn by an AI Director, its cast and a Reviewer. Unscripted.</p>
        </section>
      </main>
    </div>
  );
}

// Chapter title: the opening words of the chapter's first line, like a pulled quote.
function chapterTitle(turns) {
  const line = (turns.find(({ turn }) => turn.dialogue)?.turn.dialogue ?? '').split(/[.!?،]/)[0].trim();
  const words = line.split(/\s+/);
  return words.length > 7 ? `“${words.slice(0, 7).join(' ')}…”` : `“${line}”`;
}

function Shell({ children }) {
  return <div className="min-h-svh grid place-items-center bg-ink p-6 text-center">{children}</div>;
}

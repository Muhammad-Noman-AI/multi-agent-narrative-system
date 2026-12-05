import { useState } from 'react';
import { useDialogs } from '../../lib/dialogs';
import { btnClass } from '../../lib/ui';

const SPARKS = [
  'Shaadi mein biryani khatam ho gayi, baraat abhi aa rahi hai',
  'Lift mein phanse chaar padosi, aur ek ke paas bijli ka bill hai',
  'A night bus breaks down on the way to Murree',
];

// The landing's call to write: a real seed box that carries the text into /create.
export default function Studio() {
  const [seed, setSeed] = useState('');
  const { openCreate } = useDialogs();
  const go = (e) => { e.preventDefault(); openCreate(seed.trim()); };

  return (
    <section id="studio" className="relative scroll-mt-16 overflow-hidden border-y border-white/5 bg-night">
      <img src="/art/studio-wall.jpg" alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.display = 'none'; }}
        className="absolute inset-0 w-full h-full object-cover opacity-25" />
      <div className="absolute inset-0 bg-linear-to-b from-night via-night/80 to-night" />

      <div className="relative mx-auto max-w-4xl px-5 md:px-8 py-28 text-center">
        <h2 className="font-display font-extrabold tracking-tight text-[clamp(2.4rem,6vw,4.5rem)] leading-[0.95]">Your story next.</h2>
        <p className="mt-5 text-lg text-bone/75 max-w-xl mx-auto">
          Write a place, a problem and who is there. The engine builds the world and its cast in about a minute, then you watch them play it.
        </p>

        <form onSubmit={go} className="mt-10 mx-auto max-w-2xl flex flex-col sm:flex-row gap-3 rounded-2xl sm:rounded-full bg-ink/80 border border-white/10 p-2 focus-within:border-gulabi/60">
          <label htmlFor="studio-seed" className="sr-only">Your story seed</label>
          <input id="studio-seed" value={seed} onChange={(e) => setSeed(e.target.value)}
            placeholder="Exam hall mein light chali gayi..."
            className="flex-1 bg-transparent outline-none px-4 h-12 font-voice italic text-lg placeholder:text-bone/35" />
          <button type="submit" className={btnClass('primary', 'lg')}>Write it</button>
        </form>

        <ul className="mt-5 flex flex-wrap justify-center gap-2">
          {SPARKS.map((s) => (
            <li key={s}>
              <button type="button" onClick={() => setSeed(s)} className="text-sm text-bone/65 hover:text-white rounded-full border border-white/10 hover:border-white/25 px-3.5 py-1.5">
                {s}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-mute">
          Want to fine-tune personas, voices and portraits? <a href="/studio" className="underline underline-offset-4 hover:text-bone">Open the full studio</a>.
        </p>
      </div>
    </section>
  );
}

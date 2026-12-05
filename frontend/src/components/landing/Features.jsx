const FEATURES = [
  ['Any scenario', 'Stories are data, not code. A new cast and setting needs no new build.'],
  ['Two languages', 'Roman Urdu or English per run, with character-specific speech styles.'],
  ['Character voices', 'Every character has their own text-to-speech voice, pitch and pace.'],
  ['Saved runs', 'Each story is recorded turn by turn. Replay it, or continue an unfinished one.'],
  ['Instant replay', 'When the AI is busy or out of quota, a saved story plays instead of an error.'],
  ['Version history', 'Every edit to a world is kept and can be restored.'],
  ['Run recorder', 'The Director’s choices, reviews, retries and model calls are logged for inspection.'],
  ['Compare runs', 'Same seed, different story: read two runs side by side.'],
];

export default function Features() {
  return (
    <section className="bg-night border-t border-white/8 py-24">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <h2 className="font-display font-extrabold tracking-tight text-4xl md:text-5xl leading-tight max-w-2xl">Built to be run, not just shown</h2>
        <dl className="mt-12 grid md:grid-cols-2 gap-x-16">
          {FEATURES.map(([t, d]) => (
            <div key={t} className="border-t border-white/10 py-5 grid grid-cols-[9.5rem_1fr] gap-4">
              <dt className="font-display font-bold">{t}</dt>
              <dd className="text-bone/75 leading-relaxed">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

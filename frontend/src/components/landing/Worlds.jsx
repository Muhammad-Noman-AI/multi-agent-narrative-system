import { assetUrl, langLabel } from '../../lib/api';
import { href } from '../../lib/router';
import Link from '../../components/Link';
import { CastStack, Skeleton } from '../ui';
import { btnClass } from '../../lib/ui';
import Art from '../Art';
import { useDialogs } from '../../lib/dialogs';

function Poster({ world }) {
  const { openStart } = useDialogs();
  const art = world.background_image ? assetUrl(world.background_image) : null;
  const watch = world.completedRuns?.[0];
  return (
    <article className="group relative flex flex-col min-w-[78%] snap-start sm:min-w-0 overflow-hidden rounded-2xl bg-night border border-white/8 transition-[translate,border-color] duration-300 hover:-translate-y-0.5 hover:border-white/20">
      <Link to={href('/play', { scenario: world.id })} className="relative block aspect-4/5 overflow-hidden" aria-label={`Open ${world.title}`}>
        <Art src={art} loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/30 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 p-5">
          <h3 className="font-display font-bold text-2xl leading-tight">{world.title}</h3>
          {world.subtitle && <p className="mt-1 text-sm text-bone/70">{world.subtitle.trim()}</p>}
        </div>
      </Link>
      <div className="p-5 flex flex-col gap-4 flex-1">
        <div className="flex items-center justify-between gap-3">
          <CastStack characters={world.characters} size={34} />
          <p className="text-xs text-mute text-right">
            {world.characters?.length ?? 0} characters
            {world.runCount > 0 && <><br />{world.runCount} saved {world.runCount === 1 ? 'run' : 'runs'}</>}
          </p>
        </div>
        <p className="text-sm text-bone/70 leading-relaxed line-clamp-3">{world.description}</p>
        {world.languages?.length > 0 && <p className="text-xs text-mute">{world.languages.map(langLabel).join(' / ')}</p>}
        <div className="mt-auto flex gap-2 pt-1">
          {watch && <Link to={href('/play', { scenario: world.id, run: watch.id })} className={btnClass('primary', 'sm')}>Watch</Link>}
          <button type="button" onClick={() => openStart(world.id)} className={btnClass(watch ? 'quiet' : 'primary', 'sm')}>Start a story</button>
        </div>
      </div>
    </article>
  );
}

// The empty slot at the end of the shelf: the next world is the visitor's.
function NextWorld() {
  const { openCreate } = useDialogs();
  return (
    <button type="button" onClick={() => openCreate()} className="group relative flex flex-col justify-end min-w-[78%] snap-start sm:min-w-0 min-h-[28rem] overflow-hidden rounded-2xl border border-dashed border-white/20 hover:border-gulabi/60 p-6 transition-colors">
      <Art src="/art/next-world.jpg" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-40 transition-transform duration-700 group-hover:scale-[1.03]" fallbackClass="hidden" />
      <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/60 to-transparent" />
      <div className="relative">
        <p className="font-display font-extrabold text-3xl leading-tight">Your world here</p>
        <p className="mt-2 text-bone/70">Write two lines. Get a cast, a setting and a story in about a minute.</p>
        <span className={`mt-5 inline-flex ${btnClass('primary', 'sm')}`}>Write a story</span>
      </div>
    </button>
  );
}

export default function Worlds({ status, scenarios }) {
  return (
    <section id="worlds" className="mx-auto max-w-6xl px-5 md:px-8 py-24 scroll-mt-16">
      <div className="max-w-2xl">
        <h2 className="font-display font-extrabold tracking-tight text-4xl md:text-5xl leading-tight">One engine, many worlds</h2>
        <p className="mt-4 text-lg text-bone/75 leading-relaxed">
          A world is a seed, a cast and a few rules, stored as data. The same engine runs a roadside quarrel, a wedding hall or a stuck lift. Pick one and run it.
        </p>
      </div>

      <div className={`mt-12 flex gap-4 overflow-x-auto snap-x pb-4 -mx-5 px-5 sm:mx-0 sm:px-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
        {status === 'loading' && [0, 1, 2].map((n) => <Skeleton key={n} className="h-[28rem] min-w-[78%] sm:min-w-0" />)}
        {status === 'ready' && scenarios.map((w) => <Poster key={w.id} world={w} />)}
        {status === 'ready' && <NextWorld />}
      </div>

      {status === 'ready' && scenarios.length === 0 && (
        <p className="mt-10 rounded-2xl border border-white/10 bg-night p-6 text-mute">
          No published worlds yet. Open the studio to write the first one.
        </p>
      )}
    </section>
  );
}

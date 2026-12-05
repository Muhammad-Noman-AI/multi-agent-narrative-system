import { useEffect } from 'react';
import Link from '../components/Link';
import Logo from '../components/Logo';
import CreateFlow from '../components/CreateFlow';

export default function Create({ params }) {
  useEffect(() => { document.title = 'Write a story · Unscripted'; }, []);
  return (
    <div className="min-h-svh bg-ink text-bone flex flex-col">
      <header className="h-16 px-5 sm:px-8 flex items-center gap-4 border-b border-white/5">
        <Logo />
        <span className="flex-1" />
        <Link to="/#worlds" className="text-sm text-bone/70 hover:text-white">Browse worlds</Link>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="px-5 sm:px-10 lg:px-16 py-12 lg:py-20 max-w-3xl">
          <CreateFlow initialSeed={params.seed ?? ''} />
        </section>

        <aside aria-hidden="true" className="hidden lg:block relative overflow-hidden border-l border-white/5 bg-linear-to-br from-gulabi-deep/25 via-night to-ink">
          <img src="/art/create-desk.jpg" alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute inset-0 w-full h-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-linear-to-r from-ink via-ink/40 to-transparent" />
          <div className="sticky top-24 p-10">
            <ol className="space-y-4 font-display text-2xl font-bold text-bone/90">
              <li><span className="text-gulabi">Seed.</span> You write two lines.</li>
              <li><span className="text-gulabi">World.</span> The engine builds the place and the cast.</li>
              <li><span className="text-gulabi">Play.</span> A Director runs the scene, live.</li>
            </ol>
          </div>
        </aside>
      </main>
    </div>
  );
}

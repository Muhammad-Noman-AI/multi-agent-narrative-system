import { useCallback, useEffect, useMemo, useState } from 'react';
import { useScenarios } from '../hooks/useScenarios';
import Link from '../components/Link';
import Logo from '../components/Logo';
import { btnClass } from '../lib/ui';
import Hero from '../components/landing/Hero';
import Worlds from '../components/landing/Worlds';
import Pipeline from '../components/landing/Pipeline';
import Studio from '../components/landing/Studio';
import Features from '../components/landing/Features';
import StartStory from '../components/landing/StartStory';
import StageDialog from '../components/StageDialog';
import CreateFlow from '../components/CreateFlow';
import { DialogContext, useDialogs } from '../lib/dialogs';

function Nav() {
  const { openCreate } = useDialogs();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`fixed top-0 inset-x-0 z-40 transition-colors ${solid ? 'bg-ink/90 backdrop-blur border-b border-white/8' : ''}`}>
      <nav className="mx-auto max-w-6xl h-16 px-5 md:px-8 flex items-center justify-between" aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1 md:gap-2 text-sm">
          <a href="#worlds" className="px-3 py-2 text-bone/80 hover:text-white">Worlds</a>
          <a href="#how" className="hidden sm:block px-3 py-2 text-bone/80 hover:text-white">How it works</a>
          <a href="#studio" className="hidden sm:block px-3 py-2 text-bone/80 hover:text-white">Studio</a>
          <button type="button" onClick={() => openCreate()} className={btnClass('primary', 'sm')}>Write a story</button>
        </div>
      </nav>
    </header>
  );
}

export default function Landing() {
  const { status, scenarios } = useScenarios();
  useEffect(() => { document.title = 'Unscripted'; }, []);
  const [dialog, setDialog] = useState(null); // { kind: 'start' | 'create', id?, seed? }
  const close = useCallback(() => setDialog(null), []);
  const dialogs = useMemo(() => ({
    openStart: (id) => setDialog({ kind: 'start', id }),
    openCreate: (seed = '') => setDialog({ kind: 'create', seed }),
  }), []);
  return (
    <DialogContext.Provider value={dialogs}>
    <div className="bg-ink text-bone">
      <a href="#worlds" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:p-2">Skip to worlds</a>
      <Nav />
      <main>
        <Hero status={status} scenarios={scenarios} />
        <Worlds status={status} scenarios={scenarios} />
        <Pipeline scenarios={scenarios} />
        <Studio />
        <Features />
      </main>
      <footer className="border-t border-white/8 py-10">
        <div className="mx-auto max-w-6xl px-5 md:px-8 flex flex-wrap items-center justify-between gap-4 text-sm text-mute">
          <Logo />
          <p>Seeds, casts and a Director. Any story.</p>
          <Link to="/studio" className="hover:text-bone">Studio</Link>
        </div>
      </footer>

      <StageDialog open={dialog?.kind === 'start'} onClose={close} labelledBy="start-title" wide>
        <StartStory scenarios={scenarios} initialId={dialog?.id} onWrite={() => dialogs.openCreate()} />
      </StageDialog>
      <StageDialog open={dialog?.kind === 'create'} onClose={close} labelledBy="create-title">
        <CreateFlow key={dialog?.seed ?? ''} initialSeed={dialog?.seed ?? ''} compact />
      </StageDialog>
    </div>
    </DialogContext.Provider>
  );
}

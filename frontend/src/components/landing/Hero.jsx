import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { assetUrl } from '../../lib/api';
import { useParallax } from '../../lib/useParallax';
import Link from '../../components/Link';
import { CastStack, Skeleton } from '../ui';
import { useDialogs } from '../../lib/dialogs';
import { btnClass } from '../../lib/ui';
import Art from '../Art';
import Curtain from './Curtain';
import StageFx from './StageFx';

const rise = (opened, d) => ({ initial: { opacity: 0, y: 28 }, animate: opened ? { opacity: 1, y: 0 } : {}, transition: { duration: 0.9, delay: d, ease: [0.22, 1, 0.36, 1] } });

function firstSentence(text = '') {
  const t = text.replace(/\s+/g, ' ').trim();
  const m = t.match(/^.{40,220}?[.!?](\s|$)/);
  return m ? m[0].trim() : t.slice(0, 200);
}

export default function Hero({ status, scenarios }) {
  const [i, setI] = useState(0);
  const [opened, setOpened] = useState(false);
  const { openStart, openCreate } = useDialogs();
  const onOpen = useCallback(() => setOpened(true), []);
  const parallax = useParallax(16);
  const worlds = scenarios;
  const active = worlds[i % Math.max(worlds.length, 1)];

  const art = active?.background_image ? assetUrl(active.background_image) : null;

  return (
    <section className="relative min-h-svh flex flex-col justify-end overflow-hidden bg-night" aria-label="Introduction" onMouseMove={parallax.onMove}>
      <motion.div className="absolute inset-0" style={parallax.style}>
        {/* Lights up: when the curtain parts the stage starts dark and close, then the camera
            settles back as the lights come up. Changing world dims and relights the stage. */}
        <motion.div className="absolute inset-0"
          initial={{ scale: 1.18, filter: 'brightness(0.15) saturate(0.6)' }}
          animate={opened ? { scale: 1, filter: 'brightness(1) saturate(1)' } : {}}
          transition={{ duration: 3.2, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}>
        <AnimatePresence mode="sync">
          <motion.div key={active?.id ?? 'none'} className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.06, filter: 'brightness(0.2)' }} animate={{ opacity: 1, scale: 1, filter: 'brightness(1)' }}
            exit={{ opacity: 1, filter: 'brightness(0.2)', transition: { duration: 0.7 } }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}>
            <Art src={art} className="w-full h-full object-cover" fallbackClass="bg-linear-to-br from-gulabi-deep/40 via-dusk to-ink" />
          </motion.div>
        </AnimatePresence>
        </motion.div>
      </motion.div>
      <div className="absolute inset-0 bg-linear-to-r from-ink via-ink/70 to-ink/10" />
      <div className="absolute inset-0 bg-linear-to-t from-ink via-transparent to-ink/60" />
      <StageFx on={opened} />
      <Curtain ready={status !== 'loading'} onOpen={onOpen} />

      <div className="relative z-20 mx-auto w-full max-w-6xl px-5 md:px-8 pb-10 md:pb-14 pt-32">
        <motion.h1 {...rise(opened, 0.9)} className="font-display font-extrabold tracking-tight leading-[0.95] text-[clamp(2.75rem,8vw,6.5rem)] max-w-4xl">
          Give it a seed.<br />Watch a cast of AI characters live&nbsp;it.
        </motion.h1>
        <motion.p {...rise(opened, 1.05)} className="mt-6 max-w-xl text-lg text-bone/80 leading-relaxed">
          Describe a situation and its people. A Director, a cast with memories and goals, and a Reviewer play it out, turn by turn, in Roman Urdu or English.
        </motion.p>

        <motion.div {...rise(opened, 1.2)} className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => openStart(active?.id)} className={btnClass('primary', 'lg')}>Start a story</button>
          <button type="button" onClick={() => openCreate()} className={btnClass('quiet', 'lg')}>Write your own</button>
        </motion.div>

        {/* Live caption: the seed of whichever world is on screen, set like a film subtitle */}
        <motion.div {...rise(opened, 1.35)} className="mt-12 min-h-28 md:min-h-24">
          {status === 'loading' && <Skeleton className="h-20 max-w-2xl" />}
          {active && (
            <div className="flex flex-col md:flex-row md:items-end gap-5 md:gap-10">
              <AnimatePresence mode="wait">
                <motion.blockquote key={active.id} className="max-w-2xl border-l-2 border-gulabi pl-4"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                  <p className="font-voice italic text-xl md:text-2xl leading-snug text-bone">{firstSentence(active.description)}</p>
                  <footer className="mt-2 text-sm text-mute">{active.title}{active.subtitle ? `, ${active.subtitle.trim()}` : ''}</footer>
                </motion.blockquote>
              </AnimatePresence>
              <CastStack characters={active.characters} size={40} />
            </div>
          )}
        </motion.div>

        {worlds.length > 1 && (
          <motion.div {...rise(opened, 1.5)} className="mt-8 flex flex-wrap gap-x-6 gap-y-2" role="tablist" aria-label="Now showing">
            {worlds.map((w, idx) => (
              <button key={w.id} role="tab" aria-selected={idx === i % worlds.length} onClick={() => setI(idx)}
                className={`relative pb-2 text-sm font-medium transition-colors ${idx === i % worlds.length ? 'text-white' : 'text-mute hover:text-bone'}`}>
                {w.title}
                <span className={`absolute left-0 bottom-0 h-0.5 bg-gulabi transition-all duration-500 ${idx === i % worlds.length ? 'w-full' : 'w-0'}`} />
              </button>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
}

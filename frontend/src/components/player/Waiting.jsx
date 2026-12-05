import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Avatar } from '../ui';

// What a user watches while the first turn is written (can take up to a minute): the cast, the seed,
// and true facts about what the engine is doing.
const FACTS = [
  'The Director reads the scene, then chooses who speaks first.',
  'Each character has private goals and a memory of what they have heard.',
  'Characters think before they speak, and can act as well as talk.',
  'The Reviewer sends back lines that break local realism or repeat themselves.',
  'Around the middle of the story the Director adds a twist nobody planned.',
  'Every turn is saved, so you can replay, continue or compare this story later.',
];

export default function Waiting({ scenarioInfo, seed }) {
  const [tip, setTip] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setTip((n) => (n + 1) % FACTS.length), 4200);
    const b = setInterval(() => setSecs((n) => n + 1), 1000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);
  const cast = scenarioInfo?.characters ?? [];
  return (
    <div className="absolute inset-0 z-10 grid place-items-center p-6 overflow-y-auto" role="status" aria-live="polite">
      <div className="max-w-xl text-center">
        <div className="flex justify-center -space-x-2">
          {cast.map((c, i) => (
            <motion.span key={c.key} className="rounded-full ring-2 ring-ink" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 * i }}>
              <Avatar character={c} size={64} />
            </motion.span>
          ))}
        </div>
        <h2 className="mt-6 font-display font-extrabold text-3xl md:text-4xl tracking-tight">The Director is setting the scene</h2>
        {seed && <p className="mt-4 font-voice italic text-lg text-bone/80 line-clamp-3">{seed}</p>}
        <div className="mt-6 h-12">
          <AnimatePresence mode="wait">
            <motion.p key={tip} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="text-sm text-bone/70">
              {FACTS[tip]}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="mx-auto mt-2 h-1 w-48 rounded-full bg-white/10 overflow-hidden">
          <motion.div className="h-full w-1/3 bg-gulabi rounded-full" animate={{ x: ['-100%', '300%'] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
        </div>
        <p className="mt-3 text-xs text-mute tabular-nums">{secs}s. The first turn usually takes under a minute.</p>
      </div>
    </div>
  );
}

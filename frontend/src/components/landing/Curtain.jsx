import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// The opening: not a theatre curtain but a Karachi shop shutter, the way every street scene in
// this app begins (Uncle Jameel's corner shop, the dhaba, the marquee gate). It is painted in
// truck-art colours with the title as a shop sign. Once the worlds load (or on a click) the padlock
// drops, the shutter jolts and rattles, then rolls up into its drum while warm light spills in from
// under it and the stage behind lights up. Once fully open it is removed from the page.

const ROLL = [0.7, 0, 0.25, 1];

// Corrugated slats: a lit lip on top, a dark groove under it, then a soft painted face.
const SLATS = [
  'linear-gradient(to bottom, rgb(0 0 0 / 0.35), transparent 18%, transparent 75%, rgb(0 0 0 / 0.55))',
  'radial-gradient(120% 70% at 50% 45%, rgb(255 220 170 / 0.10), transparent 70%)',
  'repeating-linear-gradient(to bottom, #6b6157 0px, #8a7f72 2px, #5a5148 5px, #4a423a 16px, #2b2620 21px, #6b6157 24px)',
].join(',');

// Truck-art border band: diagonal stripes of gulabi, haldi, firozi and bone.
const BAND = 'repeating-linear-gradient(135deg, #e8336d 0 10px, #f2b632 10px 20px, #1fa59a 20px 30px, #f1ead9 30px 34px)';

function ChamakPatti() {
  // a row of mirror-foil dots, the "chamak patti" stuck along every Pakistani truck
  return (
    <div className="flex justify-center gap-2.5" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => (
        <span key={i} className="size-2.5 rounded-full shadow-[0_0_6px_rgb(255_255_255_/_0.35)]"
          style={{ background: `radial-gradient(circle at 35% 35%, #fff, ${i % 2 ? '#1fa59a' : '#e8336d'} 70%)` }} />
      ))}
    </div>
  );
}

function Padlock() {
  return (
    <svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true">
      <path d="M8 20V12a9 9 0 0118 0v8" fill="none" stroke="#9a9086" strokeWidth="4" />
      <rect x="2" y="18" width="30" height="24" rx="4" fill="#c9952a" />
      <rect x="2" y="18" width="30" height="6" rx="3" fill="#e2b04a" />
      <circle cx="17" cy="30" r="3" fill="#3a2a10" />
      <path d="M17 31v6" stroke="#3a2a10" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Curtain({ ready, onOpen }) {
  const [closedAtStart] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [minDone, setMinDone] = useState(false);
  const [capped, setCapped] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [gone, setGone] = useState(false);
  const open = !closedAtStart || skipped || capped || (ready && minDone);

  useEffect(() => {
    if (!closedAtStart) return undefined;
    const t = setTimeout(() => setMinDone(true), 2400);
    const cap = setTimeout(() => setCapped(true), 6000);
    return () => { clearTimeout(t); clearTimeout(cap); };
  }, [closedAtStart]);

  useEffect(() => {
    if (open) {
      onOpen?.();
      const t = setTimeout(() => setGone(true), 3400);
      return () => clearTimeout(t);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open, onOpen]);

  if (!closedAtStart || gone) return null;

  return (
    <div aria-hidden="true" onClick={() => setSkipped(true)}
      className={`absolute inset-0 overflow-hidden ${open ? 'z-30 pointer-events-none' : 'z-50 cursor-pointer'}`}>

      {/* Light spilling in under the rising shutter: a thin sodium line while shut, a flood as it lifts */}
      <motion.div className="absolute inset-x-0 bottom-0 h-1/2 pointer-events-none mix-blend-screen"
        style={{ background: 'radial-gradient(70% 100% at 50% 100%, rgb(255 196 120 / 0.55), transparent 70%)', transformOrigin: '50% 100%' }}
        initial={{ opacity: 0.25, scaleY: 0.08 }}
        animate={open ? { opacity: [0.25, 0.9, 0], scaleY: [0.08, 1, 1.2] } : { opacity: [0.18, 0.32, 0.18] }}
        transition={open ? { duration: 2.8, times: [0, 0.45, 1], delay: 0.4 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />

      {/* The shutter */}
      <motion.div className="absolute inset-0 flex flex-col"
        style={{ background: SLATS }}
        initial={false}
        animate={open ? { y: ['0%', '-3.5%', '-2%', '-2%', '-104%'], x: [0, -3, 3, -1, 0] } : { y: '0%' }}
        transition={open ? { duration: 2.5, times: [0, 0.1, 0.18, 0.26, 1], ease: ROLL, delay: 0.35 } : {}}>

        {/* grime: rust bloom near the bottom, soot near the top */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(60% 30% at 20% 95%, rgb(120 60 20 / 0.35), transparent), radial-gradient(50% 25% at 85% 8%, rgb(0 0 0 / 0.45), transparent)' }} />

        {/* Painted shop sign */}
        <div className="relative flex-1 grid place-items-center px-5">
          <div className="w-full max-w-3xl p-2.5 rounded-sm shadow-[0_20px_50px_-10px_rgb(0_0_0_/_0.7)]" style={{ background: BAND }}>
            <div className="rounded-[2px] px-6 py-8 md:px-12 md:py-10 text-center"
              style={{ background: 'radial-gradient(120% 120% at 50% 0%, #2a2219, #15110d)' }}>
              <ChamakPatti />
              <p className="mt-6 text-xs md:text-sm uppercase tracking-[0.3em] text-bone/75">Unscripted presents</p>
              <p className="mt-4 font-display font-extrabold tracking-tight leading-[0.95] text-[clamp(2.1rem,6.5vw,4.75rem)] text-haldi"
                style={{ textShadow: '2px 2px 0 #b81f52, 4px 4px 0 #b81f52, 6px 6px 14px rgb(0 0 0 / 0.6)' }}>
                A story nobody<br />has written yet
              </p>
              <p className="mt-5 font-voice italic text-lg md:text-xl text-firozi">Ek kahani jo abhi likhi nahi gayi</p>
              <div className="mt-6"><ChamakPatti /></div>
            </div>
          </div>
        </div>

        {/* Bottom rail with handle and padlock */}
        <div className="relative h-14 shrink-0" style={{ background: 'linear-gradient(to bottom, #3b342d, #1d1915 60%, #0d0b09)' }}>
          <div className="absolute left-1/2 -translate-x-1/2 -top-1 h-3 w-40 rounded-full" style={{ background: 'linear-gradient(#a59a8e, #4d453d)' }} />
          <motion.div className="absolute left-1/2 -translate-x-1/2 top-2"
            initial={false}
            animate={open ? { y: 140, rotate: 28, opacity: 0 } : { y: 0, rotate: [0, -6, 6, 0] }}
            transition={open ? { duration: 0.6, ease: 'easeIn' } : { duration: 0.5, delay: 2, repeat: Infinity, repeatDelay: 3 }}>
            <Padlock />
          </motion.div>
          <motion.p className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 text-xs text-bone/55"
            animate={{ opacity: open ? 0 : [0.4, 0.8, 0.4] }} transition={{ duration: open ? 0.2 : 2, repeat: open ? 0 : Infinity }}>
            Click to raise the shutter
          </motion.p>
        </div>
      </motion.div>

      {/* The drum the shutter rolls into; it stays a beat, then lifts away */}
      <motion.div className="absolute inset-x-0 top-0 h-[6vh] min-h-10"
        style={{ background: 'linear-gradient(to bottom, #0d0b09, #3a332c 45%, #1a1612)', boxShadow: '0 10px 18px rgb(0 0 0 / 0.55)' }}
        initial={false}
        animate={{ y: open ? '-120%' : 0 }}
        transition={{ duration: 0.6, ease: 'easeIn', delay: open ? 2.7 : 0 }} />
    </div>
  );
}

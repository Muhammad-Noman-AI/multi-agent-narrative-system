import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

// A popup that rises into place over a dimmed page.
// Keeps focus inside while open, closes on Esc or the backdrop, and gives focus back afterwards.
export default function StageDialog({ open, onClose, labelledBy, children, wide = false }) {
  const panelRef = useRef(null);
  const backRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    backRef.current = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => panelRef.current?.querySelector('textarea, input, button:not([data-close]), [href]')?.focus(), 200);

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      backRef.current?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="stage-dialog" className="fixed inset-0 z-[70] grid place-items-center p-3 sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
          <div className="absolute inset-0 bg-ink/85 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

          <motion.div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={labelledBy}
            className={`relative w-full ${wide ? 'max-w-6xl' : 'max-w-3xl'} max-h-[92svh] overflow-y-auto overscroll-contain rounded-3xl bg-night border border-white/10 shadow-[0_40px_120px_-20px_rgb(0_0_0_/_0.8)]`}
            initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 24, scale: 0.98, transition: { duration: 0.25 } }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            <button type="button" data-close onClick={onClose} aria-label="Close"
              className="absolute top-3 right-3 z-20 grid place-items-center size-11 rounded-full text-bone/70 hover:text-white hover:bg-white/10 transition-colors">
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
            </button>

            <div className="p-6 sm:p-10">{children}</div>

          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

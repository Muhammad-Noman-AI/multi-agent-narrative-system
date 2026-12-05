import { useCallback } from 'react';
import { useMotionValue, useSpring } from 'framer-motion';

// Cursor-follow drift for background art. No-op on touch screens and for reduced-motion users.
export function useParallax(strength = 14) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 55, damping: 18, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 55, damping: 18, mass: 0.6 });

  const onMove = useCallback((e) => {
    if (window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(-((e.clientX - r.left) / r.width - 0.5) * strength * 2);
    y.set(-((e.clientY - r.top) / r.height - 0.5) * strength * 2);
  }, [x, y, strength]);

  return { style: { x: sx, y: sy, scale: 1.08 }, onMove };
}

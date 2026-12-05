import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

// Theatre atmosphere over the hero art: two follow-spot beams from the fly loft, dust drifting
// through them, a vignette and a fine grain. Dust stops under reduced motion and when off screen.
function Dust() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0; let h = 0; let raf = 0; let visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const beams = [0.68, 0.3]; // beam centres as a share of width, matching the gradients below
    const motes = Array.from({ length: 140 }, (_, i) => ({
      beam: beams[i % 2],
      x: Math.random(), y: Math.random(),
      r: 0.8 + Math.random() * 2.2,
      vy: -(0.00006 + Math.random() * 0.00018),
      vx: (Math.random() - 0.5) * 0.00008,
      a: 0.35 + Math.random() * 0.6,
      t: Math.random() * Math.PI * 2,
    }));

    const size = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); });
    io.observe(canvas);

    function loop() {
      cancelAnimationFrame(raf);
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y += m.vy; m.x += m.vx; m.t += 0.01;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        // a mote is only lit while it is inside its beam, which widens toward the floor
        const spread = 0.08 + m.y * 0.22;
        const px = m.beam + (m.x - 0.5) * spread * 2;
        const inBeam = 1 - Math.min(1, Math.abs(px - m.beam) / spread);
        const alpha = m.a * inBeam * (0.6 + 0.4 * Math.sin(m.t));
        if (alpha <= 0.01) continue;
        ctx.beginPath();
        ctx.arc(px * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 238, 220, ${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(loop);
    }
    loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />;
}

const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

export default function StageFx({ on }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Follow-spot beams: they switch on one after the other once the curtain is up */}
      {[
        { x: '68%', tilt: -8, delay: 0.9, strength: 0.3 },
        { x: '30%', tilt: 10, delay: 1.4, strength: 0.16 },
      ].map((b) => (
        <motion.div key={b.x} className="absolute -top-[10%] h-[125%] w-[55%] -translate-x-1/2 mix-blend-screen"
          style={{
            left: b.x, rotate: b.tilt, transformOrigin: '50% 0%',
            background: `conic-gradient(from 166deg at 50% 0%, transparent 0deg, rgb(255 236 214 / ${b.strength}) 14deg, transparent 28deg, transparent 360deg)`,
            filter: 'blur(8px)',
          }}
          initial={{ opacity: 0 }} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.5, delay: on ? b.delay : 0 }} />
      ))}

      {/* Pools of light where the beams land */}
      <motion.div className="absolute inset-x-0 bottom-0 h-1/3 mix-blend-screen"
        style={{ background: 'radial-gradient(28% 40% at 72% 100%, rgb(255 236 214 / 0.2), transparent 70%), radial-gradient(22% 32% at 26% 100%, rgb(255 236 214 / 0.12), transparent 70%)' }}
        initial={{ opacity: 0 }} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 1, delay: on ? 1.5 : 0 }} />

      <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 2, delay: on ? 1.8 : 0 }}>
        <Dust />
      </motion.div>

      {/* Vignette and grain */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(15 13 11 / 0.65) 100%)' }} />
      <div className="absolute inset-0 opacity-[0.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

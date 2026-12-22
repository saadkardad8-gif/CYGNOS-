'use client';
import { useEffect, useRef } from 'react';

/** Fond animé de la page de connexion : réseau de points qui suit doucement le pointeur. */
export default function FondConnexion() {
  const toile = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = toile.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, raf = 0, actif = true;
    const souris = { x: -9999, y: -9999 };
    type P = { x: number; y: number; vx: number; vy: number };
    let pts: P[] = [];

    const couleur = () => (document.documentElement.dataset.theme === 'light' ? '44, 107, 11' : '148, 225, 65');
    let rgb = couleur();

    const mesurer = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(24, Math.min(90, Math.round((w * h) / 16000)));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35 }));
    };

    const dessiner = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        if (!calme) {
          p.x += p.vx; p.y += p.vy;
          if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
          if (p.y < -10) p.y = h + 10; else if (p.y > h + 10) p.y = -10;
        }
      }
      const L = 150;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const da = Math.hypot(a.x - souris.x, a.y - souris.y);
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < L) {
            const db = Math.hypot(b.x - souris.x, b.y - souris.y);
            const proche = Math.max(0, 1 - Math.min(da, db) / 220);
            ctx.strokeStyle = `rgba(${rgb}, ${(1 - d / L) * (0.22 + proche * 0.6)})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        const lum = Math.max(0, 1 - da / 200);
        ctx.fillStyle = `rgba(${rgb}, ${0.45 + lum * 0.5})`;
        ctx.beginPath(); ctx.arc(a.x, a.y, 1.6 + lum * 2, 0, Math.PI * 2); ctx.fill();
      }
    };

    const boucle = () => { if (actif) { dessiner(); raf = requestAnimationFrame(boucle); } };
    const bouger = (e: PointerEvent) => { const r = c.getBoundingClientRect(); souris.x = e.clientX - r.left; souris.y = e.clientY - r.top; };
    const partir = () => { souris.x = souris.y = -9999; };
    const visible = () => { actif = !document.hidden; if (actif && !calme) { cancelAnimationFrame(raf); raf = requestAnimationFrame(boucle); } };
    const obs = new MutationObserver(() => { rgb = couleur(); });

    mesurer();
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', mesurer);
    window.addEventListener('pointermove', bouger, { passive: true });
    document.addEventListener('pointerleave', partir);
    document.addEventListener('visibilitychange', visible);
    if (calme) dessiner(); else raf = requestAnimationFrame(boucle);
    return () => {
      actif = false; cancelAnimationFrame(raf); obs.disconnect();
      window.removeEventListener('resize', mesurer);
      window.removeEventListener('pointermove', bouger);
      document.removeEventListener('pointerleave', partir);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);

  return <canvas ref={toile} className="bo-fond" aria-hidden="true" />;
}

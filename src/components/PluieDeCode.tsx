'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const CARS = '01{}<>/;=$#%&ABCDEF';
const PAS = 26;       // espace entre deux colonnes (px) : peu de colonnes, donc discret
const IMAGES = 24;    // images par seconde, largement suffisant pour une pluie lente

/** Pluie de code très discrète en fond de page. Elle s'arrête si les effets sont coupés, si les animations sont réduites,
 *  si l'onglet est caché, à l'impression et dans l'administration. Aucun travail n'est fait quand elle est arrêtée. */
export default function PluieDeCode() {
  const ref = useRef<HTMLCanvasElement>(null);
  const chemin = usePathname();
  const admin = chemin.startsWith('/admin');

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || admin) return;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
    let colonnes: number[] = [];
    let raf = 0, dernier = 0, largeur = 0, hauteur = 0;

    const dimensionner = () => {
      largeur = window.innerWidth; hauteur = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(largeur * dpr); canvas.height = Math.round(hauteur * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
      const n = Math.ceil(largeur / PAS);
      colonnes = Array.from({ length: n }, (_, i) => colonnes[i] ?? -Math.random() * (hauteur / 16));
    };
    const voulu = () => document.documentElement.dataset.effets !== 'off' && !reduit.matches && !document.hidden;

    const image = (t: number) => {
      raf = requestAnimationFrame(image);
      if (t - dernier < 1000 / IMAGES) return;
      dernier = t;
      // Efface un peu à chaque image : les traînées s'estompent sans que le fond soit repeint.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, largeur, hauteur);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#94e14a';
      for (let i = 0; i < colonnes.length; i++) {
        if (colonnes[i] > 0) ctx.fillText(CARS[(Math.random() * CARS.length) | 0], i * PAS + 4, colonnes[i] * 16);
        colonnes[i] += 0.5 + (i % 3) * 0.15;
        if (colonnes[i] * 16 > hauteur && Math.random() > 0.975) colonnes[i] = -Math.random() * 20;
      }
    };
    const demarrer = () => { if (!raf) raf = requestAnimationFrame(image); };
    const arreter = () => { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, largeur, hauteur); };
    const maj = () => (voulu() ? demarrer() : arreter());

    dimensionner(); maj();
    window.addEventListener('resize', dimensionner);
    window.addEventListener('cygnos-effets', maj);
    document.addEventListener('visibilitychange', maj);
    reduit.addEventListener('change', maj);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', dimensionner);
      window.removeEventListener('cygnos-effets', maj);
      document.removeEventListener('visibilitychange', maj);
      reduit.removeEventListener('change', maj);
    };
  }, [admin]);

  if (admin) return null;
  return <canvas ref={ref} className="pluie-code" aria-hidden="true" />;
}

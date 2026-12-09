'use client';
import { useEffect } from 'react';

const CIBLES = '.membre, .console:not(.term)'; // le terminal interactif reste droit : le texte doit rester net pendant la saisie

/** Effet « carte 3D » : les éléments ciblés s'inclinent vers le pointeur. Aucun rendu : il ne fait qu'écouter la souris. */
export default function Inclinaison() {
  useEffect(() => {
    // Seulement avec une vraie souris, et si l'on n'a pas demandé de réduire les animations.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let actif: HTMLElement | null = null, raf = 0;
    const liberer = (el: HTMLElement) => {
      el.classList.remove('incline');
      ['--rx', '--ry', '--gx', '--gy'].forEach(p => el.style.removeProperty(p));
    };
    const bouge = (ev: PointerEvent) => {
      const c = (ev.target as Element | null)?.closest<HTMLElement>(CIBLES) ?? null;
      if (c !== actif) { if (actif) liberer(actif); actif = c; if (c) c.classList.add('incline'); }
      if (!c) return;
      const r = c.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
      const f = Math.min(1, 420 / r.width); // les grands éléments s'inclinent moins
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        c.style.setProperty('--ry', `${((px - 0.5) * 12 * f).toFixed(2)}deg`);
        c.style.setProperty('--rx', `${((0.5 - py) * 10 * f).toFixed(2)}deg`);
        c.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        c.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      });
    };
    const sort = (ev: PointerEvent) => { if (!ev.relatedTarget && actif) { liberer(actif); actif = null; } };
    document.addEventListener('pointermove', bouge, { passive: true });
    document.addEventListener('pointerout', sort);
    return () => {
      cancelAnimationFrame(raf); document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerout', sort);
      if (actif) liberer(actif);
    };
  }, []);
  return null;
}

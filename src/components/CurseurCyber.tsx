'use client';

import { useEffect } from 'react';

/** Titres qui suivent doucement le pointeur (le point lumineux du curseur a été retiré : le curseur normal reste affiché). */
export default function CurseurCyber() {
  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!media.matches) return;

    // Titres qui suivent le pointeur : seuls ceux qui sont à l'écran sont traités, une seule fois par image (rAF), lectures de mise en page
    // regroupées avant les écritures (pas de recalcul forcé), et rien n'est réécrit tant que la valeur n'a pas vraiment changé.
    const visibles = new Set<HTMLElement>();
    const obs = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? visibles.add(e.target as HTMLElement) : visibles.delete(e.target as HTMLElement))), { rootMargin: '80px' });
    document.querySelectorAll<HTMLElement>('h1, h2, h3, .pied-bas span').forEach(t => obs.observe(t));
    let ptr = { x: 0, y: 0 }, attente = 0;
    const appliquer = () => {
      attente = 0;
      const lus = [...visibles].map(titre => ({ titre, rect: titre.getBoundingClientRect() }));
      lus.forEach(({ titre, rect }) => {
        const dx = Math.max(-1, Math.min(1, (ptr.x - (rect.left + rect.width / 2)) / Math.max(rect.width, 1)));
        const dy = Math.max(-1, Math.min(1, (ptr.y - (rect.top + rect.height / 2)) / Math.max(rect.height, 1)));
        const pied = titre.closest('.pied-bas');
        const cle = `${Math.round(dx * 20)}|${Math.round(dy * 20)}`;
        if (titre.dataset.mvt === cle) return;
        titre.dataset.mvt = cle;
        titre.style.setProperty('--mvt-x', `${dx * 3}px`);
        titre.style.setProperty('--mvt-y', `${dy * 2}px`);
        titre.style.setProperty('--mvt-poids', `${Math.round(pied ? 400 + (dx + 1) * 50 : 700 + (dx + 1) * 100)}`);
        titre.classList.add(pied ? 'pied-texte-mouvant' : 'titre-mouvant');
      });
    };
    const animerTitres = (event: PointerEvent) => { ptr = { x: event.clientX, y: event.clientY }; if (!attente) attente = requestAnimationFrame(appliquer); };

    window.addEventListener('pointermove', animerTitres, { passive: true });

    return () => {
      cancelAnimationFrame(attente); obs.disconnect();
      window.removeEventListener('pointermove', animerTitres);
    };
  }, []);

  return null;
}

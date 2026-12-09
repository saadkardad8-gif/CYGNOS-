'use client';

import { useEffect } from 'react';

export default function CurseurCyber() {
  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!media.matches) return;

    const curseur = document.createElement('div');
    curseur.className = 'curseur-cyber';
    curseur.setAttribute('aria-hidden', 'true');
    document.body.appendChild(curseur);

    let x = -100;
    let y = -100;
    let cibleX = x;
    let cibleY = y;
    let animation = 0;

    const suivre = () => {
      x += (cibleX - x) * 0.22;
      y += (cibleY - y) * 0.22;
      curseur.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // Arrêt de la boucle quand le point a rejoint le pointeur : plus aucun travail au repos.
      animation = Math.abs(cibleX - x) + Math.abs(cibleY - y) > 0.3 ? requestAnimationFrame(suivre) : 0;
    };
    const deplacer = (event: PointerEvent) => {
      cibleX = event.clientX;
      cibleY = event.clientY;
      curseur.classList.add('visible');
      if (!animation) animation = requestAnimationFrame(suivre);
    };
    const surCible = (event: PointerEvent) => {
      curseur.classList.toggle('actif', Boolean((event.target as Element | null)?.closest('a, button, input, select, textarea, [role="button"]')));
    };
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
    const quitter = () => curseur.classList.remove('visible');

    window.addEventListener('pointermove', deplacer, { passive: true });
    window.addEventListener('pointermove', animerTitres, { passive: true });
    document.addEventListener('pointerover', surCible);
    document.addEventListener('pointerout', surCible);
    document.addEventListener('pointerleave', quitter);

    return () => {
      cancelAnimationFrame(animation); cancelAnimationFrame(attente); obs.disconnect();
      window.removeEventListener('pointermove', deplacer);
      window.removeEventListener('pointermove', animerTitres);
      document.removeEventListener('pointerover', surCible);
      document.removeEventListener('pointerout', surCible);
      document.removeEventListener('pointerleave', quitter);
      curseur.remove();
    };
  }, []);

  return null;
}

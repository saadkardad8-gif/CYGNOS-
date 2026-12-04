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
      animation = requestAnimationFrame(suivre);
    };
    const deplacer = (event: PointerEvent) => {
      cibleX = event.clientX;
      cibleY = event.clientY;
      curseur.classList.add('visible');
    };
    const surCible = (event: PointerEvent) => {
      curseur.classList.toggle('actif', Boolean((event.target as Element | null)?.closest('a, button, input, select, textarea, [role="button"]')));
    };
    const animerTitres = (event: PointerEvent) => {
      document.querySelectorAll<HTMLElement>('h1, h2, h3, .pied-bas span').forEach(titre => {
        const rect = titre.getBoundingClientRect();
        const dx = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1)));
        const dy = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1)));
        titre.style.setProperty('--mvt-x', `${dx * 3}px`);
        titre.style.setProperty('--mvt-y', `${dy * 2}px`);
        const pied = titre.closest('.pied-bas');
        titre.style.setProperty('--mvt-poids', `${Math.round(pied ? 400 + (dx + 1) * 50 : 700 + (dx + 1) * 100)}`);
        titre.classList.add(pied ? 'pied-texte-mouvant' : 'titre-mouvant');
      });
    };
    const quitter = () => curseur.classList.remove('visible');

    animation = requestAnimationFrame(suivre);
    window.addEventListener('pointermove', deplacer);
    window.addEventListener('pointermove', animerTitres);
    document.addEventListener('pointerover', surCible);
    document.addEventListener('pointerout', surCible);
    document.addEventListener('pointerleave', quitter);

    return () => {
      cancelAnimationFrame(animation);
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

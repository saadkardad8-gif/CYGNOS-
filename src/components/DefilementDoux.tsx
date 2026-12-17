'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const facile = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // départ et arrivée lents (« ralenti »)

/** Clic sur un lien d'ancre (menu, pied de page, boutons) : défilement lent et progressif vers la section, puis courte
 *  animation d'arrivée (titre et blocs qui se posent, trait vert). Désactivé si le visiteur a demandé moins d'animations ;
 *  toute action de sa part (molette, toucher, clavier) interrompt le défilement. */
export default function DefilementDoux() {
  const chemin = usePathname();
  useEffect(() => {
    if (chemin.startsWith('/admin')) return;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
    const racine = document.documentElement;
    let raf = 0, minuteur = 0, courant: HTMLElement | null = null;

    const decalage = () => parseFloat(getComputedStyle(racine).scrollPaddingTop) || 84;
    const arreter = () => { cancelAnimationFrame(raf); raf = 0; racine.style.scrollBehavior = ''; };
    const marquer = (el: HTMLElement) => {
      courant?.classList.remove('arrivee');
      void el.offsetWidth; // relance l'animation si on clique deux fois sur la même section
      el.classList.add('arrivee'); courant = el;
      clearTimeout(minuteur); minuteur = window.setTimeout(() => { el.classList.remove('arrivee'); if (courant === el) courant = null; }, 2600);
    };

    const aller = (cible: HTMLElement, hash: string) => {
      arreter();
      const cibleY = () => cible.getBoundingClientRect().top + window.scrollY - decalage();
      const depart = window.scrollY, distance = Math.abs(cibleY() - depart);
      if (distance < 4) { history.pushState(null, '', hash); return; }
      const duree = Math.min(2600, Math.max(1200, 900 + distance * 0.5));
      const t0 = performance.now();
      let marque = false;
      racine.style.scrollBehavior = 'auto';
      const pas = (t: number) => {
        const p = Math.min(1, (t - t0) / duree);
        window.scrollTo({ top: depart + (cibleY() - depart) * facile(p), behavior: 'instant' as ScrollBehavior });
        if (!marque && p > 0.72) { marque = true; marquer(cible); }
        if (p < 1) raf = requestAnimationFrame(pas);
        else { arreter(); cible.setAttribute('tabindex', '-1'); cible.focus({ preventScroll: true }); }
      };
      history.pushState(null, '', hash);
      raf = requestAnimationFrame(pas);
    };

    const clic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduit.matches) return;
      const a = (e.target as Element | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const hash = a.getAttribute('href') ?? '';
      if (hash.length < 2) return;
      const cible = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!cible || cible.closest('.modal')) return;
      e.preventDefault();
      aller(cible, hash);
    };
    const interrompre = () => { if (raf) arreter(); };

    document.addEventListener('click', clic);
    window.addEventListener('wheel', interrompre, { passive: true });
    window.addEventListener('touchstart', interrompre, { passive: true });
    window.addEventListener('keydown', interrompre);
    return () => {
      document.removeEventListener('click', clic);
      window.removeEventListener('wheel', interrompre);
      window.removeEventListener('touchstart', interrompre);
      window.removeEventListener('keydown', interrompre);
      arreter(); clearTimeout(minuteur);
    };
  }, [chemin]);
  return null;
}

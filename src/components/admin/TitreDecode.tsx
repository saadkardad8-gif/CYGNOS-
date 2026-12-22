'use client';
import { useEffect, useState } from 'react';

const ALPHA = 'ABCDEFGHJKLMNOPQRSTUVWXYZ0123456789<>/{}#$%';

/** Titre dont les lettres se « décodent » à l'arrivée sur la page. */
export default function TitreDecode({ texte }: { texte: string }) {
  const [affiche, setAffiche] = useState(texte);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const debut = performance.now();
    const duree = 1100;
    let raf = 0;
    const pas = (t: number) => {
      const k = Math.min(1, (t - debut) / duree);
      const fixes = Math.floor(k * texte.length);
      setAffiche(texte.split('').map((ch, i) => (ch === ' ' || i < fixes ? ch : ALPHA[Math.floor(Math.random() * ALPHA.length)])).join(''));
      if (k < 1) raf = requestAnimationFrame(pas); else setAffiche(texte);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [texte]);

  return <>{affiche}</>;
}

'use client';
import { useEffect, useState } from 'react';

/** Écrit le titre lettre par lettre. Le texte complet reste lu par les lecteurs d'écran et les moteurs de recherche,
 *  la place du titre est réservée dès le départ (rien ne bouge) et le mouvement réduit affiche tout de suite. */
export default function TitreFrappe({ texte, delai = 700, vitesse = 42 }: { texte: string; delai?: number; vitesse?: number }) {
  const [n, setN] = useState(texte.length);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0; let t: ReturnType<typeof setTimeout>;
    setN(0);
    const pas = () => { i++; setN(i); if (i < texte.length) t = setTimeout(pas, vitesse + (texte[i - 1] === '.' ? 260 : 0)); };
    t = setTimeout(pas, delai);
    return () => clearTimeout(t);
  }, [texte, delai, vitesse]);
  return (
    <>
      <span className="visually-hidden">{texte}</span>
      <span aria-hidden="true">{texte.slice(0, n)}<span className="frappe-reste">{texte.slice(n)}</span></span>
    </>
  );
}

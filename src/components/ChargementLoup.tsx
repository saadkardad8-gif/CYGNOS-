'use client';
import Image from 'next/image';
import { useEffect } from 'react';

/** Écran de démarrage : le loup aux yeux qui s'allument, une seule fois par visite et seulement sur l'accueil.
 *  Le script du <head> (layout) décide avant l'affichage ; ici on le retire après 1,5 s. Une animation CSS le retire aussi si JavaScript échoue. */
export default function ChargementLoup() {
  useEffect(() => {
    const racine = document.documentElement;
    if (!racine.hasAttribute('data-chargement')) return;
    try { sessionStorage.setItem('cygnos-loup-vu', '1'); } catch { /* stockage indisponible */ }
    const t = setTimeout(() => racine.removeAttribute('data-chargement'), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="chargement-loup" aria-hidden="true">
      <div className="chargement-loup-corps">
        <div className="chargement-loup-image">
          <Image src="/images/cygnos-loup-base.webp" alt="" width={640} height={623} priority />
          <Image className="yeux" src="/images/cygnos-loup-yeux-braise.webp" alt="" width={640} height={623} priority />
        </div>
        <b>CYGNOS</b>
        <i />
      </div>
    </div>
  );
}

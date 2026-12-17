'use client';
import Image from 'next/image';
import { useEffect } from 'react';

/** Écran de démarrage : le loup aux yeux qui s'allument, version lente la première fois de la session, courte ensuite (page complète de l'accueil uniquement).
 *  Le script du <head> (layout) décide avant l'affichage ; ici on le retire en fin de séquence. Une animation CSS le retire aussi si JavaScript échoue. */
export default function ChargementLoup() {
  useEffect(() => {
    const racine = document.documentElement;
    if (!racine.hasAttribute('data-chargement')) return;
    const court = racine.getAttribute('data-chargement') === '2';
    const t = setTimeout(() => racine.removeAttribute('data-chargement'), court ? 1900 : 4500);
    try { sessionStorage.setItem('cygnos-loup-vu', '1'); } catch { /* stockage indisponible */ }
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
        <small>Club de cybersécurité · ISGA</small>
        <i />
      </div>
    </div>
  );
}

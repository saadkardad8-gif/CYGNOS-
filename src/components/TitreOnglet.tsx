'use client';
import { useEffect } from 'react';

/** Quand le visiteur change d'onglet, le titre l'invite à revenir ; il est rétabli dès son retour. */
export default function TitreOnglet() {
  useEffect(() => {
    let original = '';
    const changer = () => {
      if (document.hidden) { original = document.title; document.title = 'Reviens, le loup t’attend 🐺'; }
      else if (original) { document.title = original; original = ''; }
    };
    document.addEventListener('visibilitychange', changer);
    return () => { document.removeEventListener('visibilitychange', changer); if (original) document.title = original; };
  }, []);
  return null;
}

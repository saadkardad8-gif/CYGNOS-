'use client';
import { useEffect } from 'react';
import { MODE_PAGES } from '@/lib/pages';

let envoyee = false;   // garde-fou quand le stockage du navigateur est indisponible : une seule fois par chargement

/** Compte la visite : un seul envoi par navigateur et par jour, sans cookie ni donnée personnelle. N'affiche rien. */
function CompteurVisiteInterne() {
  useEffect(() => {
    const jour = new Date().toLocaleDateString('en-CA');
    try {
      if (localStorage.getItem('cygnos-visite') === jour) return;
      localStorage.setItem('cygnos-visite', jour);
    } catch {
      if (envoyee) return;
    }
    if (envoyee) return;
    envoyee = true;
    void fetch('/api/visite', { method: 'POST', keepalive: true }).catch(() => { /* le compteur ne doit jamais gêner la visite */ });
  }, []);
  return null;
}


/** Désactivé dans la version GitHub Pages (pas de serveur). */
export default function CompteurVisite() { return MODE_PAGES ? null : <CompteurVisiteInterne />; }

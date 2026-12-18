'use client';
import { useEffect } from 'react';
import { MODE_PAGES } from '@/lib/pages';

/** Installe le service worker qui affiche la page « hors ligne » quand le site est injoignable ou arrêté. Nécessite HTTPS (ou localhost). */
function EnregistrerHorsLigneInterne() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const enregistrer = () => { navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => { /* navigation privée, HTTP… : le site fonctionne sans */ }); };
    if (document.readyState === 'complete') enregistrer(); else window.addEventListener('load', enregistrer, { once: true });
    return () => window.removeEventListener('load', enregistrer);
  }, []);
  return null;
}


/** Désactivé dans la version GitHub Pages (pas de serveur). */
export default function EnregistrerHorsLigne() { return MODE_PAGES ? null : <EnregistrerHorsLigneInterne />; }

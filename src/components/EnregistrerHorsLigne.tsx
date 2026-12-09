'use client';
import { useEffect } from 'react';

/** Installe le service worker qui affiche la page « hors ligne » quand le site est injoignable ou arrêté. Nécessite HTTPS (ou localhost). */
export default function EnregistrerHorsLigne() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const enregistrer = () => { navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => { /* navigation privée, HTTP… : le site fonctionne sans */ }); };
    if (document.readyState === 'complete') enregistrer(); else window.addEventListener('load', enregistrer, { once: true });
    return () => window.removeEventListener('load', enregistrer);
  }, []);
  return null;
}

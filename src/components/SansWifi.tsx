'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { MODE_PAGES } from '@/lib/pages';

// Le navigateur répond souvent « en ligne » même sans Wi-Fi (cartes virtuelles, VPN) : on vérifie donc
// vraiment l'accès à Internet toutes les 2 s (une seule requête vers gstatic.com, autorisée dans la CSP).
const SONDE = 'https://www.gstatic.com/generate_204';

/** Écran « Pas de connexion » : il couvre la page tant que la connexion manque, puis disparaît tout seul
 *  quand elle revient. La page reste en mémoire : rien n'est rechargé ni perdu. */
function SansWifiInterne() {
  const [hors, setHors] = useState(false);

  useEffect(() => {
    let echecs = 0;
    let enCours = false;
    let actif = true;
    const maj = () => { if (actif) setHors(navigator.onLine === false || echecs >= 2); };

    const sonder = async () => {
      if (enCours || document.hidden) return;
      enCours = true;
      const ctl = new AbortController();
      const minuterie = setTimeout(() => ctl.abort(), 4000);
      try {
        await fetch(`${SONDE}?t=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
        echecs = 0;
      } catch { echecs++; }
      clearTimeout(minuterie);
      enCours = false;
      maj();
    };

    const surHorsLigne = () => { if (actif) setHors(true); };
    const surEnLigne = () => { echecs = 0; void sonder(); };
    addEventListener('offline', surHorsLigne);
    addEventListener('online', surEnLigne);
    document.addEventListener('visibilitychange', sonder);
    const intervalle = setInterval(sonder, 2000);
    void sonder();
    return () => {
      actif = false;
      clearInterval(intervalle);
      removeEventListener('offline', surHorsLigne);
      removeEventListener('online', surEnLigne);
      document.removeEventListener('visibilitychange', sonder);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('sans-wifi-actif', hors);
    return () => document.body.classList.remove('sans-wifi-actif');
  }, [hors]);

  if (!hors) return null;
  return (
    <div className="sans-wifi" role="alertdialog" aria-modal="true" aria-labelledby="sans-wifi-titre" aria-describedby="sans-wifi-texte">
      <div className="sans-wifi-carte">
        <Image src="/images/cygnos-loup-logo.webp" alt="" width={96} height={94} />
        <h2 id="sans-wifi-titre">Pas de connexion : j’attends le retour du Wi-Fi</h2>
        <p id="sans-wifi-texte">Le site reprend tout seul dès que la connexion revient. Vous n’avez rien à faire.</p>
        <div className="sans-wifi-points" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </div>
  );
}


/** Désactivé dans la version GitHub Pages : le test de connexion passe par le serveur du club. */
export default function SansWifi() { return MODE_PAGES ? null : <SansWifiInterne />; }

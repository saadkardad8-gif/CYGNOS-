'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';

/** Écran « Pas de connexion » : il couvre la page dès que le navigateur perd le réseau (Wi-Fi coupé), attend,
 *  puis disparaît tout seul au retour de la connexion. La page reste en mémoire : rien n'est rechargé ni perdu. */
export default function SansWifi() {
  const [hors, setHors] = useState(false);

  useEffect(() => {
    const maj = () => setHors(navigator.onLine === false);
    maj();
    addEventListener('offline', maj);
    addEventListener('online', maj);
    return () => { removeEventListener('offline', maj); removeEventListener('online', maj); };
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

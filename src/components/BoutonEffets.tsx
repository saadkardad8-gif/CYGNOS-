'use client';
import { useEffect, useState } from 'react';

const CLE = 'cygnos-effets';
const EVENEMENT = 'cygnos-effets';
const actifs = () => document.documentElement.dataset.effets !== 'off';

/** Active ou coupe les effets décoratifs (pluie de code, curseur lumineux). Le choix reste dans ce navigateur uniquement. */
export default function BoutonEffets({ className = '' }: { className?: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    setOn(actifs());
    const maj = () => setOn(actifs());
    window.addEventListener(EVENEMENT, maj);
    return () => window.removeEventListener(EVENEMENT, maj);
  }, []);
  const basculer = () => {
    const suivant = !actifs();
    if (suivant) delete document.documentElement.dataset.effets; else document.documentElement.dataset.effets = 'off';
    try { localStorage.setItem(CLE, suivant ? 'on' : 'off'); } catch { /* navigation privée : choix non mémorisé */ }
    window.dispatchEvent(new Event(EVENEMENT));
  };
  return (
    <button type="button" className={`bouton-theme bouton-effets ${className}`.trim()} onClick={basculer} aria-pressed={on === null ? undefined : on}
      aria-label={on === false ? 'Activer les effets visuels' : 'Désactiver les effets visuels'}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l1.8 4.6L18.5 9.5 13.8 11.3 12 16l-1.8-4.7L5.5 9.5l4.7-1.9z" /><path d="M19 15l.8 2 2 .8-2 .8L19 21l-.8-2.4-2-.8 2-.8z" />
      </svg>
      <span className="d-none d-sm-inline">Effets</span>
    </button>
  );
}

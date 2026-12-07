'use client';
import { useEffect, useState } from 'react';

type Theme = 'dark' | 'light';
const CLE = 'cygnos-theme';
const EVENEMENT = 'cygnos-theme';

const lire = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/** Bascule entre le thème sombre (par défaut) et le thème clair. Le choix est mémorisé dans ce navigateur uniquement. */
export default function BoutonTheme({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(lire());
    const maj = () => setTheme(lire());
    window.addEventListener(EVENEMENT, maj);
    return () => window.removeEventListener(EVENEMENT, maj);
  }, []);

  const basculer = () => {
    const suivant: Theme = lire() === 'light' ? 'dark' : 'light';
    if (suivant === 'light') document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem(CLE, suivant); } catch { /* navigation privée : le choix ne sera pas mémorisé */ }
    window.dispatchEvent(new Event(EVENEMENT));
  };

  const versClair = theme !== 'light';
  return (
    <button type="button" className={`bouton-theme ${className}`.trim()} onClick={basculer}
      aria-label={theme === null ? 'Changer de thème' : versClair ? 'Passer en mode clair' : 'Passer en mode sombre'}>
      {versClair ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
      <span className="d-none d-sm-inline">{versClair ? 'Mode clair' : 'Mode sombre'}</span>
    </button>
  );
}

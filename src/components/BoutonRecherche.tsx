'use client';

/** Ouvre la recherche rapide (même effet que Ctrl + K). */
export default function BoutonRecherche({ className = '' }: { className?: string }) {
  return (
    <button type="button" className={`bouton-recherche ${className}`.trim()} onClick={() => window.dispatchEvent(new Event('cygnos-recherche'))} aria-label="Rechercher sur le site (Ctrl + K)" title="Rechercher (Ctrl + K)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <kbd aria-hidden="true">Ctrl K</kbd>
    </button>
  );
}

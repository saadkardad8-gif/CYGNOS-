'use client';
import { useEffect, useRef, useState } from 'react';

/** Bouton « Copier » vivant : il passe à « Copié ✓ » (vert, petit rebond) pendant 2 s, ou à « Échec » si le navigateur refuse. */
export default function BoutonCopier({ texte, libelle = 'Copier', après }: { texte: string; libelle?: string; après?: (ok: boolean) => void }) {
  const [etat, setEtat] = useState<'repos' | 'ok' | 'echec'>('repos');
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (minuteur.current) clearTimeout(minuteur.current); }, []);
  const copier = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(texte); } catch { ok = false; }
    setEtat(ok ? 'ok' : 'echec');
    après?.(ok);
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setEtat('repos'), 2000);
  };
  return (
    <button type="button" className={`btn-copier${etat === 'ok' ? ' est-copie' : ''}${etat === 'echec' ? ' est-echec' : ''}`} onClick={() => void copier()} aria-live="polite">
      {etat === 'ok' ? 'Copié ✓' : etat === 'echec' ? 'Échec' : libelle}
    </button>
  );
}

'use client';
import { useState } from 'react';

/** Bouton de la page /newsletter : l'action n'est exécutée qu'au clic, jamais à l'ouverture du lien. */
export default function ActionNewsletter({ action, id, j }: { action: 'confirmer' | 'desinscrire'; id: string; j: string }) {
  const [etat, setEtat] = useState<'attente' | 'envoi' | 'fait' | 'erreur'>('attente');
  const [texte, setTexte] = useState('');
  const confirmer = action === 'confirmer';
  const lancer = async () => {
    setEtat('envoi');
    try {
      const r = await fetch('/api/newsletter/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id, j }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { setEtat('fait'); setTexte(confirmer ? (d.deja ? 'Votre inscription était déjà confirmée.' : 'Merci ! Votre inscription est confirmée.') : 'Vous êtes désinscrit(e) : votre adresse a été supprimée.'); }
      else { setEtat('erreur'); setTexte(d.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.'); }
    } catch { setEtat('erreur'); setTexte('Impossible de joindre le serveur. Réessayez dans un instant.'); }
  };
  if (etat === 'fait') return <p role="status" tabIndex={-1} ref={el => el?.focus()}>{texte}</p>;
  return (
    <>
      {etat === 'erreur' && <p role="alert" className="text-danger">{texte}</p>}
      <button type="button" className="btn btn-primary btn-facette" disabled={etat === 'envoi'} onClick={() => void lancer()}>
        {etat === 'envoi' ? 'Un instant…' : confirmer ? 'Confirmer mon inscription' : 'Me désinscrire'}
      </button>
    </>
  );
}

'use client';
import { useState } from 'react';
import { Button } from 'react-bootstrap';
import type { MessageContact } from '@/lib/db';
import { appel, dateHeureFr } from '@/lib/client';
import { lienGmail } from '@/lib/gmail';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

export default function MessagesAdmin({ messages, recharger }: { messages: MessageContact[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<MessageContact | null>(null);

  const basculer = async (m: MessageContact) => {
    const r = await appel(`/api/admin/messages/${m.id}`, 'PATCH', { lu: !m.lu });
    if (!r.ok) return notifier(r.data.erreur ?? 'Action impossible.', 'erreur');
    await recharger();
  };
  const ouvrir = async (m: MessageContact) => {
    const ferme = ouvert === m.id;
    setOuvert(ferme ? null : m.id);
    if (!ferme && !m.lu) { await appel(`/api/admin/messages/${m.id}`, 'PATCH', { lu: true }); await recharger(); }
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/messages/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Message supprimé.'); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return <>
    <h2>Messages</h2>
    <p className="sous">Les messages envoyés depuis le formulaire de contact du site. Ils sont chiffrés dans la base de données.</p>
    <ul className="liste-gest messages">
      {messages.length ? messages.map(m => (
        <li key={m.id} className={m.lu ? '' : 'non-lu'}>
          <div className="msg-corps">
            <button type="button" className="msg-titre" aria-expanded={ouvert === m.id} onClick={() => ouvrir(m)}>
              {!m.lu && <span className="point-nv" aria-label="Non lu" />}<b>{m.sujet}</b>
            </button>
            <small>{m.nom} · {m.email} · {dateHeureFr(m.creeLe)}</small>
            {ouvert === m.id && <p className="msg-texte">{m.message}</p>}
          </div>
          <div className="act flex-wrap">
            <a className="btn btn-ligne btn-sm" href={lienGmail(m.email, `Re: ${m.sujet}`, `Bonjour ${m.nom},\n\n`)} target="_blank" rel="noopener noreferrer">Répondre dans Gmail</a>
            <a className="btn btn-ligne btn-sm" href={`mailto:${encodeURIComponent(m.email).replace(/%40/g, '@')}?subject=${encodeURIComponent(`Re: ${m.sujet}`)}`}>Autre messagerie</a>
            <Button variant="ligne" size="sm" onClick={() => basculer(m)}>{m.lu ? 'Marquer non lu' : 'Marquer lu'}</Button>
            <Button variant="ligne" size="sm" onClick={() => setASupprimer(m)}>Supprimer</Button>
          </div>
        </li>
      )) : <li><small>Aucun message pour le moment.</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce message ?" libelle="Supprimer" message="Le message sera effacé définitivement de la base de données." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

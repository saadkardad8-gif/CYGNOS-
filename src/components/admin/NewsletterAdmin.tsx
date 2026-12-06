'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { appel, dateHeureFr } from '@/lib/client';
import type { Abonne } from '@/lib/db';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

export default function NewsletterAdmin() {
  const notifier = useToast();
  const [abonnes, setAbonnes] = useState<Abonne[] | null>(null);
  const [confirmation, setConfirmation] = useState(false);
  const [aSupprimer, setASupprimer] = useState<Abonne | null>(null);

  const charger = useCallback(async () => {
    const r = await appel<{ abonnes: Abonne[]; confirmationParEmail: boolean }>('/api/admin/newsletter');
    if (r.ok) { setAbonnes(r.data.abonnes); setConfirmation(r.data.confirmationParEmail); }
    else notifier(r.status === 401 || r.status === 403 ? 'Session expirée : reconnectez-vous.' : (r.data.erreur ?? 'Chargement impossible.'), 'erreur');
  }, [notifier]);
  useEffect(() => { void charger(); }, [charger]);

  if (!abonnes) return <p className="text-brume" role="status">Chargement…</p>;
  const actifs = abonnes.filter(a => a.statut === 'actif');
  const attente = abonnes.length - actifs.length;

  const copier = async () => {
    try { await navigator.clipboard.writeText(actifs.map(a => a.email).join(', ')); notifier(`${actifs.length} adresse${actifs.length > 1 ? 's copiées' : ' copiée'}. Collez-les dans le champ « Cci » de votre message.`); }
    catch { notifier('Copie impossible : utilisez plutôt le téléchargement CSV.', 'erreur'); }
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/newsletter/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Abonné supprimé.'); await charger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return (
    <>
      <h2>Newsletter</h2>
      <p className="sous">Visiteurs qui ont demandé à recevoir les activités et actualités du club.</p>
      <div className="bloc h-auto mb-3" style={{ maxWidth: 760 }}>
        <h3>{actifs.length} abonné{actifs.length > 1 ? 's' : ''} actif{actifs.length > 1 ? 's' : ''}{attente > 0 && <small className="text-brume"> · {attente} en attente de confirmation</small>}</h3>
        <p className="text-brume">
          {confirmation
            ? 'Chaque visiteur confirme son adresse en cliquant sur un lien reçu par e-mail ; les inscriptions non confirmées sont effacées au bout de 14 jours.'
            : 'L’envoi automatique d’e-mails n’est pas configuré : les inscriptions sont actives tout de suite, sans confirmation par e-mail.'}
          {' '}Pour écrire aux abonnés, copiez les adresses et collez-les dans le champ « Cci » (copie cachée) de votre message, jamais dans « À », afin de ne pas révéler les adresses des autres.
        </p>
        <div className="d-flex gap-2 flex-wrap">
          <Button size="sm" className="btn-facette" disabled={!actifs.length} onClick={() => void copier()}>Copier les adresses actives</Button>
          <a className="btn btn-ligne btn-sm" href="/api/admin/newsletter/export" download>Télécharger la liste (CSV)</a>
        </div>
      </div>
      <ul className="liste-gest">
        {abonnes.length ? abonnes.map(a => (
          <li key={a.id}>
            <div><b>{a.email}</b><small>Inscrit le {dateHeureFr(a.creeLe)} · {a.statut === 'actif' ? (a.verifie ? 'Confirmé par e-mail' : 'Actif, adresse non vérifiée') : 'En attente de confirmation'}</small></div>
            <div className="act"><Button variant="ligne" size="sm" onClick={() => setASupprimer(a)}>Supprimer</Button></div>
          </li>
        )) : <li><small>Aucun abonné pour le moment. Le formulaire d’inscription se trouve en bas de la page d’accueil.</small></li>}
      </ul>
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cet abonné ?" libelle="Supprimer"
        message={`${aSupprimer?.email ?? ''} sera retiré de la liste et ne recevra plus rien.`} onConfirmer={() => void supprimer()} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

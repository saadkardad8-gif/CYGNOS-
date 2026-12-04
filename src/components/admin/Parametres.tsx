'use client';
import { useState } from 'react';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

export default function Parametres({ nombre, recharger }: { nombre: number; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [confirmer, setConfirmer] = useState(false);
  const purger = async () => {
    setConfirmer(false);
    const r = await appel('/api/admin/candidatures', 'DELETE', { confirmer: true });
    if (r.ok) { notifier('Toutes les candidatures ont été supprimées.'); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  return (
    <>
      <h2>Paramètres</h2>
      <p className="sous">Sauvegarde et gestion des données.</p>
      <div className="bloc mb-3" style={{ maxWidth: 760 }}>
        <h3>Comptes et mots de passe</h3>
        <p className="text-brume mb-0">Créez un accès individuel par membre dans l’onglet « Comptes bureau ». Chaque mot de passe doit contenir au moins 14 caractères et est haché avant son stockage. Le mot de passe de démarrage dans <code>.env.local</code> sert uniquement à ouvrir l’administration avant la création du premier compte individuel.</p>
      </div>
      <div className="bloc" style={{ maxWidth: 760 }}>
        <h3>Données</h3>
        <p className="text-brume">Les candidatures sont conservées dans la base de données SQLite du serveur. Téléchargez régulièrement une sauvegarde.</p>
        <a className="btn btn-ligne btn-sm" href="/api/admin/sauvegarde" download>Télécharger une sauvegarde complète (JSON)</a>
        <div className="zone-danger">
          <b>Zone sensible</b>
          <p className="text-brume mt-1 mb-3">Supprime toutes les candidatures. Cette action est irréversible.</p>
          <button type="button" className="btn btn-danger btn-sm btn-facette" disabled={!nombre} onClick={() => setConfirmer(true)}>Supprimer toutes les candidatures</button>
        </div>
      </div>
      <ConfirmationModal ouvert={confirmer} titre="Supprimer toutes les candidatures ?" libelle="Tout supprimer"
        message={`${nombre} candidature${nombre > 1 ? 's seront supprimées définitivement' : ' sera supprimée définitivement'}. Pensez à télécharger une sauvegarde avant.`}
        onConfirmer={purger} onAnnuler={() => setConfirmer(false)} />
    </>
  );
}

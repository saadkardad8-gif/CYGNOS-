'use client';
import { useCallback, useEffect, useState } from 'react';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

type Evt = { seq: number; creeLe: string; acteur: string; action: string };
type Etat = { evenements: Evt[]; integrite: { ok: boolean; total: number; erreurAu?: number } };
const ACTIONS: Record<string, string> = {
  annonce_publiee: 'Bandeau d’annonce publié', annonce_retiree: 'Bandeau d’annonce retiré', connexion_reussie: 'Connexion réussie', connexion_nouvel_appareil: 'Connexion depuis un nouvel appareil', connexion_echec: 'Connexion refusée', connexion_bloquee: 'Connexion bloquée (trop d’échecs)', deconnexion: 'Déconnexion',
  premier_compte_cree: 'Premier compte créé', initialisation_echec: 'Initialisation refusée', compte_cree: 'Compte créé', compte_supprime: 'Compte supprimé',
  membre_cree: 'Membre ajouté', membre_modifie: 'Membre modifié', membre_supprime: 'Membre supprimé', equipe_importee: 'Bureau importé',
  candidature_nouvelle: 'Statut : nouvelle', candidature_en_cours: 'Statut : en cours', candidature_acceptee: 'Statut : acceptée', candidature_refusee: 'Statut : refusée',
  candidature_supprimee: 'Candidature supprimée', candidatures_purgees: 'Toutes les candidatures supprimées', export_csv: 'Export CSV', export_txt: 'Export du fichier texte des candidatures', sauvegarde_json: 'Sauvegarde téléchargée', sauvegarde_base: 'Base de données téléchargée', bienvenue_envoyee: 'Message de bienvenue envoyé', journal_reinitialise: 'Journal réinitialisé par l’encadrant',
  candidatures_refusees_purgees: 'Candidatures refusées supprimées (6 mois)', visites_reinitialisees: 'Compteur de visites remis à zéro', notification_push: 'Notification envoyée aux abonnés', connexion_2fa_echec: 'Code de double authentification refusé', acces_refuse: 'Accès refusé (droits insuffisants)', compte_active: 'Compte créé à partir de son empreinte', newsletter_export: 'Liste de la newsletter exportée', faq_question_modifiee: 'Question de la FAQ ajoutée ou modifiée', faq_question_supprimee: 'Question de la FAQ supprimée', faq_reponse_supprimee: 'Réponse à la FAQ supprimée', inscrit_supprime: 'Inscrit à un événement supprimé', inscrits_export: 'Liste des inscrits exportée', sondage_modifie: 'Sondage modifié', sondage_raz: 'Votes du sondage remis à zéro', newsletter_supprime: 'Abonné à la newsletter supprimé',
  cle_acces_ajoutee: 'Clé d’accès ajoutée', cle_acces_supprimee: 'Clé d’accès supprimée', cle_acces_echec: 'Clé d’accès : mot de passe incorrect', compte_2fa_reinitialisee: 'Double authentification et clés d’accès réinitialisées'
};

function JournalSecurite({ tick = 0 }: { tick?: number }) {
  const notifier = useToast();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [majLe, setMajLe] = useState<Date | null>(null);
  const charger = useCallback(async (manuel = false) => {
    setEnCours(true);
    const r = await appel('/api/admin/journal');
    setEnCours(false);
    if (r.ok) {
      setEtat(r.data as Etat); setMajLe(new Date());
      if (manuel) notifier('Journal actualisé.');
    } else if (manuel) notifier(r.status === 401 || r.status === 403 ? 'Session expirée : reconnectez-vous.' : (r.data.erreur ?? 'Actualisation impossible.'), 'erreur');
  }, [notifier]);
  useEffect(() => { void charger(); }, [charger]);
  useEffect(() => { if (tick > 0) void charger(); }, [tick, charger]);
  const [confirmerRaz, setConfirmerRaz] = useState(false);
  const repartirAZero = async () => {
    setConfirmerRaz(false);
    setEnCours(true);
    const copie = await appel('/api/admin/journal?export=1');
    if (!copie.ok) { setEnCours(false); notifier('Copie du journal impossible : rien n’a été effacé.', 'erreur'); return; }
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(new Blob([JSON.stringify(copie.data, null, 2)], { type: 'application/json' }));
    lien.download = `journal-securite-cygnos-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(lien); lien.click(); lien.remove();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
    const r = await appel('/api/admin/journal', 'POST', { confirmer: true });
    setEnCours(false);
    if (r.ok) { notifier('Journal remis à zéro. Une copie a été téléchargée.'); await charger(); }
    else notifier(r.data.erreur ?? 'Réinitialisation impossible.', 'erreur');
  };
  if (!etat) return null;
  const { integrite } = etat;
  return (
    <div className="bloc h-auto mt-3" style={{ maxWidth: 760 }}>
      <h3>Journal de sécurité</h3>
      <p className={integrite.ok ? 'mb-2' : 'mb-2 text-danger'}>
        {integrite.ok
          ? `Intégrité vérifiée : ${integrite.total} événement${integrite.total > 1 ? 's' : ''}.`
          : `Alerte : le journal a été modifié (anomalie à l’événement n° ${integrite.erreurAu}).`}
      </p>
      <ul className="list-unstyled text-brume mb-2" style={{ fontSize: '.9rem' }}>
        {etat.evenements.slice(0, 10).map(e => (
          <li key={e.seq}>{new Date(e.creeLe).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' })} – {ACTIONS[e.action] ?? e.action}</li>
        ))}
        {!etat.evenements.length && <li>Aucun événement pour le moment.</li>}
      </ul>
      <div className="d-flex align-items-center gap-3 flex-wrap">
        <button type="button" className="btn btn-ligne btn-sm" disabled={enCours} onClick={() => void charger(true)}>{enCours ? 'Actualisation…' : 'Actualiser'}</button>
        <button type="button" className="btn btn-ligne btn-sm" disabled={enCours} onClick={() => setConfirmerRaz(true)}>Repartir à zéro</button>
        {majLe && <small className="text-brume">Dernière mise à jour : {majLe.toLocaleTimeString('fr-FR')}</small>}
      </div>
      <ConfirmationModal ouvert={confirmerRaz} titre="Remettre le journal à zéro ?"
        message="Une copie complète du journal est d’abord téléchargée sur votre appareil, puis tous les événements sont effacés. Le nouveau journal commence par une ligne « Journal réinitialisé par l’encadrant »."
        libelle="Télécharger la copie et repartir à zéro" onConfirmer={() => void repartirAZero()} onAnnuler={() => setConfirmerRaz(false)} />
    </div>
  );
}

export default function Parametres({ nombre, recharger, tick = 0 }: { nombre: number; recharger: () => Promise<void>; tick?: number }) {
  const notifier = useToast();
  const [confirmer, setConfirmer] = useState(false);
  // Rappel de sauvegarde : date de la dernière copie téléchargée (undefined = en cours de lecture, null = jamais).
  const [derniere, setDerniere] = useState<string | null | undefined>(undefined);
  const lireDerniere = useCallback(async () => {
    const r = await appel('/api/admin/sauvegarde?statut=1');
    if (r.ok) setDerniere((r.data as { derniere: string | null }).derniere);
  }, []);
  useEffect(() => { void lireDerniere(); }, [lireDerniere]);
  const jours = derniere ? Math.floor((Date.now() - Date.parse(derniere)) / 86400000) : null;
  const rappel = derniere === undefined ? null
    : derniere === null ? { ancien: true, texte: 'Aucune sauvegarde n’a encore été téléchargée.' }
    : { ancien: jours! >= 7, texte: `Dernière sauvegarde téléchargée : ${new Date(derniere).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} (${jours === 0 ? 'aujourd’hui' : `il y a ${jours} jour${jours! > 1 ? 's' : ''}`}).` };
  const purger = async () => {
    setConfirmer(false);
    const r = await appel('/api/admin/candidatures', 'DELETE', { confirmer: true });
    if (r.ok) { notifier('Toutes les candidatures ont été supprimées.'); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  return (
    <>
      <h2>Paramètres</h2>
      <p className="sous">Sauvegarde et gestion des données.</p>
      <div className="bloc h-auto mb-3" style={{ maxWidth: 760 }}>
        <h3>Comptes et mots de passe</h3>
        <p className="text-brume mb-0">L’accès à l’administration est réservé à l’encadrant, au président et au webmaster. Chaque mot de passe contient au moins 14 caractères et est haché avant son stockage. Le mot de passe de démarrage, défini dans la variable <code>ADMIN_PASSWORD</code> du serveur, sert uniquement à créer le premier compte.</p>
      </div>
      <div className="bloc h-auto" style={{ maxWidth: 760 }}>
        <h3>Données</h3>
        <p className="text-brume">Les candidatures sont conservées dans une base SQLite, sur le disque du serveur : elles restent en place à chaque mise à jour du site. Les candidatures refusées sont supprimées automatiquement 6 mois après leur refus. Téléchargez régulièrement une sauvegarde.</p>
        {rappel && <p className={rappel.ancien ? 'text-danger' : 'text-brume'} role={rappel.ancien ? 'alert' : undefined}>{rappel.texte}{rappel.ancien && ' Pensez à en télécharger une.'}</p>}
        <a className="btn btn-ligne btn-sm me-2" href="/api/admin/sauvegarde" download onClick={() => setTimeout(() => void lireDerniere(), 2500)}>Télécharger une sauvegarde complète (JSON)</a>
        <a className="btn btn-ligne btn-sm" href="/api/admin/sauvegarde-base" download onClick={() => setTimeout(() => void lireDerniere(), 2500)}>Télécharger le fichier de la base (.db)</a>
        <div className="zone-danger">
          <b>Zone sensible</b>
          <p className="text-brume mt-1 mb-3">Supprime toutes les candidatures. Cette action est irréversible.</p>
          <button type="button" className="btn btn-danger btn-sm btn-facette" disabled={!nombre} onClick={() => setConfirmer(true)}>Supprimer toutes les candidatures</button>
        </div>
      </div>
      <JournalSecurite tick={tick} />
      <ConfirmationModal ouvert={confirmer} titre="Supprimer toutes les candidatures ?" libelle="Tout supprimer"
        message={`${nombre} candidature${nombre > 1 ? 's seront supprimées définitivement' : ' sera supprimée définitivement'}. Pensez à télécharger une sauvegarde avant.`}
        onConfirmer={purger} onAnnuler={() => setConfirmer(false)} />
    </>
  );
}

// Alertes de sécurité envoyées au webmaster. Facultatif : sans variable d'environnement, rien n'est envoyé.
//  - ALERTE_TELEGRAM_TOKEN + ALERTE_TELEGRAM_CHAT : un bot Telegram
//  - ALERTE_WEBHOOK_URL : un webhook Discord ou Slack
// Le message ne contient jamais d'adresse IP, de mot de passe ni de donnée de candidature. Ce fichier n'est importé que par le serveur.
import { lireCompteAdminParId } from './db';

const EVENEMENTS: Record<string, string> = {
  connexion_reussie: 'Connexion à l’administration',
  connexion_nouvel_appareil: 'Connexion depuis un nouvel appareil',
  connexion_bloquee: 'Connexion bloquée après trop d’échecs',
  cle_acces_ajoutee: 'Clé d’accès ajoutée à un compte',
  cle_acces_supprimee: 'Clé d’accès supprimée d’un compte',
  connexion_2fa_echec: 'Code de double authentification refusé',
  acces_refuse: 'Accès refusé : un compte a tenté une action non autorisée',
  premier_compte_cree: 'Premier compte administrateur créé',
  compte_active: 'Compte administrateur créé',
  journal_reinitialise: 'Journal de sécurité remis à zéro',
  sauvegarde_json: 'Sauvegarde complète téléchargée',
  sauvegarde_base: 'Fichier de base de données téléchargé',
  bienvenue_envoyee: 'Message de bienvenue envoyé à un nouveau membre',
  candidatures_purgees: 'Toutes les candidatures supprimées',
  candidatures_refusees_purgees: 'Candidatures refusées supprimées automatiquement'
};

/** Envoie l'alerte en arrière-plan : une panne du service d'alerte ne bloque jamais le site. */
export function alerter(action: string, acteur = '', cible = ''): void {
  const libelle = EVENEMENTS[action];
  const telegram = process.env.ALERTE_TELEGRAM_TOKEN?.trim(); const chat = process.env.ALERTE_TELEGRAM_CHAT?.trim();
  const webhook = process.env.ALERTE_WEBHOOK_URL?.trim();
  if (!libelle || !((telegram && chat) || webhook)) return;
  let nom = '';
  try { if (acteur && acteur !== 'anonyme' && acteur !== 'demarrage' && acteur !== 'systeme') nom = lireCompteAdminParId(acteur)?.nom ?? ''; } catch { /* nom facultatif */ }
  const detail = action === 'acces_refuse' || action.endsWith('_purgees') ? (cible ? ` (${cible})` : '') : '';
  const texte = `CYGNOS – ${libelle}${nom ? ` – ${nom}` : ''}${detail} – ${new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca', dateStyle: 'short', timeStyle: 'short' })}`;
  const options = (corps: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps), signal: AbortSignal.timeout(4000) });
  if (telegram && chat) void fetch(`https://api.telegram.org/bot${telegram}/sendMessage`, options({ chat_id: chat, text: texte })).catch(() => {});
  if (webhook) void fetch(webhook, options({ content: texte, text: texte })).catch(() => {});
}

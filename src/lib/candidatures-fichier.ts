// Réception des candidatures dans un simple fichier texte. Aucune base de données, aucun lien avec l'administration :
// le formulaire public ne peut ni lire ni modifier quoi que ce soit d'autre sur le site. Ce fichier n'est importé que par le serveur.
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const TAILLE_MAX = 5 * 1024 * 1024; // au-delà, on refuse de nouvelles candidatures plutôt que de remplir le disque
const MAX_CHAMP = 1200;

/** Fichier des candidatures : à côté de la base (même dossier persistant), ou l'emplacement donné par CANDIDATURES_FICHIER. */
export const cheminFichier = () => process.env.CANDIDATURES_FICHIER
  ? resolve(/*turbopackIgnore: true*/ process.env.CANDIDATURES_FICHIER)
  : join(dirname(resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH || './data/cygnos_bastion.db')), 'candidatures.txt');

/** Une valeur = une seule ligne : sans retour à la ligne ni caractère de contrôle, un visiteur ne peut pas fabriquer de fausses lignes ou de fausses candidatures. */
export const propre = (v: unknown) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, MAX_CHAMP);

// Limite de débit gardée en mémoire (rien n'est écrit en base) : 5 candidatures par heure et par adresse IP, 200 au total.
const compteurs = new Map<string, { n: number; debut: number }>();
export function limiteAtteinte(cle: string, max: number, fenetreMs = 3_600_000): boolean {
  const now = Date.now();
  if (compteurs.size > 5000) for (const [k, v] of compteurs) if (now - v.debut > fenetreMs) compteurs.delete(k);
  const c = compteurs.get(cle);
  if (!c || now - c.debut > fenetreMs) { compteurs.set(cle, { n: 1, debut: now }); return false; }
  c.n++;
  return c.n > max;
}

export type CandidatureTexte = {
  nom: string; email: string; telephone: string; campus: string; filiere: string; annee: string; niveau: string;
  domaines: string[]; motivation: string; question: string; newsletter: boolean; reponses: Record<string, string>;
};

/** Ajoute la candidature à la fin du fichier. Renvoie « plein » si le fichier a atteint sa taille maximale. */
export function enregistrerCandidature(c: CandidatureTexte): 'ok' | 'plein' {
  const chemin = cheminFichier();
  mkdirSync(dirname(chemin), { recursive: true, mode: 0o700 });
  if (existsSync(chemin) && statSync(chemin).size > TAILLE_MAX) return 'plein';
  const reponses = Object.entries(c.reponses).map(([q, r]) => `${propre(q).slice(0, 60)} = ${propre(r)}`).filter(l => l.length > 4).join(' | ');
  const bloc = [
    '==== CANDIDATURE ====',
    `Date : ${new Date().toISOString()}`,
    `Nom : ${propre(c.nom)}`,
    `E-mail : ${propre(c.email)}`,
    `Téléphone : ${propre(c.telephone)}`,
    `Campus : ${propre(c.campus)}`,
    `Filière : ${propre(c.filiere)}`,
    `Année : ${propre(c.annee)}`,
    `Niveau : ${propre(c.niveau)}`,
    `Domaines : ${c.domaines.map(propre).join(', ')}`,
    `Motivation : ${propre(c.motivation)}`,
    `Question : ${propre(c.question)}`,
    `Newsletter : ${c.newsletter ? 'oui' : 'non'}`,
    `Réponses : ${reponses}`,
    '', ''
  ].join('\n');
  const neuf = !existsSync(chemin);
  appendFileSync(chemin, bloc, { encoding: 'utf8', mode: 0o600 });
  if (neuf && process.platform !== 'win32') chmodSync(chemin, 0o600);
  return 'ok';
}

/** Taille actuelle du fichier, en octets (0 s'il n'existe pas encore) : sert à vérifier dans les journaux qu'une candidature a bien été écrite. */
export const tailleFichier = () => { try { return statSync(cheminFichier()).size; } catch { return 0; } };

/** Contenu du fichier pour le téléchargement par l'administration (chemin fixe, aucune entrée utilisateur) ; null s'il n'existe pas encore. */
export const lireFichier = (): string | null => { try { return readFileSync(cheminFichier(), 'utf8'); } catch { return null; } };

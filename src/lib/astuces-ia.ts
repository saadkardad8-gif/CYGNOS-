// Série d'astuces du mois, écrite par l'IA. Fichier réservé au serveur.
// Toutes les 4 semaines, Claude écrit 28 nouvelles astuces (une par jour). Elles sont gardées dans la table `meta`.
// Si la clé API est absente, si l'appel échoue ou si la réponse est invalide, le site continue avec la série actuelle, puis avec les 25 astuces écrites à la main.
import { z } from 'zod';
import { db } from './db';
import { ASTUCES, type Astuce } from './astuces';
import { appelerClaude, iaActive, modeleAstuces, texteDe } from './ia';

export const DUREE_SERIE_JOURS = 28;
const NB_ASTUCES = 28;
const ESSAI_ESPACE_MS = 6 * 3600 * 1000; // après un échec, on réessaie au plus toutes les 6 heures

export type SerieAstuces = { debut: string; astuces: Astuce[]; modele: string };

const lireMeta = (cle: string) => (db().prepare('SELECT valeur FROM meta WHERE cle = ?').get(cle) as { valeur: string } | undefined)?.valeur;
const ecrireMeta = (cle: string, valeur: string) => { db().prepare('INSERT OR REPLACE INTO meta (cle, valeur) VALUES (?, ?)').run(cle, valeur); };

const propre = (t: string) => t.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const schemaAstuce = z.object({ titre: z.string().transform(propre).pipe(z.string().min(8).max(90)), texte: z.string().transform(propre).pipe(z.string().min(40).max(290)) })
  .refine(a => !/https?:|www\.|@/i.test(a.titre + a.texte), 'pas de lien ni d’adresse');

/** Valide la réponse de l'IA : 28 astuces uniques, sans lien. Renvoie null si quoi que ce soit cloche. */
export function lireAstucesIa(brut: string): Astuce[] | null {
  const debut = brut.indexOf('['), fin = brut.lastIndexOf(']');
  if (debut < 0 || fin <= debut) return null;
  let json: unknown;
  try { json = JSON.parse(brut.slice(debut, fin + 1)); } catch { return null; }
  const r = z.array(schemaAstuce).length(NB_ASTUCES).safeParse(json);
  if (!r.success) return null;
  const vus = new Set(r.data.map(a => a.titre.toLocaleLowerCase('fr')));
  return vus.size === NB_ASTUCES ? r.data : null;
}

export function lireSerieAstuces(): SerieAstuces | null {
  try {
    const v = lireMeta('astuces_serie');
    if (!v) return null;
    const s = JSON.parse(v) as SerieAstuces;
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(s.debut) && Array.isArray(s.astuces) && s.astuces.length >= 7 && s.astuces.every(a => typeof a.titre === 'string' && typeof a.texte === 'string');
    return ok ? s : null;
  } catch { return null; }
}

const joursEntre = (a: string, b: string) => Math.floor((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

export function serieAExpire(aujourdhui: string, serie: SerieAstuces | null): boolean {
  return !serie || joursEntre(serie.debut, aujourdhui) >= DUREE_SERIE_JOURS;
}

let enCours = false;
/** Écrit la série suivante en arrière-plan. Ne lève jamais d'erreur : en cas d'échec, la série actuelle continue. */
export async function renouvelerSerieAstuces(aujourdhui: string): Promise<void> {
  if (!iaActive() || process.env.ASTUCES_IA === '0' || enCours) return;
  try {
    const dernier = Number(lireMeta('astuces_essai') ?? 0);
    if (Date.now() - dernier < ESSAI_ESPACE_MS) return; // verrou aussi valable entre plusieurs processus
    ecrireMeta('astuces_essai', String(Date.now()));
  } catch { return; }
  enCours = true;
  try {
    const anciennes = [...(lireSerieAstuces()?.astuces ?? []), ...ASTUCES].map(a => a.titre);
    const reponse = await appelerClaude({
      modele: modeleAstuces(), maxTokens: 6000, temperature: 0.8, delaiMs: 90000,
      systeme: 'Tu écris les astuces de cybersécurité du site CYGNOS, le club de cybersécurité de l’école ISGA (Maroc). Lectorat : étudiants, tutoiement, ton simple et direct. Tu réponds uniquement par un tableau JSON, sans texte autour.',
      messages: [{ role: 'user', content:
        `Écris ${NB_ASTUCES} astuces de cybersécurité, une par jour pour les 4 prochaines semaines.\n` +
        'Chaque astuce : {"titre": "...", "texte": "..."}. Le titre fait 90 caractères au plus. Le texte fait 1 à 2 phrases (290 caractères au plus), concret et applicable tout de suite, exact techniquement.\n' +
        'Varie les thèmes : mots de passe et double authentification, phishing et arnaques, téléphone, Wi-Fi, réseaux sociaux et vie privée, sauvegardes, mises à jour, bonnes pratiques de développement, éthique du hacking, vie étudiante et numérique.\n' +
        'Pas de lien, pas d’adresse e-mail, pas de nom de marque en publicité, pas de chiffre inventé. Pas de conseil dangereux ni d’instruction d’attaque.\n' +
        `Titres à ne pas reprendre :\n${anciennes.map(t => `- ${t}`).join('\n')}\n` +
        `Réponds par un tableau JSON de ${NB_ASTUCES} objets.` }]
    });
    const astuces = lireAstucesIa(texteDe(reponse));
    if (!astuces) { console.error('[astuces] réponse de l’IA invalide : série conservée'); return; }
    ecrireMeta('astuces_serie', JSON.stringify({ debut: aujourdhui, astuces, modele: modeleAstuces() } satisfies SerieAstuces));
  } catch (e) {
    console.error('[astuces] génération impossible :', e instanceof Error ? e.message : 'erreur');
  } finally { enCours = false; }
}

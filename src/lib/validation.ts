import { z } from 'zod';
import { ANNEES, CAMPUS, DIFFICULTES, DOMAINE_IDS, NIVEAUX, STATUTS, TYPES_EVT, TYPES_RESSOURCE } from './data';
import { ROLE_IDS } from './roles';
import { aujourdhuiMaroc } from './dates';

const texte = (min: number, max: number, msgMin: string, msgMax = `Ce champ ne peut pas dépasser ${max} caractères.`) =>
  z.string({ error: msgMin }).trim().min(min, msgMin).max(max, msgMax);
const choix = <T extends [string, ...string[]]>(valeurs: T, msg: string) =>
  z.enum(valeurs, { error: msg });

export const candidatureSchema = z.object({
  nom: texte(3, 80, 'Veuillez saisir votre nom complet (au moins 3 caractères).')
    .refine(v => /\p{L}/u.test(v), 'Veuillez saisir votre nom complet (au moins 3 caractères).'),
  email: texte(5, 120, 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.')
    .toLowerCase()
    .refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.'),
  telephone: texte(8, 24, 'Veuillez saisir un numéro de téléphone valide, par exemple 06 12 34 56 78.')
    .refine(v => /^\+?\d{8,15}$/.test(v.replace(/[\s.\-()]/g, '')), 'Veuillez saisir un numéro de téléphone valide, par exemple 06 12 34 56 78.'),
  campus: choix(CAMPUS as unknown as [string, ...string[]], 'Veuillez sélectionner votre campus.'),
  filiere: texte(2, 80, 'Veuillez indiquer votre filière d’études.'),
  annee: choix(ANNEES as unknown as [string, ...string[]], 'Veuillez sélectionner votre année d’études.'),
  niveau: choix(NIVEAUX.map(n => n.id) as unknown as [string, ...string[]], 'Veuillez sélectionner votre niveau en cybersécurité.'),
  motivation: texte(30, 1000, 'Expliquez votre motivation en au moins 30 caractères.', 'Votre motivation ne peut pas dépasser 1000 caractères.'),
  domaines: z.array(z.enum(DOMAINE_IDS, { error: 'Domaine inconnu.' }), { error: 'Sélectionnez au moins un domaine qui vous intéresse.' })
    .min(1, 'Sélectionnez au moins un domaine qui vous intéresse.').max(DOMAINE_IDS.length),
  /** Question facultative pour le bureau, envoyée avec la candidature (elle arrive dans les messages de l'administration). */
  question: z.string().trim().max(1000, 'Votre question ne peut pas dépasser 1000 caractères.')
    .refine(v => v === '' || v.length >= 10, 'Votre question doit contenir au moins 10 caractères, ou restez sur un champ vide.').default(''),
  /** Réponses facultatives aux questions du club, indexées par identifiant de question. */
  reponses: z.record(z.string().max(60), z.string().trim().max(500, 'Une réponse ne peut pas dépasser 500 caractères.'), { error: 'Réponses illisibles.' })
    .refine(r => Object.keys(r).length <= 40, 'Trop de réponses.').default({}),
  /** Case facultative : inscrit aussi l'adresse e-mail à la newsletter du club. */
  newsletter: z.boolean().default(false),
  consent: z.literal(true, { error: 'Vous devez accepter le traitement de vos informations pour envoyer votre candidature.' }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});
export type CandidatureSaisie = z.infer<typeof candidatureSchema>;

export const statutSchema = z.object({
  statut: choix(Object.keys(STATUTS) as [string, ...string[]], 'Statut inconnu.')
});

export const evenementSchema = z.object({
  titre: texte(3, 120, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  type: choix(TYPES_EVT as unknown as [string, ...string[]], 'Type d’événement inconnu.'),
  date: z.string().trim().refine(v => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'La date doit être au format AAAA-MM-JJ.').default(''),
  lieu: z.string().trim().max(80, 'Le lieu ne peut pas dépasser 80 caractères.').default(''),
  description: z.string().trim().max(300, 'La description ne peut pas dépasser 300 caractères.').default(''),
  places: z.number({ error: 'Indiquez un nombre de places.' }).int('Indiquez un nombre entier.').min(0, 'Le nombre de places ne peut pas être négatif.').max(500, '500 places au maximum.').default(0)
});

const MSG_NOM = 'Veuillez saisir votre nom complet (au moins 3 caractères).';
const MSG_EMAIL = 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.';
/** Inscription à un événement : nom, adresse e-mail et consentement explicite. */
export const inscriptionEvenementSchema = z.object({
  nom: texte(3, 80, MSG_NOM).refine(v => /\p{L}/u.test(v), MSG_NOM),
  email: texte(5, 120, MSG_EMAIL).toLowerCase().refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), MSG_EMAIL),
  consent: z.literal(true, { error: 'Cochez la case pour confirmer votre inscription.' }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});

/** Réponse d'un visiteur à une question de la FAQ (anonyme). */
export const reponseFaqSchema = z.object({
  questionId: z.string({ error: 'Question introuvable.' }).uuid('Question introuvable.'),
  reponse: texte(5, 500, 'Votre réponse doit contenir au moins 5 caractères.', 'Votre réponse ne peut pas dépasser 500 caractères.'),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});
export const questionFaqSchema = z.object({
  question: texte(5, 200, 'Saisissez une question d’au moins 5 caractères.', 'La question ne peut pas dépasser 200 caractères.')
});

/** Vote du sondage : jusqu'à 3 thèmes et une idée libre ; au moins l'un des deux. */
export const sondageSchema = z.object({
  options: z.array(z.string().uuid('Choix invalide.'), { error: 'Choix invalide.' }).max(3, 'Choisissez 3 thèmes au maximum.').default([]),
  suggestion: z.string().trim().max(80, 'Votre idée ne peut pas dépasser 80 caractères.').default('').transform(v => v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
}).refine(v => v.options.length > 0 || v.suggestion !== '', { path: ['options'], message: 'Choisissez au moins un thème ou proposez une idée.' });

/** Gestion du sondage par le bureau. */
export const optionSondageSchema = z.object({
  libelle: texte(3, 80, 'Veuillez saisir un thème d’au moins 3 caractères.'),
  actif: z.boolean({ error: 'Valeur invalide.' }).default(true)
});
export const actionSondageSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ajouter'), libelle: texte(3, 80, 'Veuillez saisir un thème d’au moins 3 caractères.') }),
  z.object({ action: z.literal('adopter'), texte: texte(3, 80, 'Idée introuvable.') }),
  z.object({ action: z.literal('ecarter'), texte: texte(3, 80, 'Idée introuvable.') }),
  z.object({ action: z.literal('raz'), confirmer: z.literal(true, { error: 'Confirmation requise.' }) })
]);

/** Inscription à la newsletter : une adresse e-mail et le consentement explicite. */
export const newsletterSchema = z.object({
  email: texte(5, 120, 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.')
    .toLowerCase()
    .refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.'),
  consent: z.literal(true, { error: 'Cochez la case pour accepter de recevoir les actualités du club.' }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});

export const membreSchema = z.object({
  prenom: z.string().trim().max(40, 'Le prénom ne peut pas dépasser 40 caractères.').default(''),
  nom: z.string().trim().max(80, 'Le nom ne peut pas dépasser 80 caractères.').default(''),
  role: texte(2, 80, 'Veuillez indiquer la fonction du membre.'),
  email: z.string().trim().toLowerCase().max(120, 'L’adresse e-mail ne peut pas dépasser 120 caractères.')
    .refine(x => x === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@edu.isga.ma.').default(''),
  presentation: z.string().trim().max(300, 'La présentation ne peut pas dépasser 300 caractères.').default('')
}).transform(m => ({ ...m, nom: m.prenom ? `${m.prenom} ${m.nom}`.trim() : m.nom })); // « nom » enregistré = nom complet, comme avant

export const roleSchema = z.object({ roleAcces: choix(ROLE_IDS as unknown as [string, ...string[]], 'Rôle inconnu.') });

export const actualiteSchema = z.object({
  titre: texte(3, 120, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  contenu: texte(10, 2000, 'Le texte doit contenir au moins 10 caractères.', 'Le texte ne peut pas dépasser 2000 caractères.'),
  publie: z.boolean({ error: 'Valeur invalide.' }).default(true)
});

export const contactSchema = z.object({
  nom: texte(2, 80, 'Veuillez saisir votre nom.'),
  email: texte(5, 120, 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.')
    .toLowerCase().refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.'),
  sujet: texte(3, 120, 'Indiquez le sujet de votre message (au moins 3 caractères).'),
  message: texte(20, 2000, 'Votre message doit contenir au moins 20 caractères.', 'Votre message ne peut pas dépasser 2000 caractères.'),
  consent: z.literal(true, { error: 'Vous devez accepter que le club utilise ces informations pour vous répondre.' }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});

export const defiSchema = z.object({
  titre: texte(3, 100, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  categorie: choix(DOMAINE_IDS, 'Catégorie inconnue.'),
  difficulte: choix(Object.keys(DIFFICULTES) as [string, ...string[]], 'Difficulté inconnue.'),
  points: z.number({ error: i => (i.input === undefined ? 'Indiquez les points.' : 'Indiquez un nombre de points.') }).int('Indiquez un nombre entier.').min(1, 'Au moins 1 point.').max(1000, '1000 points au maximum.'),
  description: z.string().trim().max(600, 'La description ne peut pas dépasser 600 caractères.').default(''),
  publie: z.boolean({ error: 'Valeur invalide.' }).default(true)
});
export const resolutionSchema = z.object({
  defiId: z.string().uuid('Choisissez un défi.'),
  participant: texte(2, 60, 'Saisissez le nom du participant (au moins 2 caractères).')
});

export const ressourceSchema = z.object({
  titre: texte(3, 120, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  url: z.string({ error: 'Saisissez un lien complet qui commence par https://' }).trim().max(300, 'Le lien ne peut pas dépasser 300 caractères.')
    .refine(v => { try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } }, 'Saisissez un lien complet qui commence par https://'),
  categorie: choix(DOMAINE_IDS, 'Catégorie inconnue.'),
  type: choix(TYPES_RESSOURCE as unknown as [string, ...string[]], 'Type inconnu.'),
  niveau: choix(NIVEAUX.map(n => n.id) as unknown as [string, ...string[]], 'Niveau inconnu.'),
  description: z.string().trim().max(240, 'La description ne peut pas dépasser 240 caractères.').default('')
});

export type Erreurs = Record<string, string>;
export function erreursParChamp(err: z.ZodError): Erreurs {
  const out: Erreurs = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? 'general'); if (!out[k]) out[k] = i.message; }
  return out;
}

/** Bandeau d'annonce : texte court, lien facultatif (adresse https, ou ancre du site comme #rejoindre). */
export const annonceSchema = z.object({
  actif: z.boolean({ error: 'Valeur invalide.' }),
  texte: z.string({ error: 'Texte invalide.' }).trim().max(160, 'Le texte ne peut pas dépasser 160 caractères.'),
  lien: z.string({ error: 'Lien invalide.' }).trim().max(300, 'Le lien est trop long.')
    .refine(v => v === '' || /^https:\/\/[^\s]+$/i.test(v) || /^#[a-z0-9-]{1,40}$/i.test(v), 'Le lien doit commencer par https:// ou être une ancre du site, par exemple #rejoindre.')
}).refine(a => !a.actif || a.texte.length >= 3, { message: 'Écrivez un texte d’au moins 3 caractères pour afficher le bandeau.', path: ['texte'] });

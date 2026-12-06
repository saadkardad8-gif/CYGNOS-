import { z } from 'zod';
import { ANNEES, CAMPUS, DIFFICULTES, DOMAINE_IDS, NIVEAUX, STATUTS, TYPES_EVT, TYPES_RESSOURCE } from './data';
import { ROLE_IDS } from './roles';

const texte = (min: number, max: number, msgMin: string, msgMax = `Ce champ ne peut pas dépasser ${max} caractères.`) =>
  z.string({ required_error: msgMin, invalid_type_error: msgMin }).trim().min(min, msgMin).max(max, msgMax);
const choix = <T extends [string, ...string[]]>(valeurs: T, msg: string) =>
  z.enum(valeurs, { errorMap: () => ({ message: msg }) });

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
  domaines: z.array(z.enum(DOMAINE_IDS), { required_error: 'Sélectionnez au moins un domaine qui vous intéresse.', invalid_type_error: 'Sélectionnez au moins un domaine qui vous intéresse.' })
    .min(1, 'Sélectionnez au moins un domaine qui vous intéresse.').max(DOMAINE_IDS.length),
  consent: z.literal(true, { errorMap: () => ({ message: 'Vous devez accepter le traitement de vos informations pour envoyer votre candidature.' }) }),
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
  description: z.string().trim().max(300, 'La description ne peut pas dépasser 300 caractères.').default('')
});

/** Inscription à la newsletter : une adresse e-mail et le consentement explicite. */
export const newsletterSchema = z.object({
  email: texte(5, 120, 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.')
    .toLowerCase()
    .refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.'),
  consent: z.literal(true, { errorMap: () => ({ message: 'Cochez la case pour accepter de recevoir les actualités du club.' }) }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});

/** Compte à rebours de l'accueil : une date vide (ou un libellé vide) laisse la carte à l'état « date à annoncer ». */
export const reboursSchema = z.object({
  date: z.string().trim().refine(v => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + 'T00:00:00Z').getTime())), 'La date doit être au format AAAA-MM-JJ.').default(''),
  titre: z.string().trim().max(80, 'Le libellé ne peut pas dépasser 80 caractères.').default('')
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
  publie: z.boolean().default(true)
});

export const contactSchema = z.object({
  nom: texte(2, 80, 'Veuillez saisir votre nom.'),
  email: texte(5, 120, 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.')
    .toLowerCase().refine(v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Veuillez saisir une adresse e-mail valide, par exemple prenom.nom@exemple.com.'),
  sujet: texte(3, 120, 'Indiquez le sujet de votre message (au moins 3 caractères).'),
  message: texte(20, 2000, 'Votre message doit contenir au moins 20 caractères.', 'Votre message ne peut pas dépasser 2000 caractères.'),
  consent: z.literal(true, { errorMap: () => ({ message: 'Vous devez accepter que le club utilise ces informations pour vous répondre.' }) }),
  site: z.string().optional() // champ piège anti-robots : doit rester vide
});

export const defiSchema = z.object({
  titre: texte(3, 100, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  categorie: choix(DOMAINE_IDS, 'Catégorie inconnue.'),
  difficulte: choix(Object.keys(DIFFICULTES) as [string, ...string[]], 'Difficulté inconnue.'),
  points: z.number({ required_error: 'Indiquez les points.', invalid_type_error: 'Indiquez un nombre de points.' }).int('Indiquez un nombre entier.').min(1, 'Au moins 1 point.').max(1000, '1000 points au maximum.'),
  description: z.string().trim().max(600, 'La description ne peut pas dépasser 600 caractères.').default(''),
  publie: z.boolean().default(true)
});
export const resolutionSchema = z.object({
  defiId: z.string().uuid('Choisissez un défi.'),
  participant: texte(2, 60, 'Saisissez le nom du participant (au moins 2 caractères).')
});

export const ressourceSchema = z.object({
  titre: texte(3, 120, 'Veuillez saisir un titre d’au moins 3 caractères.'),
  url: z.string().trim().max(300, 'Le lien ne peut pas dépasser 300 caractères.')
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

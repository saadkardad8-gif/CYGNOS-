import { z } from 'zod';
import { ANNEES, CAMPUS, DOMAINE_IDS, NIVEAUX, STATUTS, TYPES_EVT } from './data';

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

export const membreSchema = z.object({
  nom: z.string().trim().max(80, 'Le nom ne peut pas dépasser 80 caractères.').default(''),
  role: texte(2, 80, 'Veuillez indiquer la fonction du membre.')
});

export type Erreurs = Record<string, string>;
export function erreursParChamp(err: z.ZodError): Erreurs {
  const out: Erreurs = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? 'general'); if (!out[k]) out[k] = i.message; }
  return out;
}

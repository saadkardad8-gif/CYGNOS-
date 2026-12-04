// Politique des mots de passe saisis par les utilisateurs. Code pur : utilisé côté serveur (qui fait foi) et dans le navigateur (aide à la saisie).

export const LONGUEUR_MIN = 14;
export const LONGUEUR_MAX = 128;
/** Une phrase de passe d'au moins 24 caractères n'a pas besoin de mélanger les types de caractères. */
export const LONGUEUR_PHRASE = 24;

const COURANTS = [
  'password', 'passw0rd', 'motdepasse', 'azertyuiop', 'azerty', 'qwertyuiop', 'qwerty', 'azerty123', 'qwerty123',
  'administrateur', 'administrator', 'admin', 'letmein', 'welcome', 'bienvenue', 'iloveyou', 'jetaime', 'soleil',
  'marseille', 'football', 'doudou', 'princesse', 'dragon', 'monkey', 'master', 'superman', 'trustno1',
  'cygnos', 'isga', 'ismail', 'maroc', 'morocco', 'casablanca', 'rabat', 'marrakech', 'hacker', 'cybersecurite',
  'cybersecurity', 'changeme', 'changeit', 'default', 'secret', 'login', 'abc123', '123456', '12345678', '123456789',
  '1234567890', '0123456789', '1q2w3e4r', 'zaq12wsx', 'azertyazerty', 'motdepasse123', 'password123'
];
const SUITES = ['abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', '0123456789', '9876543210', 'azertyuiopqsdfghjklmwxcvbn', 'qwertyuiopasdfghjklzxcvbnm'];

const leet = (t: string) => t.replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[$5]/g, 's').replace(/7/g, 't');
/** Passe en minuscules, sans accents, et remplace les astuces courantes (@ → a, 0 → o, 3 → e…). */
function normaliser(texte: string): string {
  return leet(texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
}

export interface Classes { minuscule: boolean; majuscule: boolean; chiffre: boolean; symbole: boolean }
export function classesDe(mdp: string): Classes {
  return {
    minuscule: /\p{Ll}/u.test(mdp),
    majuscule: /\p{Lu}/u.test(mdp),
    chiffre: /\d/.test(mdp),
    symbole: /[^\p{L}\d]/u.test(mdp)
  };
}
const nbClasses = (c: Classes) => Object.values(c).filter(Boolean).length;

function aSuite(mdp: string, longueur = 4): boolean {
  const s = mdp.toLowerCase();
  return SUITES.some(suite => { for (let i = 0; i + longueur <= suite.length; i++) if (s.includes(suite.slice(i, i + longueur))) return true; return false; });
}

/** Mots tirés de l'identifiant, de l'e-mail ou du nom : le mot de passe ne doit pas les contenir. */
export function motsInterdits(contexte: string[]): string[] {
  const mots = new Set<string>();
  for (const brut of contexte) {
    const base = normaliser(brut.split('@')[0] ?? '');
    if (base.length >= 4) mots.add(base.replace(/[^a-z0-9]/g, ''));
    for (const part of base.split(/[^a-z0-9]+/)) if (part.length >= 4) mots.add(part);
  }
  return [...mots].filter(Boolean);
}

/** Premier problème trouvé, ou null si le mot de passe est accepté. */
export function verifierPolitique(mdp: string, contexte: string[] = []): string | null {
  if (mdp.length < LONGUEUR_MIN) return `Au moins ${LONGUEUR_MIN} caractères (actuellement ${mdp.length}).`;
  if (mdp.length > LONGUEUR_MAX) return `Au plus ${LONGUEUR_MAX} caractères.`;
  if (mdp !== mdp.trim()) return 'Pas d’espace au début ni à la fin.';
  const c = classesDe(mdp);
  if (mdp.length < LONGUEUR_PHRASE && nbClasses(c) < 3)
    return 'Mélangez au moins 3 types : minuscules, majuscules, chiffres, symboles. Ou faites une phrase de passe de 24 caractères ou plus.';
  if (/(.)\1{2,}/u.test(mdp)) return 'Évitez de répéter le même caractère 3 fois de suite.';
  if (aSuite(mdp)) return 'Évitez les suites évidentes (abcd, 1234, azerty…).';
  const n = normaliser(mdp);
  if (new Set(n).size < 6) return 'Trop peu de caractères différents.';
  // Un mot courant (ou le nom du club) est toléré seulement s'il est noyé dans beaucoup d'autres caractères.
  const trouve = COURANTS.find(m => n.includes(leet(m)) && n.split(leet(m)).join('').length < 8);
  if (trouve) return 'Ce mot de passe ressemble à un mot de passe courant ou au nom du club.';
  const perso = motsInterdits(contexte).find(m => n.includes(m));
  if (perso) return 'Ne reprenez pas votre nom, votre prénom ou votre e-mail dans le mot de passe.';
  return null;
}

export type Niveau = 0 | 1 | 2 | 3;
export const NOMS_NIVEAU = ['Insuffisant', 'Moyen', 'Fort', 'Très fort'] as const;

/** Niveau de 0 à 3 pour la jauge. Un mot de passe refusé par la politique reste à 0 ou 1. */
export function niveauDe(mdp: string, contexte: string[] = []): { niveau: Niveau; probleme: string | null; classes: Classes } {
  const classes = classesDe(mdp);
  if (!mdp) return { niveau: 0, probleme: null, classes };
  const probleme = verifierPolitique(mdp, contexte);
  const pool = (classes.minuscule ? 26 : 0) + (classes.majuscule ? 26 : 0) + (classes.chiffre ? 10 : 0) + (classes.symbole ? 32 : 0);
  const bits = Math.log2(Math.max(pool, 2)) * new Set(mdp).size * 0.9 + Math.log2(Math.max(pool, 2)) * Math.max(0, mdp.length - new Set(mdp).size) * 0.3;
  if (probleme) return { niveau: mdp.length >= LONGUEUR_MIN && bits > 60 ? 1 : 0, probleme, classes };
  return { niveau: bits >= 120 ? 3 : bits >= 85 ? 2 : 1, probleme: null, classes };
}

// Données communes au site public, au formulaire et à l’administration.

export const CAMPUS = ['Casablanca', 'Rabat', 'Marrakech', 'Fès', 'Autre campus'] as const;
export const ANNEES = ['1re année', '2e année', '3e année', '4e année', '5e année', 'Autre'] as const;

export const NIVEAUX = [
  { id: 'debutant', label: 'Débutant – je découvre le domaine', court: 'Débutant' },
  { id: 'intermediaire', label: 'Intermédiaire – j’ai déjà pratiqué', court: 'Intermédiaire' },
  { id: 'avance', label: 'Avancé – je participe à des CTF ou à des projets', court: 'Avancé' }
] as const;

export const TYPES_EVT = ['Atelier', 'Conférence', 'Compétition', 'Sensibilisation', 'Autre'] as const;
export const DIFFICULTES = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' } as const;
export type Difficulte = keyof typeof DIFFICULTES;
export const TYPES_RESSOURCE = ['Cours', 'Outil', 'Vidéo', 'Livre', 'Article', 'Plateforme'] as const;

export const STATUTS = {
  nouvelle: 'Nouvelle',
  en_cours: 'En cours d’examen',
  acceptee: 'Acceptée',
  refusee: 'Refusée'
} as const;
export type Statut = keyof typeof STATUTS;

export type Domaine = { id: string; court: string; titre: string; desc: string; ex: string[] };
export const DOMAINES: Domaine[] = [
  { id: 'pentest', court: 'Hacking éthique', titre: 'Hacking éthique et tests d’intrusion',
    desc: 'Penser comme un attaquant pour mieux protéger : reconnaissance, exploitation de vulnérabilités, puis rapport clair pour corriger. Toujours sur des cibles autorisées.',
    ex: ['Méthodologie d’un test d’intrusion', 'Cibles vulnérables en laboratoire', 'Rédaction d’un rapport de vulnérabilités'] },
  { id: 'reseau', court: 'Sécurité réseau', titre: 'Sécurité des réseaux',
    desc: 'Comprendre comment circulent les données, repérer ce qui est anormal et bloquer ce qui ne doit pas passer.',
    ex: ['Analyse de trafic avec Wireshark', 'Pare-feu et segmentation', 'Détection d’intrusion'] },
  { id: 'crypto', court: 'Cryptographie', titre: 'Cryptographie',
    desc: 'Chiffrement, signatures, hachage : les mathématiques qui protègent nos échanges, et les erreurs qui les rendent inutiles.',
    ex: ['Chiffrements classiques et modernes', 'Hachage et gestion des mots de passe', 'Certificats et HTTPS'] },
  { id: 'web', court: 'Sécurité web', titre: 'Sécurité des applications web',
    desc: 'Trouver et corriger les failles les plus courantes des sites et des API, du formulaire de connexion à la gestion des sessions.',
    ex: ['Les risques du Top 10 OWASP', 'Injections SQL en laboratoire', 'Authentification et sessions'] },
  { id: 'forensique', court: 'Forensique', titre: 'Forensique numérique',
    desc: 'Mener l’enquête après un incident : retrouver ce qui s’est passé, quand, et comment, à partir des traces laissées.',
    ex: ['Analyse d’image disque', 'Lecture de journaux système', 'Chaîne de conservation des preuves'] },
  { id: 'osint', court: 'OSINT', titre: 'OSINT et renseignement',
    desc: 'Rechercher et recouper des informations publiques, avec méthode, pour comprendre une surface d’exposition.',
    ex: ['Recherche avancée et recoupement', 'Analyse d’images et de métadonnées', 'Enjeux de vie privée'] },
  { id: 'reverse', court: 'Rétro-ingénierie', titre: 'Rétro-ingénierie et analyse de malwares',
    desc: 'Ouvrir un programme sans son code source pour comprendre ce qu’il fait, dans un environnement cloisonné.',
    ex: ['Lecture d’assembleur avec Ghidra', 'Analyse statique et dynamique', 'Défis de rétro-ingénierie en CTF'] },
  { id: 'grc', court: 'Gouvernance', titre: 'Gouvernance, risques et conformité',
    desc: 'La cybersécurité vue par l’organisation : évaluer les risques, définir des règles et sensibiliser les équipes.',
    ex: ['Analyse de risques', 'Introduction aux référentiels ISO 27001', 'Campagnes de sensibilisation'] }
];
export const DOMAINE_IDS = DOMAINES.map(d => d.id) as [string, ...string[]];
export const nomDomaine = (id: string) => DOMAINES.find(d => d.id === id)?.court ?? id;
export const nomNiveau = (id: string) => NIVEAUX.find(n => n.id === id)?.court ?? id;

// Contenus de départ, à remplacer depuis l’espace administration.
export const EVENEMENTS_DEFAUT = [
  { titre: 'Atelier d’initiation : Linux et ligne de commande', type: 'Atelier', date: '', lieu: 'Cyber Lab', description: 'Les bases pour se sentir à l’aise dans un terminal, première étape de tout parcours en cybersécurité.' },
  { titre: 'Conférence : les métiers de la cybersécurité', type: 'Conférence', date: '', lieu: 'À préciser', description: 'Des professionnels présentent leur quotidien et répondent aux questions des étudiants.' },
  { titre: 'Compétition interne CYGNOS Arena', type: 'Compétition', date: '', lieu: 'Cyber Lab', description: 'Une journée de défis CTF en équipes, pour tous les niveaux.' }
];
export const EQUIPE_DEFAUT = [
  { nom: 'Mehdi Boutaibi', role: 'Président' },
  { nom: 'Lahcen Aitibourek', role: 'Encadrant' },
  { nom: 'Zakariyaa Raoudi', role: 'Chef d’équipe CTF' },
  { nom: 'Saad Kardad', role: 'Designer' },
  { nom: 'El Karmani Ismail', role: 'Membre' }
];

// Défi d’initiation de la Cyber Arena (message encodé en Base64).
export const DEFI_B64 = 'Q1lHTk9TezRyM25lX2N5YjNyfQ==';
export const DEFI_FLAG = 'CYGNOS{4r3ne_cyb3r}';

/** Adresses e-mail acceptées pour se connecter au back-office (e-mails de l'école). */
export const DOMAINES_EMAIL_BUREAU = ['isga.ma'];
export const emailBureauValide = (email: string) => {
  const d = email.toLowerCase().split('@')[1] ?? '';
  return DOMAINES_EMAIL_BUREAU.some(x => d === x || d.endsWith('.' + x));
};

/** Adresse publique du site (référencement, plan du site). Surchargeable avec la variable SITE_URL, par exemple après achat d'un nom de domaine. */
export const SITE_URL = (process.env.SITE_URL || 'https://cygnos-production.up.railway.app').replace(/\/+$/, '');

/** Seul l'encadrant peut créer le premier compte du site (il reçoit le rôle « encadrant », droits complets). */
export const estEncadrant = (role: string) => role.trim().toLowerCase() === 'encadrant';

/** Fonction dans le bureau, sans accents ni majuscules : « Président » devient « president ». */
const fonctionNormalisee = (fonction: string) => fonction.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
/** Seuls l'encadrant et le président du club ont un accès à l'administration. Renvoie le rôle d'accès correspondant, ou null. */
export const roleAccesPourFonction = (fonction: string): 'encadrant' | 'president' | null => {
  const f = fonctionNormalisee(fonction);
  return f === 'encadrant' ? 'encadrant' : f === 'president' ? 'president' : null;
};
/** Le rôle du compte doit correspondre à sa fonction : un compte « membre » ou une fonction modifiée perd l'accès. */
export const compteAdminAutorise = (roleAcces: string, fonction: string) => roleAccesPourFonction(fonction) === roleAcces;
/** E-mail de l'école attendu pour le compte du président : personne d'autre ne peut l'activer avec une autre adresse. */
export const EMAIL_PRESIDENT = 'mehdi.boutaibi@edu.isga.ma';

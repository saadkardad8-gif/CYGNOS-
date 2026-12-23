import Database from 'better-sqlite3';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { QUESTIONS_FAQ_DEFAUT, QUESTIONS_FAQ_RETIREES, QUESTION_CLUB_DEFAUT } from './faq';
import { DOMAINES, EQUIPE_DEFAUT, EVENEMENTS_DEFAUT, THEMES_SONDAGE_DEFAUT, type Difficulte, type Statut } from './data';
import { ROLE_IDS, type RoleAcces } from './roles';
import { aujourdhuiMaroc } from './dates';
import { migrerCandidaturesVersFichier } from './candidatures-migration';

const RESSOURCES_DEFAUT = [
  { titre: 'OverTheWire : Bandit', url: 'https://overthewire.org/wargames/bandit/', categorie: 'reseau', type: 'Plateforme', niveau: 'debutant', description: 'Des niveaux à franchir en ligne de commande pour apprendre Linux et les bases de la sécurité.' },
  { titre: 'picoCTF', url: 'https://picoctf.org/', categorie: 'pentest', type: 'Plateforme', niveau: 'debutant', description: 'Des défis CTF pour débutants, gratuits, avec un parcours progressif.' },
  { titre: 'Root Me', url: 'https://www.root-me.org/', categorie: 'web', type: 'Plateforme', niveau: 'intermediaire', description: 'Plateforme française de défis : web, cryptographie, forensique, rétro-ingénierie.' },
  { titre: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/', categorie: 'web', type: 'Article', niveau: 'debutant', description: 'Les dix risques les plus courants des applications web, expliqués simplement.' },
  { titre: 'CyberChef', url: 'https://gchq.github.io/CyberChef/', categorie: 'crypto', type: 'Outil', niveau: 'debutant', description: 'Encoder, décoder, chiffrer et analyser des données dans le navigateur.' },
  { titre: 'Wireshark : documentation', url: 'https://www.wireshark.org/docs/', categorie: 'reseau', type: 'Outil', niveau: 'intermediaire', description: 'Capturer et analyser le trafic réseau.' },
  { titre: 'Ghidra', url: 'https://ghidra-sre.org/', categorie: 'reverse', type: 'Outil', niveau: 'avance', description: 'Le logiciel libre de rétro-ingénierie de la NSA pour lire du code compilé.' }
];
import { chiffrer, dechiffrer, empreinteCle, indexEmail, signerJournal } from './chiffrement';

export type Candidature = {
  id: string; creeLe: string; statut: Statut; nom: string; email: string; telephone: string;
  campus: string; filiere: string; annee: string; niveau: string; motivation: string; domaines: string[];
  /** Réponses écrites aux questions du club (formulaire de candidature). */
  reponses: { question: string; texte: string }[];
};
/** Candidature à enregistrer : les réponses sont indexées par l'identifiant de la question. */
export type NouvelleCandidature = Omit<Candidature, 'id' | 'creeLe' | 'statut' | 'reponses'> & { reponses?: Record<string, string> };
/** `places` : nombre de places à l'inscription en ligne (0 = pas d'inscription). */
export type Evenement = { id: string; titre: string; type: string; date: string; lieu: string; description: string; places: number };
/** `inscrits` : places prises ; `attente` : personnes sur la liste d'attente (événement complet). */
export type EvenementListe = Evenement & { inscrits: number; attente: number };
export type Inscrit = { id: string; nom: string; email: string; creeLe: string; attente: boolean };
/** Personne passée de la liste d'attente à inscrite : à prévenir par e-mail. */
export type Promu = { nom: string; email: string; titre: string; date: string; lieu: string };
export type PointJour = { jour: string; nb: number };
export type StatistiquesJour = { visites: PointJour[]; inscriptions: PointJour[]; candidatures: PointJour[]; totalVisites: number };
export type ReponseFaq = { id: string; creeLe: string; texte: string };
export type QuestionFaq = { id: string; question: string };
export type QuestionFaqAdmin = QuestionFaq & { reponses: ReponseFaq[] };
export type OptionSondage = { id: string; libelle: string; actif: boolean; votes: number };
export type Membre = { id: string; nom: string; role: string; prenom?: string; email?: string; presentation?: string };
export type CompteAdmin = { id: string; membreId: string; nom: string; role: string; identifiant: string; email: string; creeLe: string; roleAcces: RoleAcces; totpActif: boolean };
export type SecretCompteAdmin = CompteAdmin & { sel: string; empreinte: string; versionSession: number };
export type Actualite = { id: string; titre: string; contenu: string; publie: boolean; creeLe: string; auteur: string };
export type MessageContact = { id: string; creeLe: string; nom: string; email: string; sujet: string; message: string; lu: boolean };
export type Defi = { id: string; titre: string; categorie: string; difficulte: Difficulte; points: number; description: string; publie: boolean };
export type Resolution = { id: string; defiId: string; defiTitre: string; participant: string; creeLe: string };
export type LigneClassement = { participant: string; points: number; defis: number };
export type Ressource = { id: string; titre: string; url: string; categorie: string; type: string; niveau: string; description: string };
export type LigneJournal = { seq: number; creeLe: string; acteur: string; action: string; cible: string };

/** Nom de la base : « CYGNOS Bastion » (fichier data/cygnos_bastion.db). */
export const NOM_BASE = 'cygnos_bastion';
const CHEMIN_DEFAUT = `./data/${NOM_BASE}.db`;
const ANCIEN_CHEMIN = './data/cygnos.db';
const VERSION_SCHEMA = '3';

const globale = globalThis as unknown as { __cygnosDb?: Database.Database };

const SCHEMA = `
  /* Les domaines de la cybersécurité proposés aux candidats (table de référence). */
  CREATE TABLE IF NOT EXISTS domaines (
    id TEXT PRIMARY KEY, libelle TEXT NOT NULL, titre TEXT NOT NULL
  );

  /* Candidatures. nom, email, telephone et motivation sont chiffrés (AES-256-GCM) : voir chiffrement.ts.
     email_idx est une empreinte à clé de l'e-mail, qui sert uniquement à refuser les doublons. */
  CREATE TABLE IF NOT EXISTS candidatures (
    id TEXT PRIMARY KEY,
    cree_le TEXT NOT NULL,
    statut TEXT NOT NULL DEFAULT 'nouvelle' CHECK (statut IN ('nouvelle','en_cours','acceptee','refusee')),
    nom TEXT NOT NULL, email TEXT NOT NULL, telephone TEXT NOT NULL,
    email_idx TEXT NOT NULL UNIQUE,
    campus TEXT NOT NULL, filiere TEXT NOT NULL, annee TEXT NOT NULL, niveau TEXT NOT NULL,
    motivation TEXT NOT NULL,
    consentement_le TEXT NOT NULL
  );
  /* Un candidat peut choisir plusieurs domaines, un domaine intéresse plusieurs candidats. */
  CREATE TABLE IF NOT EXISTS candidature_domaines (
    candidature_id TEXT NOT NULL REFERENCES candidatures(id) ON DELETE CASCADE,
    domaine_id TEXT NOT NULL REFERENCES domaines(id) ON DELETE RESTRICT,
    PRIMARY KEY (candidature_id, domaine_id)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS evenements (
    id TEXT PRIMARY KEY, titre TEXT NOT NULL, type TEXT NOT NULL, date TEXT NOT NULL DEFAULT '',
    lieu TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', places INTEGER NOT NULL DEFAULT 0
  );

  /* Inscriptions en ligne aux événements. nom et email sont chiffrés ; email_idx évite les doublons par événement. */
  CREATE TABLE IF NOT EXISTS inscriptions_evenement (
    id TEXT PRIMARY KEY,
    evenement_id TEXT NOT NULL REFERENCES evenements(id) ON DELETE CASCADE,
    cree_le TEXT NOT NULL,
    nom TEXT NOT NULL, email TEXT NOT NULL, email_idx TEXT NOT NULL,
    consentement_le TEXT NOT NULL,
    liste_attente INTEGER NOT NULL DEFAULT 0,
    UNIQUE (evenement_id, email_idx)
  );

  /* Visites du site : une ligne par jour (heure du Maroc), aucune donnée personnelle. */
  CREATE TABLE IF NOT EXISTS visites (jour TEXT PRIMARY KEY, nb INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS abonnements_push (id TEXT PRIMARY KEY, empreinte TEXT NOT NULL UNIQUE, cree_le TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL);

  /* Sondage « Quel atelier voulez-vous ? » : thèmes proposés, un bulletin par navigateur (empreinte à clé du cookie, jamais l'IP),
     jusqu'à 3 thèmes cochés par bulletin et une idée libre facultative. */
  CREATE TABLE IF NOT EXISTS sondage_options (
    id TEXT PRIMARY KEY, libelle TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0, actif INTEGER NOT NULL DEFAULT 1, cree_le TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sondage_bulletins (votant_idx TEXT PRIMARY KEY, cree_le TEXT NOT NULL, suggestion TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS sondage_votes (
    votant_idx TEXT NOT NULL REFERENCES sondage_bulletins(votant_idx) ON DELETE CASCADE,
    option_id TEXT NOT NULL REFERENCES sondage_options(id) ON DELETE CASCADE,
    PRIMARY KEY (votant_idx, option_id)
  );

  /* Le bureau du club. */
  CREATE TABLE IF NOT EXISTS equipe (
    id TEXT PRIMARY KEY, nom TEXT NOT NULL DEFAULT '', role TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0,
    email TEXT NOT NULL DEFAULT '', presentation TEXT NOT NULL DEFAULT '', prenom TEXT NOT NULL DEFAULT ''
  );
  /* Un compte d'administration par membre du bureau (mot de passe haché avec scrypt, jamais en clair). */
  CREATE TABLE IF NOT EXISTS comptes_admin (
    id TEXT PRIMARY KEY, membre_id TEXT NOT NULL UNIQUE REFERENCES equipe(id) ON DELETE CASCADE,
    identifiant TEXT NOT NULL COLLATE NOCASE UNIQUE, email TEXT NOT NULL DEFAULT '', sel TEXT NOT NULL, empreinte TEXT NOT NULL,
    cree_le TEXT NOT NULL,
    role_acces TEXT NOT NULL DEFAULT 'membre',              /* droits dans le back-office : voir roles.ts */
    version_session INTEGER NOT NULL DEFAULT 0,             /* augmente pour déconnecter toutes les sessions du compte */
    totp_secret TEXT NOT NULL DEFAULT '',                   /* secret de la double authentification, chiffré (AES-256-GCM) */
    totp_actif INTEGER NOT NULL DEFAULT 0,
    totp_pas INTEGER NOT NULL DEFAULT 0                     /* dernier code accepté : un code ne sert qu'une fois */
  );
  /* Les anciens contrôles de rôle sont remplacés par des versions qui connaissent aussi le rôle « webmaster ». */
  DROP TRIGGER IF EXISTS comptes_role_valide_ajout;
  DROP TRIGGER IF EXISTS comptes_role_valide_modif;
  CREATE TRIGGER IF NOT EXISTS comptes_role_valide_ajout_2 BEFORE INSERT ON comptes_admin WHEN NEW.role_acces NOT IN ('president','encadrant','webmaster','chef_ctf','membre')
    BEGIN SELECT RAISE(ABORT, 'comptes_admin : rôle inconnu'); END;
  CREATE TRIGGER IF NOT EXISTS comptes_role_valide_modif_2 BEFORE UPDATE OF role_acces ON comptes_admin WHEN NEW.role_acces NOT IN ('president','encadrant','webmaster','chef_ctf','membre')
    BEGIN SELECT RAISE(ABORT, 'comptes_admin : rôle inconnu'); END;
  /* Codes de secours de la double authentification : seule leur empreinte est conservée, un code utilisé est supprimé. */
  CREATE TABLE IF NOT EXISTS codes_secours (
    compte_id TEXT NOT NULL REFERENCES comptes_admin(id) ON DELETE CASCADE, empreinte TEXT NOT NULL,
    PRIMARY KEY (compte_id, empreinte)
  ) WITHOUT ROWID;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_comptes_admin_email ON comptes_admin(email COLLATE NOCASE) WHERE email <> '';
  /* Clés d'accès (passkeys, WebAuthn) : seule la clé PUBLIQUE est conservée, la clé privée ne quitte jamais l'appareil du membre. */
  CREATE TABLE IF NOT EXISTS cles_acces (
    id TEXT PRIMARY KEY,                                    /* identifiant de la clé (base64url) */
    compte_id TEXT NOT NULL REFERENCES comptes_admin(id) ON DELETE CASCADE,
    cle_publique TEXT NOT NULL,                             /* base64url */
    compteur INTEGER NOT NULL DEFAULT 0,                    /* compteur de signatures : un compteur qui recule trahit une clé clonée */
    transports TEXT NOT NULL DEFAULT '',
    nom TEXT NOT NULL,
    cree_le TEXT NOT NULL,
    dernier_usage TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_cles_acces_compte ON cles_acces (compte_id);
  /* Défis WebAuthn : valables 5 minutes et une seule fois (supprimés dès qu'ils servent). */
  CREATE TABLE IF NOT EXISTS defis_webauthn (
    id TEXT PRIMARY KEY, defi TEXT NOT NULL, objet TEXT NOT NULL, compte_id TEXT NOT NULL DEFAULT '', expire INTEGER NOT NULL
  );

  /* Journal de sécurité : ajout seul, chaque ligne est signée (HMAC) et chaînée à la précédente. */
  CREATE TABLE IF NOT EXISTS journal_audit (
    seq INTEGER PRIMARY KEY,
    cree_le TEXT NOT NULL,
    acteur TEXT NOT NULL,
    action TEXT NOT NULL,
    cible TEXT NOT NULL DEFAULT '',
    ip_cle TEXT NOT NULL DEFAULT '',
    signature_prec TEXT NOT NULL,
    signature TEXT NOT NULL
  );
  CREATE TRIGGER IF NOT EXISTS journal_audit_sans_modification BEFORE UPDATE ON journal_audit
    BEGIN SELECT RAISE(ABORT, 'journal_audit : ajout seul, modification interdite'); END;
  CREATE TRIGGER IF NOT EXISTS journal_audit_sans_suppression BEFORE DELETE ON journal_audit
    BEGIN SELECT RAISE(ABORT, 'journal_audit : ajout seul, suppression interdite'); END;

  /* Échecs de connexion conservés sur disque : le blocage survit à un redémarrage du serveur. */
  CREATE TABLE IF NOT EXISTS echecs_connexion (
    id INTEGER PRIMARY KEY AUTOINCREMENT, cle TEXT NOT NULL, quand INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_echecs_connexion ON echecs_connexion (cle, quand);

  /* Compteurs des limites de débit (formulaires, connexion) : conservés sur disque, ils survivent à un redémarrage. La clé est une empreinte, jamais une adresse IP en clair. */
  CREATE TABLE IF NOT EXISTS limites (cle TEXT PRIMARY KEY, n INTEGER NOT NULL, debut INTEGER NOT NULL);

  /* Newsletter. L'e-mail est chiffré (AES-256-GCM) ; email_idx sert uniquement à refuser les doublons.
     statut : 'en_attente' (l'abonné doit encore cliquer sur le lien de confirmation) ou 'actif'.
     verifie = 1 quand l'adresse a été confirmée par e-mail. Une désinscription supprime la ligne. */
  CREATE TABLE IF NOT EXISTS newsletter (
    id TEXT PRIMARY KEY,
    cree_le TEXT NOT NULL,
    statut TEXT NOT NULL CHECK (statut IN ('en_attente','actif')),
    email TEXT NOT NULL,
    email_idx TEXT NOT NULL UNIQUE,
    verifie INTEGER NOT NULL DEFAULT 0,
    consentement_le TEXT NOT NULL
  );

  /* Appareils déjà utilisés pour se connecter à l'administration : seulement une empreinte du témoin de l'appareil, jamais d'adresse IP. */
  CREATE TABLE IF NOT EXISTS appareils_admin (
    compte_id TEXT NOT NULL REFERENCES comptes_admin(id) ON DELETE CASCADE, cle TEXT NOT NULL,
    premier_le TEXT NOT NULL, dernier_le TEXT NOT NULL, PRIMARY KEY (compte_id, cle)
  );

  /* Une candidature ne peut plus changer d'identité ni de date après sa création. */
  CREATE TRIGGER IF NOT EXISTS candidatures_champs_fixes BEFORE UPDATE OF id, cree_le, email_idx, consentement_le ON candidatures
    BEGIN SELECT RAISE(ABORT, 'candidatures : ce champ ne peut pas être modifié'); END;

  /* Actualités publiées sur le site. */
  CREATE TABLE IF NOT EXISTS actualites (
    id TEXT PRIMARY KEY, titre TEXT NOT NULL, contenu TEXT NOT NULL,
    publie INTEGER NOT NULL DEFAULT 1 CHECK (publie IN (0,1)), cree_le TEXT NOT NULL, auteur TEXT NOT NULL DEFAULT ''
  );

  /* Messages du formulaire de contact. Tout ce qui identifie l'expéditeur ou son message est chiffré. */
  CREATE TABLE IF NOT EXISTS messages_contact (
    id TEXT PRIMARY KEY, cree_le TEXT NOT NULL,
    nom TEXT NOT NULL, email TEXT NOT NULL, sujet TEXT NOT NULL, message TEXT NOT NULL,
    lu INTEGER NOT NULL DEFAULT 0 CHECK (lu IN (0,1))
  );
  CREATE TRIGGER IF NOT EXISTS messages_contact_champs_fixes BEFORE UPDATE OF id, cree_le, nom, email, sujet, message ON messages_contact
    BEGIN SELECT RAISE(ABORT, 'messages_contact : seul le statut lu peut être modifié'); END;

  /* Défis CTF du club et résolutions enregistrées par le bureau (le classement en est déduit). */
  CREATE TABLE IF NOT EXISTS ctf_defis (
    id TEXT PRIMARY KEY, titre TEXT NOT NULL, categorie TEXT NOT NULL REFERENCES domaines(id),
    difficulte TEXT NOT NULL CHECK (difficulte IN ('facile','moyen','difficile')),
    points INTEGER NOT NULL CHECK (points BETWEEN 1 AND 1000), description TEXT NOT NULL DEFAULT '',
    publie INTEGER NOT NULL DEFAULT 1 CHECK (publie IN (0,1)), cree_le TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ctf_resolutions (
    id TEXT PRIMARY KEY, defi_id TEXT NOT NULL REFERENCES ctf_defis(id) ON DELETE CASCADE,
    participant TEXT NOT NULL COLLATE NOCASE, cree_le TEXT NOT NULL, UNIQUE (defi_id, participant)
  );

  /* Ressources d'apprentissage proposées aux membres. */
  CREATE TABLE IF NOT EXISTS ressources (
    id TEXT PRIMARY KEY, titre TEXT NOT NULL, url TEXT NOT NULL, categorie TEXT NOT NULL REFERENCES domaines(id),
    type TEXT NOT NULL, niveau TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', cree_le TEXT NOT NULL
  );

  /* Réponses anonymes des visiteurs à la question posée par le club dans la FAQ. Le texte est chiffré. */
  CREATE TABLE IF NOT EXISTS faq_questions (id TEXT PRIMARY KEY, question TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS faq_reponses (
    id TEXT PRIMARY KEY, cree_le TEXT NOT NULL, texte TEXT NOT NULL,
    question_id TEXT REFERENCES faq_questions(id) ON DELETE CASCADE,
    candidature_id TEXT REFERENCES candidatures(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meta (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
`;

/** Ajoute à une base de version 2 les colonnes de sécurité des comptes. Les comptes existants gardent tous leurs droits. */
/** Date du dernier changement de statut d'une candidature : sert à supprimer les candidatures refusées au bout de quelques mois. */
function ajouterStatutLe(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(candidatures)').all() as { name: string }[]).map(c => c.name);
  if (!colonnes.length || colonnes.includes('statut_le')) return;
  db.transaction(() => {
    db.exec('ALTER TABLE candidatures ADD COLUMN statut_le TEXT');
    db.prepare("UPDATE candidatures SET statut_le = ? WHERE statut = 'refusee'").run(new Date().toISOString()); // le délai de conservation démarre aujourd'hui pour les refus existants
  })();
}
/** Nombre de places des événements (inscription en ligne) : colonne ajoutée aux bases existantes, 0 = pas d'inscription. */
function ajouterQuestionIdFaq(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(faq_reponses)').all() as { name: string }[]).map(c => c.name);
  if (colonnes.length && !colonnes.includes('question_id')) db.exec('ALTER TABLE faq_reponses ADD COLUMN question_id TEXT REFERENCES faq_questions(id) ON DELETE CASCADE');
  if (colonnes.length && !colonnes.includes('candidature_id')) db.exec('ALTER TABLE faq_reponses ADD COLUMN candidature_id TEXT REFERENCES candidatures(id) ON DELETE CASCADE');
}
/** Liste d'attente des événements complets : colonne ajoutée aux bases existantes (0 = inscrit, 1 = en attente). */
function ajouterListeAttente(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(inscriptions_evenement)').all() as { name: string }[]).map(c => c.name);
  if (colonnes.length && !colonnes.includes('liste_attente')) db.exec('ALTER TABLE inscriptions_evenement ADD COLUMN liste_attente INTEGER NOT NULL DEFAULT 0');
}
function ajouterPlaces(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(evenements)').all() as { name: string }[]).map(c => c.name);
  if (colonnes.length && !colonnes.includes('places')) db.exec('ALTER TABLE evenements ADD COLUMN places INTEGER NOT NULL DEFAULT 0');
}
/** E-mail public et courte présentation d'un membre du bureau (facultatifs, saisis par le bureau). */
function ajouterColonnesEquipe(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(equipe)').all() as { name: string }[]).map(c => c.name);
  if (!colonnes.length) return;
  for (const nom of ['email', 'presentation', 'prenom']) if (!colonnes.includes(nom)) db.exec(`ALTER TABLE equipe ADD COLUMN ${nom} TEXT NOT NULL DEFAULT ''`);
}
function ajouterColonnesComptes(db: Database.Database) {
  const colonnes = (db.prepare('PRAGMA table_info(comptes_admin)').all() as { name: string }[]).map(c => c.name);
  if (!colonnes.length) return; // base neuve : la table est créée avec ces colonnes
  const ajouts: [string, string][] = [
    ['role_acces', "TEXT NOT NULL DEFAULT 'membre'"], ['version_session', 'INTEGER NOT NULL DEFAULT 0'],
    ['totp_secret', "TEXT NOT NULL DEFAULT ''"], ['totp_actif', 'INTEGER NOT NULL DEFAULT 0'], ['totp_pas', 'INTEGER NOT NULL DEFAULT 0']
  ];
  db.transaction(() => {
    for (const [nom, definition] of ajouts) {
      if (colonnes.includes(nom)) continue;
      db.exec(`ALTER TABLE comptes_admin ADD COLUMN ${nom} ${definition}`);
      if (nom === 'role_acces') db.exec("UPDATE comptes_admin SET role_acces = 'president'");
    }
  })();
}


function inserer(db: Database.Database, id: string, creeLe: string, statut: string, consentementLe: string,
  c: NouvelleCandidature) {
  db.prepare(`INSERT INTO candidatures (id, cree_le, statut, nom, email, telephone, email_idx, campus, filiere, annee, niveau, motivation, consentement_le)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, creeLe, statut,
    chiffrer(c.nom, `candidatures.nom.${id}`), chiffrer(c.email, `candidatures.email.${id}`), chiffrer(c.telephone, `candidatures.telephone.${id}`),
    indexEmail(c.email), c.campus, c.filiere, c.annee, c.niveau, chiffrer(c.motivation, `candidatures.motivation.${id}`), consentementLe);
  const lien = db.prepare('INSERT OR IGNORE INTO candidature_domaines (candidature_id, domaine_id) VALUES (?,?)');
  for (const d of c.domaines) lien.run(id, d);
  const questionExiste = db.prepare('SELECT 1 FROM faq_questions WHERE id = ?');
  const rep = db.prepare('INSERT INTO faq_reponses (id, cree_le, texte, question_id, candidature_id) VALUES (?,?,?,?,?)');
  for (const [questionId, texte] of Object.entries(c.reponses ?? {})) {
    if (!texte || !questionExiste.get(questionId)) continue;
    const rid = randomUUID();
    rep.run(rid, creeLe, chiffrer(texte, `faq_reponses.texte.${rid}`), questionId, id);
  }
}

/** Reprend le contenu de l'ancienne base (data/cygnos.db, version 1) dans la nouvelle, avec chiffrement des candidatures. */
function migrerAncienneBase(db: Database.Database, ancien: string) {
  db.prepare('ATTACH DATABASE ? AS ancien').run(ancien);
  try {
    const colonnes = (t: string) => (db.prepare(`PRAGMA ancien.table_info(${t})`).all() as { name: string }[]).map(c => c.name);
    db.transaction(() => {
      if (colonnes('equipe').length) db.exec('INSERT OR IGNORE INTO equipe (id, nom, role, ordre) SELECT id, nom, role, ordre FROM ancien.equipe');
      if (colonnes('evenements').length) db.exec('INSERT OR IGNORE INTO evenements (id, titre, type, date, lieu, description) SELECT id, titre, type, date, lieu, description FROM ancien.evenements');
      const cc = colonnes('comptes_admin');
      if (cc.includes('identifiant')) db.exec('INSERT OR IGNORE INTO comptes_admin (id, membre_id, identifiant, email, sel, empreinte, cree_le) SELECT id, membre_id, identifiant, email, sel, empreinte, cree_le FROM ancien.comptes_admin');
      if (colonnes('candidatures').length) {
        const lignes = db.prepare('SELECT * FROM ancien.candidatures').all() as Record<string, string>[];
        for (const l of lignes) {
          inserer(db, l.id, l.cree_le, l.statut, l.cree_le, {
            nom: l.nom, email: l.email, telephone: l.telephone, campus: l.campus, filiere: l.filiere, annee: l.annee,
            niveau: l.niveau, motivation: l.motivation, domaines: (JSON.parse(l.domaines) as string[]).filter(d => DOMAINES.some(x => x.id === d))
          });
        }
      }
      db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('amorce', '1')").run();
      db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('migre_depuis', ?)").run(ancien.split(/[\\/]/).pop() ?? 'cygnos.db');
    })();
  } finally {
    db.exec('DETACH DATABASE ancien');
  }
}

function ouvrir(): Database.Database {
  const personnalise = process.env.DATABASE_PATH;
  const chemin = resolve(/*turbopackIgnore: true*/ personnalise || CHEMIN_DEFAUT);
  const ancien = resolve(/*turbopackIgnore: true*/ ANCIEN_CHEMIN);
  const neuve = !existsSync(chemin);
  mkdirSync(dirname(chemin), { recursive: true, mode: 0o700 });
  const db = new Database(chemin);
  if (process.platform !== 'win32') chmodSync(chemin, 0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('secure_delete = ON');
  db.pragma('trusted_schema = OFF');
  const anciennesCandidatures = db.prepare('PRAGMA table_info(candidatures)').all() as { name: string }[];
  if (anciennesCandidatures.length && !anciennesCandidatures.some(c => c.name === 'email_idx')) {
    db.close();
    throw new Error(`Le fichier ${chemin} utilise l'ancienne structure (version 1). Retirez DATABASE_PATH de .env.local pour utiliser la nouvelle base ${NOM_BASE}.db : les données seront reprises automatiquement.`);
  }
  ajouterColonnesComptes(db);
  ajouterColonnesEquipe(db);
  db.exec(SCHEMA);
  ajouterQuestionIdFaq(db); // faq_reponses existe peut-être déjà (déploiement précédent) sans la colonne question_id
  ajouterPlaces(db);
  ajouterListeAttente(db);
  ajouterStatutLe(db); // après la création des tables : une base neuve a d'abord besoin de sa table candidatures
  migrerCandidaturesVersFichier(db); // une seule fois : les anciennes candidatures passent dans le fichier texte, plus aucune en base
  const domaine = db.prepare('INSERT OR IGNORE INTO domaines (id, libelle, titre) VALUES (?,?,?)');
  DOMAINES.forEach(d => domaine.run(d.id, d.court, d.titre));

  if (neuve && !personnalise && existsSync(ancien)) migrerAncienneBase(db, ancien);

  // Contenus de départ : insérés une seule fois, même si tout est supprimé ensuite.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce'").get()) {
    db.transaction(() => {
      const ie = db.prepare('INSERT INTO evenements (id, titre, type, date, lieu, description) VALUES (?,?,?,?,?,?)');
      EVENEMENTS_DEFAUT.forEach(e => ie.run(randomUUID(), e.titre, e.type, e.date, e.lieu, e.description));
      const im = db.prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)');
      EQUIPE_DEFAUT.forEach((m, i) => im.run(randomUUID(), m.nom, m.role, i));
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce', '1')").run();
    })();
  }
  // Thèmes de départ du sondage : insérés une seule fois, le bureau les modifie ensuite.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_sondage_v1'").get()) {
    db.transaction(() => {
      const io = db.prepare('INSERT INTO sondage_options (id, libelle, ordre, actif, cree_le) VALUES (?,?,?,1,?)');
      const maintenant = new Date().toISOString();
      THEMES_SONDAGE_DEFAUT.forEach((t, i) => io.run(randomUUID(), t, i, maintenant));
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_sondage_v1', '1')").run();
    })();
  }
  // Questions de départ de la FAQ (sans réponse). L'ancienne « question du club » devient la première question et garde ses réponses.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_faq_v2'").get()) {
    db.transaction(() => {
      const iq = db.prepare('INSERT INTO faq_questions (id, question, ordre) VALUES (?,?,?)');
      const ancienne = ((db.prepare("SELECT valeur FROM meta WHERE cle = 'faq_question'").get() as { valeur: string } | undefined)?.valeur ?? '').trim();
      const idClub = randomUUID();
      const premiere = ancienne || QUESTION_CLUB_DEFAUT;
      iq.run(idClub, premiere, 0);
      db.prepare('UPDATE faq_reponses SET question_id = ? WHERE question_id IS NULL').run(idClub);
      QUESTIONS_FAQ_DEFAUT.filter(q => q !== premiere && q !== QUESTION_CLUB_DEFAUT).forEach((q, i) => iq.run(randomUUID(), q, i + 1));
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_faq_v2', '1')").run();
    })();
  }
  // Formulaire allégé : retire une fois les questions en trop. Une question à laquelle un candidat a déjà répondu est conservée.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'faq_allegee_v1'").get()) {
    db.transaction(() => {
      const retirer = db.prepare('DELETE FROM faq_questions WHERE question = ? AND id NOT IN (SELECT question_id FROM faq_reponses WHERE candidature_id IS NOT NULL AND question_id IS NOT NULL)');
      for (const q of QUESTIONS_FAQ_RETIREES) retirer.run(q);
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('faq_allegee_v1', '1')").run();
    })();
  }
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_v3'").get()) {
    db.transaction(() => {
      const maintenant = new Date().toISOString();
      db.prepare('INSERT INTO actualites (id, titre, contenu, publie, cree_le, auteur) VALUES (?,?,?,?,?,?)')
        .run(randomUUID(), 'Bienvenue sur le site du club CYGNOS', 'Le club de cybersécurité de l’ISGA a un nouveau site : candidature en ligne, événements, défis CTF, ressources pour apprendre et formulaire de contact. Les actualités du club seront publiées ici.', 1, maintenant, 'Bureau du club');
      db.prepare('INSERT INTO ctf_defis (id, titre, categorie, difficulte, points, description, publie, cree_le) VALUES (?,?,?,?,?,?,?,?)')
        .run(randomUUID(), 'Message intercepté', 'crypto', 'facile', 10, 'Un message encodé a été intercepté : retrouvez le drapeau qu’il contient (défi d’initiation de la Cyber Arena).', 1, maintenant);
      const ir = db.prepare('INSERT INTO ressources (id, titre, url, categorie, type, niveau, description, cree_le) VALUES (?,?,?,?,?,?,?,?)');
      for (const r of RESSOURCES_DEFAUT) ir.run(randomUUID(), r.titre, r.url, r.categorie, r.type, r.niveau, r.description, maintenant);
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_v3', '1')").run();
    })();
  }
  // Actualité « La cybersécurité dans le monde » : jusqu'ici écrite en dur dans le site, désormais gérable depuis l'espace admin.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_v4'").get()) {
    db.transaction(() => {
      db.prepare('INSERT INTO actualites (id, titre, contenu, publie, cree_le, auteur) VALUES (?,?,?,?,?,?)')
        .run(randomUUID(), 'La cybersécurité dans le monde',
          'Une attaque ne s’arrête pas aux frontières : une faille découverte à l’autre bout du monde peut toucher une entreprise marocaine le jour même. Partout, les organisations cherchent des personnes qui savent défendre. C’est ce que CYGNOS aide à apprendre.\n\n'
          + '• 4,44 M$ : coût moyen d’une fuite de données dans le monde en 2025, selon IBM. Il faut en moyenne 241 jours pour la repérer et la contenir.\n'
          + '• 95 % : des professionnels interrogés par ISC2 en 2025 (16 029 réponses) signalent au moins un manque de compétences dans leur équipe.\n'
          + '• 97,5 / 100 : score du Maroc à l’indice mondial de cybersécurité 2024 de l’UIT (Tier 1, la catégorie la plus élevée). La moyenne mondiale est de 65,7.\n\n'
          + 'Sources : IBM, Cost of a Data Breach 2025 · ISC2, Cybersecurity Workforce Study 2025 · UIT, Global Cybersecurity Index 2024.',
          1, new Date().toISOString(), 'Bureau du club');
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_v4', '1')").run();
    })();
  }
  // Prénom (et e-mail des trois comptes d'administration) des membres déjà présents : renseignés une seule fois, modifiables ensuite dans l'admin.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_v5'").get()) {
    db.transaction(() => {
      const connus: Record<string, { prenom: string; email: string }> = {
        'mehdi boutaibi': { prenom: 'Mehdi', email: 'mehdi.boutaibi@edu.isga.ma' },
        'lahcen aitibourek': { prenom: 'Lahcen', email: 'lahcen.aitibourek@isga.ma' },
        'saad kardad': { prenom: 'Saad', email: 'saad.kardad@edu.isga.ma' },
        'zakariyaa raoudi': { prenom: 'Zakariyaa', email: '' },
        'el karmani ismail': { prenom: 'Ismail', email: '' }
      };
      const maj = db.prepare("UPDATE equipe SET prenom = CASE WHEN prenom = '' THEN ? ELSE prenom END, email = CASE WHEN email = '' THEN ? ELSE email END WHERE id = ?");
      for (const m of db.prepare('SELECT id, nom FROM equipe').all() as { id: string; nom: string }[]) {
        const c = connus[m.nom.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr')];
        if (c) maj.run(c.prenom, c.email, m.id);
      }
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_v5', '1')").run();
    })();
  }
  // E-mail de la fiche du chef d'équipe CTF, fourni par le bureau : renseigné une seule fois, modifiable ensuite dans l'admin.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_v6'").get()) {
    db.transaction(() => {
      db.prepare("UPDATE equipe SET email = ? WHERE email = '' AND lower(trim(nom)) = 'zakariyaa raoudi'").run('zakariyaa.raoudi@edu.isga.ma');
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_v6', '1')").run();
    })();
  }
  // Même ajout que amorce_v6, avec une recherche tolérante (accents, espaces, majuscules) au cas où le nom a été saisi autrement.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce_v7'").get()) {
    db.transaction(() => {
      const simple = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const maj = db.prepare("UPDATE equipe SET email = ? WHERE id = ? AND email = ''");
      for (const m of db.prepare('SELECT id, nom FROM equipe').all() as { id: string; nom: string }[]) {
        if (simple(m.nom).includes('raoudi')) maj.run('zakariyaa.raoudi@edu.isga.ma', m.id);
      }
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce_v7', '1')").run();
    })();
  }
  // Nettoyage unique : supprime les tables vides d'anciennes fonctions retirées (alerte de nouvel appareil, fiche de constats).
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'nettoyage_v1'").get()) {
    db.transaction(() => {
      db.exec('DROP TABLE IF EXISTS constats_securite;');
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('nettoyage_v1', '1')").run();
    })();
  }
  db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('nom_base', ?)").run(NOM_BASE);
  db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('version_schema', ?)").run(VERSION_SCHEMA);
  return db;
}
export const db = () => (globale.__cygnosDb ??= ouvrir());

/* ---------- Candidatures ---------- */
type LigneCand = { id: string; cree_le: string; statut: Statut; nom: string; email: string; telephone: string; campus: string; filiere: string; annee: string; niveau: string; motivation: string };
export function listerCandidatures(): Candidature[] {
  const lignes = db().prepare('SELECT id, cree_le, statut, nom, email, telephone, campus, filiere, annee, niveau, motivation FROM candidatures ORDER BY cree_le DESC').all() as LigneCand[];
  const domaines = new Map<string, string[]>();
  for (const l of db().prepare('SELECT candidature_id AS c, domaine_id AS d FROM candidature_domaines ORDER BY domaine_id').all() as { c: string; d: string }[]) {
    (domaines.get(l.c) ?? domaines.set(l.c, []).get(l.c)!).push(l.d);
  }
  const reponses = new Map<string, { question: string; texte: string }[]>();
  for (const r of db().prepare(`SELECT r.id, r.candidature_id AS c, q.question FROM faq_reponses r JOIN faq_questions q ON q.id = r.question_id
    WHERE r.candidature_id IS NOT NULL ORDER BY q.ordre, q.rowid`).all() as { id: string; c: string; question: string }[]) {
    const texte = dechiffrer((db().prepare('SELECT texte FROM faq_reponses WHERE id = ?').get(r.id) as { texte: string }).texte, `faq_reponses.texte.${r.id}`);
    (reponses.get(r.c) ?? reponses.set(r.c, []).get(r.c)!).push({ question: r.question, texte });
  }
  return lignes.map(l => ({
    reponses: reponses.get(l.id) ?? [],
    id: l.id, creeLe: l.cree_le, statut: l.statut, campus: l.campus, filiere: l.filiere, annee: l.annee, niveau: l.niveau,
    nom: dechiffrer(l.nom, `candidatures.nom.${l.id}`), email: dechiffrer(l.email, `candidatures.email.${l.id}`),
    telephone: dechiffrer(l.telephone, `candidatures.telephone.${l.id}`), motivation: dechiffrer(l.motivation, `candidatures.motivation.${l.id}`),
    domaines: domaines.get(l.id) ?? []
  }));
}

export function ajouterCandidature(c: NouvelleCandidature): 'ok' | 'doublon' {
  try {
    const maintenant = new Date().toISOString();
    db().transaction(() => inserer(db(), randomUUID(), maintenant, 'nouvelle', maintenant, c))();
    return 'ok';
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return 'doublon';
    throw e;
  }
}
export const changerStatut = (id: string, statut: string) => db().prepare('UPDATE candidatures SET statut = ?, statut_le = ? WHERE id = ?').run(statut, new Date().toISOString(), id).changes > 0;
/** Durée de conservation d'une candidature refusée, en mois. */
export const MOIS_CONSERVATION_REFUS = 6;
/** Supprime les candidatures refusées depuis plus de MOIS_CONSERVATION_REFUS mois. Renvoie le nombre supprimé. */
export function purgerCandidaturesRefusees(): number {
  const limite = new Date(); limite.setMonth(limite.getMonth() - MOIS_CONSERVATION_REFUS);
  return db().prepare("DELETE FROM candidatures WHERE statut = 'refusee' AND COALESCE(statut_le, cree_le) < ?").run(limite.toISOString()).changes;
}
export const supprimerCandidature = (id: string) => db().prepare('DELETE FROM candidatures WHERE id = ?').run(id).changes > 0;
export const supprimerToutesCandidatures = () => db().prepare('DELETE FROM candidatures').run().changes;

/* ---------- Journal de sécurité ---------- */
type LigneBrute = { seq: number; cree_le: string; acteur: string; action: string; cible: string; ip_cle: string; signature_prec: string; signature: string };
const champsSignes = (l: Pick<LigneBrute, 'seq' | 'cree_le' | 'acteur' | 'action' | 'cible' | 'ip_cle'>, precedente: string) =>
  [precedente, l.seq, l.cree_le, l.acteur, l.action, l.cible, l.ip_cle];

/** Ajoute une ligne au journal. Ne contient jamais de donnée personnelle : seulement des identifiants et une empreinte de l'IP. */
export function ajouterAudit(acteur: string, action: string, cible = '', ip = '') {
  const d = db();
  d.transaction(() => {
    const derniere = d.prepare('SELECT seq, signature FROM journal_audit ORDER BY seq DESC LIMIT 1').get() as { seq: number; signature: string } | undefined;
    const ligne = { seq: (derniere?.seq ?? 0) + 1, cree_le: new Date().toISOString(), acteur, action, cible, ip_cle: ip ? empreinteCle('ip', ip) : '' };
    const prec = derniere?.signature ?? 'origine';
    d.prepare('INSERT INTO journal_audit (seq, cree_le, acteur, action, cible, ip_cle, signature_prec, signature) VALUES (?,?,?,?,?,?,?,?)')
      .run(ligne.seq, ligne.cree_le, acteur, action, cible, ligne.ip_cle, prec, signerJournal(champsSignes(ligne, prec)));
  })();
}
/** Recalcule toute la chaîne : détecte une ligne modifiée, supprimée ou insérée à la main dans le fichier. */
export function verifierJournal(): { ok: boolean; total: number; erreurAu?: number } {
  let prec = 'origine';
  let attendu = 1;
  let total = 0;
  for (const l of db().prepare('SELECT * FROM journal_audit ORDER BY seq').iterate() as IterableIterator<LigneBrute>) {
    if (l.seq !== attendu || l.signature_prec !== prec || l.signature !== signerJournal(champsSignes(l, prec))) return { ok: false, total, erreurAu: l.seq };
    prec = l.signature; attendu++; total++;
  }
  return { ok: true, total };
}
/** Tout le journal, pour en télécharger une copie avant une réinitialisation. */
export const toutLeJournal = () =>
  db().prepare('SELECT seq, cree_le AS creeLe, acteur, action, cible, ip_cle AS ipCle, signature_prec AS signaturePrec, signature FROM journal_audit ORDER BY seq').all();
/** Repart d'un journal vide. La protection « ajout seul » est levée puis rétablie dans la même transaction ; l'appelant inscrit ensuite la ligne « journal réinitialisé ». */
export function reinitialiserJournal(): number {
  const d = db();
  return d.transaction(() => {
    const n = (d.prepare('SELECT COUNT(*) AS n FROM journal_audit').get() as { n: number }).n;
    d.exec(`
      DROP TRIGGER IF EXISTS journal_audit_sans_suppression;
      DELETE FROM journal_audit;
      CREATE TRIGGER IF NOT EXISTS journal_audit_sans_suppression BEFORE DELETE ON journal_audit
        BEGIN SELECT RAISE(ABORT, 'journal_audit : ajout seul, suppression interdite'); END;
    `);
    return n;
  })();
}
export const derniersEvenementsAudit = (n = 30) =>
  db().prepare('SELECT seq, cree_le AS creeLe, acteur, action, cible FROM journal_audit ORDER BY seq DESC LIMIT ?').all(n) as LigneJournal[];

/** Note l'appareil qui vient de se connecter : « connu », « premier » (aucun appareil enregistré avant : pas d'alerte) ou « nouveau » (alerte). Garde les 20 derniers appareils. */
export function noterAppareil(compteId: string, cle: string): 'connu' | 'premier' | 'nouveau' {
  const d = db();
  return d.transaction(() => {
    const maintenant = new Date().toISOString();
    if (d.prepare('SELECT 1 FROM appareils_admin WHERE compte_id = ? AND cle = ?').get(compteId, cle)) {
      d.prepare('UPDATE appareils_admin SET dernier_le = ? WHERE compte_id = ? AND cle = ?').run(maintenant, compteId, cle);
      return 'connu' as const;
    }
    const n = (d.prepare('SELECT COUNT(*) AS n FROM appareils_admin WHERE compte_id = ?').get(compteId) as { n: number }).n;
    d.prepare('INSERT INTO appareils_admin (compte_id, cle, premier_le, dernier_le) VALUES (?,?,?,?)').run(compteId, cle, maintenant, maintenant);
    d.prepare('DELETE FROM appareils_admin WHERE compte_id = ? AND cle NOT IN (SELECT cle FROM appareils_admin WHERE compte_id = ? ORDER BY dernier_le DESC LIMIT 20)').run(compteId, compteId);
    return n === 0 ? 'premier' as const : 'nouveau' as const;
  })();
}

/* ---------- Blocage des connexions (conservé sur disque) ---------- */
export function noterEchecConnexion(cle: string) {
  db().prepare('INSERT INTO echecs_connexion (cle, quand) VALUES (?,?)').run(cle, Math.floor(Date.now() / 1000));
  db().prepare('DELETE FROM echecs_connexion WHERE quand < ?').run(Math.floor(Date.now() / 1000) - 86400);
}
export const compterEchecsConnexion = (cle: string, fenetreSecondes: number) =>
  (db().prepare('SELECT COUNT(*) AS n FROM echecs_connexion WHERE cle = ? AND quand > ?').get(cle, Math.floor(Date.now() / 1000) - fenetreSecondes) as { n: number }).n;
export const effacerEchecsConnexion = (cle: string) => db().prepare('DELETE FROM echecs_connexion WHERE cle = ?').run(cle);

/** Compte une tentative dans la fenêtre donnée. `ok` devient faux quand le maximum est dépassé. */
export function compterLimite(cle: string, max: number, fenetreMs: number): { ok: boolean; secondes: number } {
  const d = db(); const h = empreinteCle('limite', cle); const maintenant = Date.now();
  return d.transaction(() => {
    const l = d.prepare('SELECT n, debut FROM limites WHERE cle = ?').get(h) as { n: number; debut: number } | undefined;
    if (!l || maintenant - l.debut > fenetreMs) {
      d.prepare('INSERT INTO limites (cle, n, debut) VALUES (?,1,?) ON CONFLICT(cle) DO UPDATE SET n = 1, debut = excluded.debut').run(h, maintenant);
      if (Math.random() < 0.05) d.prepare('DELETE FROM limites WHERE debut < ?').run(maintenant - 24 * 3600 * 1000);
      return { ok: true, secondes: 0 };
    }
    d.prepare('UPDATE limites SET n = n + 1 WHERE cle = ?').run(h);
    return { ok: l.n + 1 <= max, secondes: Math.ceil((l.debut + fenetreMs - maintenant) / 1000) };
  })();
}
export const effacerLimite = (cle: string) => db().prepare('DELETE FROM limites WHERE cle = ?').run(empreinteCle('limite', cle));

/** Pour « Mon compte » : dernières connexions réussies et nombre de tentatives échouées sur ce compte ces 7 derniers jours. */
export function resumeConnexions(compteId: string, n = 5): { dernieres: string[]; echecs7j: number } {
  const d = db();
  const dernieres = (d.prepare("SELECT cree_le AS creeLe FROM journal_audit WHERE acteur = ? AND action = 'connexion_reussie' ORDER BY seq DESC LIMIT ?").all(compteId, n) as { creeLe: string }[]).map(l => l.creeLe);
  const depuis = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
  const echecs7j = (d.prepare("SELECT COUNT(*) AS n FROM journal_audit WHERE cible = ? AND action IN ('connexion_echec','connexion_2fa_echec') AND cree_le > ?").get(compteId, depuis) as { n: number }).n;
  return { dernieres, echecs7j };
}

/* ---------- Événements ---------- */
export const listerEvenements = () =>
  db().prepare(`SELECT e.*, (SELECT COUNT(*) FROM inscriptions_evenement i WHERE i.evenement_id = e.id AND i.liste_attente = 0) AS inscrits,
    (SELECT COUNT(*) FROM inscriptions_evenement i WHERE i.evenement_id = e.id AND i.liste_attente = 1) AS attente FROM evenements e
    ORDER BY CASE WHEN e.date = '' THEN 1 ELSE 0 END, e.date ASC, e.titre ASC`).all() as EvenementListe[];
export function creerEvenement(e: Omit<Evenement, 'id'>) {
  const id = randomUUID();
  db().prepare('INSERT INTO evenements (id, titre, type, date, lieu, description, places) VALUES (?,?,?,?,?,?,?)').run(id, e.titre, e.type, e.date, e.lieu, e.description, e.places);
  return id;
}
export const lireEvenement = (id: string) => db().prepare('SELECT * FROM evenements WHERE id = ?').get(id) as Evenement | undefined;
/** Modifie l'événement. Si les places augmentent, les premiers de la liste d'attente passent inscrits (`promus` : à prévenir). */
export function modifierEvenement(id: string, e: Omit<Evenement, 'id'>): { ok: boolean; promus: Promu[] } {
  const d = db();
  return d.transaction(() => {
    const ok = d.prepare('UPDATE evenements SET titre=?, type=?, date=?, lieu=?, description=?, places=? WHERE id=?').run(e.titre, e.type, e.date, e.lieu, e.description, e.places, id).changes > 0;
    return { ok, promus: ok ? promouvoirAttente(d, id) : [] };
  })();
}

/* ---------- Inscriptions aux événements ---------- */
/** `attente` : l'événement est complet, la personne est notée sur la liste d'attente. */
export type ResultatInscription = 'ok' | 'attente' | 'deja' | 'complet' | 'ferme' | 'inconnu';
/** Inscrit une personne. Tout se joue dans une transaction : deux demandes simultanées ne peuvent pas dépasser le nombre de places. */
export function inscrireEvenement(evenementId: string, nom: string, email: string, aujourdhui: string): { etat: ResultatInscription; evenement?: Pick<Evenement, 'titre' | 'date' | 'lieu'> } {
  const d = db();
  return d.transaction(() => {
    const e = d.prepare('SELECT id, titre, date, lieu, places FROM evenements WHERE id = ?').get(evenementId) as Pick<Evenement, 'id' | 'titre' | 'date' | 'lieu' | 'places'> | undefined;
    if (!e) return { etat: 'inconnu' as const };
    if (e.places <= 0 || (e.date && e.date < aujourdhui)) return { etat: 'ferme' as const };
    const idx = indexEmail(email);
    if (d.prepare('SELECT 1 FROM inscriptions_evenement WHERE evenement_id = ? AND email_idx = ?').get(e.id, idx)) return { etat: 'deja' as const, evenement: e };
    const { n } = d.prepare('SELECT COUNT(*) AS n FROM inscriptions_evenement WHERE evenement_id = ? AND liste_attente = 0').get(e.id) as { n: number };
    const attente = n >= e.places;   // plus de place : la personne rejoint la liste d'attente
    const id = randomUUID(), maintenant = new Date().toISOString();
    d.prepare('INSERT INTO inscriptions_evenement (id, evenement_id, cree_le, nom, email, email_idx, consentement_le, liste_attente) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, e.id, maintenant, chiffrer(nom, `inscriptions_evenement.nom.${id}`), chiffrer(email, `inscriptions_evenement.email.${id}`), idx, maintenant, attente ? 1 : 0);
    return { etat: attente ? 'attente' as const : 'ok' as const, evenement: e };
  })();
}
export function listerInscrits(evenementId: string): Inscrit[] {
  const l = db().prepare('SELECT id, cree_le, nom, email, liste_attente FROM inscriptions_evenement WHERE evenement_id = ? ORDER BY liste_attente ASC, cree_le ASC, rowid ASC').all(evenementId) as { id: string; cree_le: string; nom: string; email: string; liste_attente: number }[];
  return l.map(i => ({ id: i.id, creeLe: i.cree_le, attente: i.liste_attente === 1, nom: dechiffrer(i.nom, `inscriptions_evenement.nom.${i.id}`), email: dechiffrer(i.email, `inscriptions_evenement.email.${i.id}`) }));
}
/** Retire une inscription. La place libérée va au premier de la liste d'attente (`promus` : à prévenir). */
export function supprimerInscrit(evenementId: string, id: string): { ok: boolean; promus: Promu[] } {
  const d = db();
  return d.transaction(() => {
    const ok = d.prepare('DELETE FROM inscriptions_evenement WHERE id = ? AND evenement_id = ?').run(id, evenementId).changes > 0;
    return { ok, promus: ok ? promouvoirAttente(d, evenementId) : [] };
  })();
}
/** Inscrit d'office la personne en attente la plus ancienne tant qu'il reste des places (événement à venir seulement). */
function promouvoirAttente(d: Database.Database, evenementId: string): Promu[] {
  const e = d.prepare('SELECT titre, date, lieu, places FROM evenements WHERE id = ?').get(evenementId) as { titre: string; date: string; lieu: string; places: number } | undefined;
  if (!e || e.places <= 0 || (e.date && e.date < aujourdhuiMaroc())) return [];
  const { n } = d.prepare('SELECT COUNT(*) AS n FROM inscriptions_evenement WHERE evenement_id = ? AND liste_attente = 0').get(evenementId) as { n: number };
  if (n >= e.places) return [];
  const suivants = d.prepare('SELECT id, nom, email FROM inscriptions_evenement WHERE evenement_id = ? AND liste_attente = 1 ORDER BY cree_le ASC, rowid ASC LIMIT ?').all(evenementId, e.places - n) as { id: string; nom: string; email: string }[];
  const promouvoir = d.prepare('UPDATE inscriptions_evenement SET liste_attente = 0 WHERE id = ?');
  return suivants.map(s => {
    promouvoir.run(s.id);
    return { nom: dechiffrer(s.nom, `inscriptions_evenement.nom.${s.id}`), email: dechiffrer(s.email, `inscriptions_evenement.email.${s.id}`), titre: e.titre, date: e.date, lieu: e.lieu };
  });
}

/* ---------- Visites et statistiques par jour ---------- */
export const compterVisite = (jour = aujourdhuiMaroc()) =>
  db().prepare('INSERT INTO visites (jour, nb) VALUES (?, 1) ON CONFLICT(jour) DO UPDATE SET nb = nb + 1').run(jour);
/** Remet le compteur de visites à zéro (efface les totaux par jour ; aucune donnée personnelle n'est concernée). */
export const reinitialiserVisites = () => db().prepare('DELETE FROM visites').run().changes;
/** Les `jours` derniers jours (heure du Maroc), du plus ancien au plus récent, jours sans activité compris. */
export function statistiquesParJour(jours = 14): StatistiquesJour {
  const base = new Date(`${aujourdhuiMaroc()}T00:00:00Z`);
  const liste: string[] = [];
  for (let k = jours - 1; k >= 0; k--) liste.push(new Date(base.getTime() - k * 86_400_000).toISOString().slice(0, 10));
  const modele = () => new Map(liste.map(j => [j, 0]));
  const visites = modele();
  for (const l of db().prepare('SELECT jour, nb FROM visites WHERE jour >= ?').all(liste[0]) as { jour: string; nb: number }[]) if (visites.has(l.jour)) visites.set(l.jour, l.nb);
  const depuis = new Date(base.getTime() - jours * 86_400_000).toISOString();   // marge d'un jour pour le décalage horaire
  const parJour = (table: 'inscriptions_evenement' | 'candidatures') => {
    const m = modele();
    for (const l of db().prepare(`SELECT cree_le FROM ${table} WHERE cree_le >= ?`).all(depuis) as { cree_le: string }[]) {
      const j = aujourdhuiMaroc(new Date(l.cree_le));
      if (m.has(j)) m.set(j, (m.get(j) ?? 0) + 1);
    }
    return [...m].map(([jour, nb]) => ({ jour, nb }));
  };
  return {
    visites: [...visites].map(([jour, nb]) => ({ jour, nb })),
    inscriptions: parJour('inscriptions_evenement'),
    candidatures: parJour('candidatures'),
    totalVisites: (db().prepare('SELECT COALESCE(SUM(nb), 0) AS n FROM visites').get() as { n: number }).n
  };
}
/** Efface les inscrits des événements terminés depuis plus de `jours` jours (on ne garde pas de données personnelles inutilement). */
export const purgerInscriptionsAnciennes = (aujourdhui: string, jours = 60) => {
  const limite = new Date(Date.parse(aujourdhui + 'T00:00:00Z') - jours * 86400000).toISOString().slice(0, 10);
  return db().prepare("DELETE FROM inscriptions_evenement WHERE evenement_id IN (SELECT id FROM evenements WHERE date <> '' AND date < ?)").run(limite).changes;
};

/* ---------- Sondage « Quel atelier voulez-vous ? » ---------- */
export function listerOptionsSondage(actifsSeulement = false): OptionSondage[] {
  const l = db().prepare(`SELECT o.id, o.libelle, o.actif, COUNT(v.votant_idx) AS votes FROM sondage_options o
    LEFT JOIN sondage_votes v ON v.option_id = o.id ${actifsSeulement ? 'WHERE o.actif = 1' : ''} GROUP BY o.id ORDER BY o.ordre ASC, o.rowid ASC`).all() as { id: string; libelle: string; actif: number; votes: number }[];
  return l.map(o => ({ id: o.id, libelle: o.libelle, actif: o.actif === 1, votes: o.votes }));
}
export const choixDuVotant = (votantIdx: string) =>
  (db().prepare('SELECT option_id FROM sondage_votes WHERE votant_idx = ?').all(votantIdx) as { option_id: string }[]).map(r => r.option_id);
/** Enregistre (ou remplace) le bulletin d'un navigateur. Seuls les thèmes existants et actifs sont comptés, 3 au plus. */
export function voterSondage(votantIdx: string, optionIds: string[], suggestion: string): number {
  const d = db();
  return d.transaction(() => {
    const valides = Array.from(new Set(optionIds)).filter(id => d.prepare('SELECT 1 FROM sondage_options WHERE id = ? AND actif = 1').get(id)).slice(0, 3);
    d.prepare('DELETE FROM sondage_bulletins WHERE votant_idx = ?').run(votantIdx); // les votes précédents partent avec (cascade)
    d.prepare('INSERT INTO sondage_bulletins (votant_idx, cree_le, suggestion) VALUES (?,?,?)').run(votantIdx, new Date().toISOString(), suggestion);
    const iv = d.prepare('INSERT INTO sondage_votes (votant_idx, option_id) VALUES (?,?)');
    valides.forEach(id => iv.run(votantIdx, id));
    return valides.length;
  })();
}
export const compterBulletins = () => (db().prepare('SELECT COUNT(*) AS n FROM sondage_bulletins').get() as { n: number }).n;
/** Idées libres, regroupées : texte, nombre de personnes qui l'ont proposée. */
export const listerSuggestionsSondage = () =>
  db().prepare("SELECT suggestion AS texte, COUNT(*) AS n FROM sondage_bulletins WHERE suggestion <> '' GROUP BY lower(suggestion) ORDER BY n DESC, texte ASC LIMIT 50").all() as { texte: string; n: number }[];
export const ecarterSuggestion = (texte: string) => db().prepare("UPDATE sondage_bulletins SET suggestion = '' WHERE lower(suggestion) = lower(?)").run(texte).changes;
export function creerOptionSondage(libelle: string) {
  const id = randomUUID();
  const ordre = (db().prepare('SELECT COALESCE(MAX(ordre), -1) + 1 AS o FROM sondage_options').get() as { o: number }).o;
  db().prepare('INSERT INTO sondage_options (id, libelle, ordre, actif, cree_le) VALUES (?,?,?,1,?)').run(id, libelle, ordre, new Date().toISOString());
  return id;
}
export const modifierOptionSondage = (id: string, libelle: string, actif: boolean) =>
  db().prepare('UPDATE sondage_options SET libelle = ?, actif = ? WHERE id = ?').run(libelle, actif ? 1 : 0, id).changes > 0;
export const supprimerOptionSondage = (id: string) => db().prepare('DELETE FROM sondage_options WHERE id = ?').run(id).changes > 0;
export const remettreSondageAZero = () => db().prepare('DELETE FROM sondage_bulletins').run().changes;
export const supprimerEvenement = (id: string) => db().prepare('DELETE FROM evenements WHERE id = ?').run(id).changes > 0;

/* ---------- Équipe ---------- */
export const listerEquipe = () => db().prepare('SELECT id, nom, role, email, presentation, prenom FROM equipe ORDER BY ordre ASC, rowid ASC').all() as Membre[];
export function creerMembre(m: Omit<Membre, 'id'>) {
  const id = randomUUID();
  const ordre = (db().prepare('SELECT COALESCE(MAX(ordre), -1) + 1 AS o FROM equipe').get() as { o: number }).o;
  db().prepare('INSERT INTO equipe (id, nom, role, ordre, email, presentation, prenom) VALUES (?,?,?,?,?,?,?)').run(id, m.nom, m.role, ordre, m.email ?? '', m.presentation ?? '', m.prenom ?? '');
  return id;
}
export function importerMembres(membres: Omit<Membre, 'id'>[]) {
  const base = listerEquipe();
  const cle = (nom: string) => nom.normalize('NFKC').trim().toLocaleLowerCase('fr').split(/\s+/).sort().join(' ');
  const existants = new Map(base.map(m => [cle(m.nom), { id: m.id, role: m.role }]));
  let ordre = (db().prepare('SELECT COALESCE(MAX(ordre), -1) + 1 AS o FROM equipe').get() as { o: number }).o;
  let ajoutes = 0;
  let actualises = 0;
  let ignores = 0;
  const inserer = db().prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)');
  const modifier = db().prepare('UPDATE equipe SET nom = ?, role = ? WHERE id = ?');
  const tx = db().transaction(() => {
    for (const m of membres) {
      const k = cle(m.nom);
      const membreExistant = existants.get(k);
      if (membreExistant) {
        if (membreExistant.role !== m.role || base.find(x => x.id === membreExistant.id)?.nom !== m.nom) { modifier.run(m.nom, m.role, membreExistant.id); membreExistant.role = m.role; actualises++; }
        else ignores++;
        continue;
      }
      const id = randomUUID();
      inserer.run(id, m.nom, m.role, ordre++);
      existants.set(k, { id, role: m.role });
      ajoutes++;
    }
  });
  tx();
  return { ajoutes, actualises, ignores };
}
export const modifierMembre = (id: string, m: Omit<Membre, 'id'>) => db().prepare('UPDATE equipe SET nom=?, role=?, email=?, presentation=?, prenom=? WHERE id=?').run(m.nom, m.role, m.email ?? '', m.presentation ?? '', m.prenom ?? '', id).changes > 0;
export const supprimerMembre = (id: string) => db().prepare('DELETE FROM equipe WHERE id = ?').run(id).changes > 0;

/* ---------- Comptes individuels du bureau ---------- */
export const listerComptesAdmin = () => db().prepare(`
  SELECT c.id, c.membre_id AS membreId, e.nom, e.role, c.identifiant, c.email, c.cree_le AS creeLe, c.role_acces AS roleAcces, c.totp_actif AS totpActif
  FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id ORDER BY e.ordre, e.nom
`).all().map(l => ({ ...(l as CompteAdmin), totpActif: !!(l as { totpActif: number }).totpActif })) as CompteAdmin[];
export const compterComptesAdmin = () => (db().prepare('SELECT COUNT(*) AS total FROM comptes_admin').get() as { total: number }).total;
type LigneSecret = Omit<SecretCompteAdmin, 'totpActif'> & { totpActif: number };
export function lireCompteAdminParIdentifiant(identifiant: string): SecretCompteAdmin | undefined {
  const l = db().prepare(`
    SELECT c.id, c.membre_id AS membreId, e.nom, e.role, c.identifiant, c.email, c.cree_le AS creeLe, c.sel, c.empreinte,
      c.role_acces AS roleAcces, c.version_session AS versionSession, c.totp_actif AS totpActif
    FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id WHERE c.email = @v COLLATE NOCASE OR c.identifiant = @v COLLATE NOCASE
    ORDER BY (c.email = @v COLLATE NOCASE) DESC LIMIT 1
  `).get({ v: identifiant }) as LigneSecret | undefined;
  return l && { ...l, totpActif: !!l.totpActif };
}
export function lireCompteAdminParId(id: string): SecretCompteAdmin | undefined {
  const l = db().prepare(`
    SELECT c.id, c.membre_id AS membreId, e.nom, e.role, c.identifiant, c.email, c.cree_le AS creeLe, c.sel, c.empreinte,
      c.role_acces AS roleAcces, c.version_session AS versionSession, c.totp_actif AS totpActif
    FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id WHERE c.id = ?
  `).get(id) as LigneSecret | undefined;
  return l && { ...l, totpActif: !!l.totpActif };
}
/** Lecture minimale faite à chaque requête d'administration : droits et version de session du compte. */
export const lireSessionCompte = (id: string) =>
  db().prepare('SELECT c.role_acces AS roleAcces, c.version_session AS versionSession, c.identifiant AS identifiant, c.totp_actif AS totpActif, IFNULL(e.role, \'\') AS fonction FROM comptes_admin c LEFT JOIN equipe e ON e.id = c.membre_id WHERE c.id = ?').get(id) as
    { roleAcces: RoleAcces; versionSession: number; identifiant: string; totpActif: number; fonction: string } | undefined;
export const compteAdminExiste = (id: string) => !!db().prepare('SELECT 1 FROM comptes_admin WHERE id = ?').get(id);
export function creerCompteAdmin(membreId: string, identifiant: string, email: string, sel: string, empreinte: string, roleAcces: RoleAcces = 'membre') {
  const id = randomUUID();
  db().prepare('INSERT INTO comptes_admin (id, membre_id, identifiant, email, sel, empreinte, cree_le, role_acces) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, membreId, identifiant, email, sel, empreinte, new Date().toISOString(), roleAcces);
  return id;
}
export function creerPremierCompteAdmin(membreId: string, identifiant: string, email: string, sel: string, empreinte: string, roleAcces: RoleAcces = 'president') {
  const tx = db().transaction(() => {
    if (compterComptesAdmin() > 0) return null;
    return creerCompteAdmin(membreId, identifiant, email, sel, empreinte, roleAcces); // le premier compte a tous les droits
  });
  return tx();
}
/** Membres du bureau qui n'ont pas encore de compte : ils peuvent activer le leur. */
export const listerMembresSansCompte = () => db().prepare(`
  SELECT e.id, e.nom, e.role FROM equipe e WHERE trim(e.nom) <> '' AND NOT EXISTS (SELECT 1 FROM comptes_admin c WHERE c.membre_id = e.id) ORDER BY e.ordre, e.nom
`).all() as Pick<Membre, 'id' | 'nom' | 'role'>[];
/** Petites valeurs mémorisées par le site (ex. dernière empreinte appliquée à un compte). */
export const lireMeta = (cle: string) => (db().prepare('SELECT valeur FROM meta WHERE cle = ?').get(cle) as { valeur: string } | undefined)?.valeur;
export const ecrireMeta = (cle: string, valeur: string) => { db().prepare('INSERT OR REPLACE INTO meta (cle, valeur) VALUES (?, ?)').run(cle, valeur); };
/* ---------- Newsletter ---------- */
export type Abonne = { id: string; email: string; creeLe: string; statut: 'en_attente' | 'actif'; verifie: boolean };
/** Résultat d'une inscription : adresse enregistrée, confirmation à envoyer, ou adresse déjà inscrite. */
export type EtatInscription = 'nouveau' | 'a_confirmer' | 'deja_actif';

/** Inscrit une adresse. Avec `verification`, elle reste « en attente » jusqu'au clic sur le lien reçu par e-mail ; sans, elle est active tout de suite. */
export function inscrireNewsletter(email: string, verification: boolean): { id: string; etat: EtatInscription } {
  const d = db();
  return d.transaction(() => {
    const idx = indexEmail(email);
    const ligne = d.prepare('SELECT id, statut FROM newsletter WHERE email_idx = ?').get(idx) as { id: string; statut: string } | undefined;
    if (ligne) {
      if (ligne.statut === 'actif') return { id: ligne.id, etat: 'deja_actif' as const };
      if (!verification) { d.prepare("UPDATE newsletter SET statut = 'actif' WHERE id = ?").run(ligne.id); return { id: ligne.id, etat: 'nouveau' as const }; }
      return { id: ligne.id, etat: 'a_confirmer' as const };
    }
    const id = randomUUID(), maintenant = new Date().toISOString();
    d.prepare('INSERT INTO newsletter (id, cree_le, statut, email, email_idx, verifie, consentement_le) VALUES (?,?,?,?,?,0,?)')
      .run(id, maintenant, verification ? 'en_attente' : 'actif', chiffrer(email, `newsletter.email.${id}`), idx, maintenant);
    return { id, etat: verification ? 'a_confirmer' as const : 'nouveau' as const };
  })();
}
/** Adresse d'un abonné, pour lui écrire (déchiffrée). */
export function emailAbonne(id: string): string | null {
  const l = db().prepare('SELECT email FROM newsletter WHERE id = ?').get(id) as { email: string } | undefined;
  return l ? dechiffrer(l.email, `newsletter.email.${id}`) : null;
}
export const statutAbonne = (id: string) => (db().prepare('SELECT statut FROM newsletter WHERE id = ?').get(id) as { statut: 'en_attente' | 'actif' } | undefined)?.statut ?? null;
/** Confirme l'adresse (clic sur le lien reçu par e-mail). */
export function confirmerAbonne(id: string): 'ok' | 'deja' | 'inconnu' {
  const s = statutAbonne(id);
  if (!s) return 'inconnu';
  if (s === 'actif') return 'deja';
  db().prepare("UPDATE newsletter SET statut = 'actif', verifie = 1 WHERE id = ?").run(id);
  return 'ok';
}
/** Désinscription : la ligne, donc l'adresse, est supprimée. */
export const supprimerAbonne = (id: string) => db().prepare('DELETE FROM newsletter WHERE id = ?').run(id).changes > 0;
/** Abandonne les inscriptions jamais confirmées au bout de quelques jours. */
export const purgerAbonnesEnAttente = (jours = 14) =>
  db().prepare("DELETE FROM newsletter WHERE statut = 'en_attente' AND cree_le < ?").run(new Date(Date.now() - jours * 86400000).toISOString()).changes;
export function listerAbonnes(): Abonne[] {
  const l = db().prepare('SELECT id, cree_le, statut, email, verifie FROM newsletter ORDER BY cree_le DESC').all() as { id: string; cree_le: string; statut: 'en_attente' | 'actif'; email: string; verifie: number }[];
  return l.map(a => ({ id: a.id, creeLe: a.cree_le, statut: a.statut, verifie: a.verifie === 1, email: dechiffrer(a.email, `newsletter.email.${a.id}`) }));
}

export const emailCompteUtilise = (email: string) => !!db().prepare('SELECT 1 FROM comptes_admin WHERE email = ? COLLATE NOCASE').get(email);
export const supprimerCompteAdmin = (id: string) => db().prepare('DELETE FROM comptes_admin WHERE id = ?').run(id).changes > 0;

/** Nombre de comptes qui peuvent gérer les comptes (président, encadrant) : il doit toujours en rester un. */
export const compterAdministrateurs = () =>
  (db().prepare("SELECT COUNT(*) AS n FROM comptes_admin WHERE role_acces IN ('president','encadrant')").get() as { n: number }).n;
export function changerRoleAcces(id: string, role: RoleAcces) {
  if (!ROLE_IDS.includes(role)) throw new Error('Rôle inconnu.');
  return db().prepare('UPDATE comptes_admin SET role_acces = ? WHERE id = ?').run(role, id).changes > 0;
}
/** Remplace le mot de passe et déconnecte toutes les sessions du compte. Renvoie la nouvelle version de session. */
export function definirMotDePasse(id: string, sel: string, empreinte: string): number {
  return db().transaction(() => {
    db().prepare('UPDATE comptes_admin SET sel = ?, empreinte = ?, version_session = version_session + 1 WHERE id = ?').run(sel, empreinte, id);
    return (db().prepare('SELECT version_session AS v FROM comptes_admin WHERE id = ?').get(id) as { v: number }).v;
  })();
}
/** Déconnecte toutes les sessions du compte. Renvoie la nouvelle version de session. */
export function invaliderSessions(id: string): number {
  return db().transaction(() => {
    db().prepare('UPDATE comptes_admin SET version_session = version_session + 1 WHERE id = ?').run(id);
    return (db().prepare('SELECT version_session AS v FROM comptes_admin WHERE id = ?').get(id) as { v: number }).v;
  })();
}

/* ---------- Double authentification (TOTP) ---------- */
/** Enregistre un secret en attente de confirmation (la double authentification n'est active qu'après un premier code valide). */
export const preparerTotp = (id: string, secret: string) =>
  db().prepare('UPDATE comptes_admin SET totp_secret = ?, totp_actif = 0, totp_pas = 0 WHERE id = ?').run(chiffrer(secret, `comptes_admin.totp.${id}`), id).changes > 0;
export function lireSecretTotp(id: string): { secret: string; actif: boolean; pas: number } | null {
  const l = db().prepare('SELECT totp_secret AS s, totp_actif AS a, totp_pas AS p FROM comptes_admin WHERE id = ?').get(id) as { s: string; a: number; p: number } | undefined;
  if (!l || !l.s) return null;
  return { secret: dechiffrer(l.s, `comptes_admin.totp.${id}`), actif: !!l.a, pas: l.p };
}
/** Un code TOTP ne peut servir qu'une fois : le pas n'est accepté que s'il est postérieur au dernier. */
export const noterPasTotp = (id: string, pas: number) =>
  db().prepare('UPDATE comptes_admin SET totp_pas = ? WHERE id = ? AND totp_pas < ?').run(pas, id, pas).changes > 0;
export function activerTotp(id: string, pas: number, empreintesSecours: string[]) {
  db().transaction(() => {
    db().prepare('UPDATE comptes_admin SET totp_actif = 1, totp_pas = ? WHERE id = ?').run(pas, id);
    db().prepare('DELETE FROM codes_secours WHERE compte_id = ?').run(id);
    const ins = db().prepare('INSERT INTO codes_secours (compte_id, empreinte) VALUES (?,?)');
    for (const e of empreintesSecours) ins.run(id, e);
  })();
}
export function desactiverTotp(id: string) {
  db().transaction(() => {
    db().prepare("UPDATE comptes_admin SET totp_actif = 0, totp_secret = '', totp_pas = 0 WHERE id = ?").run(id);
    db().prepare('DELETE FROM codes_secours WHERE compte_id = ?').run(id);
  })();
}
/** Supprime le code de secours s'il existe : un code de secours ne sert qu'une fois. */
export const consommerCodeSecours = (id: string, empreinte: string) =>
  db().prepare('DELETE FROM codes_secours WHERE compte_id = ? AND empreinte = ?').run(id, empreinte).changes > 0;
export const compterCodesSecours = (id: string) =>
  (db().prepare('SELECT COUNT(*) AS n FROM codes_secours WHERE compte_id = ?').get(id) as { n: number }).n;

/* ---------- Clés d'accès (passkeys) ---------- */
export type CleAcces = { id: string; nom: string; creeLe: string; dernierUsage: string };
export type CleAccesComplete = CleAcces & { compteId: string; clePublique: string; compteur: number; transports: string[] };
export const MAX_CLES_ACCES = 10;
export const listerClesAcces = (compteId: string): CleAcces[] =>
  db().prepare('SELECT id, nom, cree_le AS creeLe, dernier_usage AS dernierUsage FROM cles_acces WHERE compte_id = ? ORDER BY cree_le').all(compteId) as CleAcces[];
export const compterClesAcces = (compteId: string) =>
  (db().prepare('SELECT COUNT(*) AS n FROM cles_acces WHERE compte_id = ?').get(compteId) as { n: number }).n;
export function lireCleAcces(id: string): CleAccesComplete | undefined {
  const l = db().prepare('SELECT id, compte_id AS compteId, cle_publique AS clePublique, compteur, transports, nom, cree_le AS creeLe, dernier_usage AS dernierUsage FROM cles_acces WHERE id = ?').get(id) as
    (Omit<CleAccesComplete, 'transports'> & { transports: string }) | undefined;
  return l && { ...l, transports: l.transports ? l.transports.split(',') : [] };
}
export const identifiantsClesAcces = (compteId: string): { id: string; transports: string[] }[] =>
  (db().prepare('SELECT id, transports FROM cles_acces WHERE compte_id = ?').all(compteId) as { id: string; transports: string }[]).map(l => ({ id: l.id, transports: l.transports ? l.transports.split(',') : [] }));
/** Ajoute une clé, sauf si le compte en a déjà trop ou si la clé existe déjà. */
export function ajouterCleAcces(c: { id: string; compteId: string; clePublique: string; compteur: number; transports: string[]; nom: string }): 'ok' | 'trop' | 'doublon' {
  return db().transaction(() => {
    if (compterClesAcces(c.compteId) >= MAX_CLES_ACCES) return 'trop' as const;
    if (db().prepare('SELECT 1 FROM cles_acces WHERE id = ?').get(c.id)) return 'doublon' as const;
    db().prepare('INSERT INTO cles_acces (id, compte_id, cle_publique, compteur, transports, nom, cree_le) VALUES (?,?,?,?,?,?,?)')
      .run(c.id, c.compteId, c.clePublique, c.compteur, c.transports.join(','), c.nom, new Date().toISOString());
    return 'ok' as const;
  })();
}
export const noterUsageCleAcces = (id: string, compteur: number) =>
  db().prepare('UPDATE cles_acces SET compteur = ?, dernier_usage = ? WHERE id = ?').run(compteur, new Date().toISOString(), id).changes > 0;
export const supprimerCleAcces = (compteId: string, id: string) =>
  db().prepare('DELETE FROM cles_acces WHERE id = ? AND compte_id = ?').run(id, compteId).changes > 0;
export const supprimerClesAcces = (compteId: string) => db().prepare('DELETE FROM cles_acces WHERE compte_id = ?').run(compteId).changes;
const VALIDITE_DEFI_MS = 5 * 60 * 1000;
/** Enregistre un défi à usage unique et renvoie son identifiant. Les défis périmés sont effacés au passage. */
export function creerDefiWebauthn(objet: 'enregistrement' | 'connexion', defi: string, compteId = ''): string {
  const id = randomUUID();
  db().transaction(() => {
    db().prepare('DELETE FROM defis_webauthn WHERE expire < ?').run(Date.now());
    db().prepare('INSERT INTO defis_webauthn (id, defi, objet, compte_id, expire) VALUES (?,?,?,?,?)').run(id, defi, objet, compteId, Date.now() + VALIDITE_DEFI_MS);
  })();
  return id;
}
/** Lit ET supprime le défi : un défi ne sert jamais deux fois. Renvoie null s'il est inconnu, périmé ou destiné à un autre usage. */
export function consommerDefiWebauthn(id: string, objet: 'enregistrement' | 'connexion'): { defi: string; compteId: string } | null {
  return db().transaction(() => {
    const l = db().prepare('SELECT defi, objet, compte_id AS compteId, expire FROM defis_webauthn WHERE id = ?').get(id) as { defi: string; objet: string; compteId: string; expire: number } | undefined;
    if (!l) return null;
    db().prepare('DELETE FROM defis_webauthn WHERE id = ?').run(id);
    return l.objet === objet && l.expire >= Date.now() ? { defi: l.defi, compteId: l.compteId } : null;
  })();
}

/* ---------- Actualités ---------- */
type LigneActu = { id: string; titre: string; contenu: string; publie: number; creeLe: string; auteur: string };
const versActu = (l: LigneActu): Actualite => ({ ...l, publie: !!l.publie });
export const listerActualites = (seulementPubliees = false, limite = 100) =>
  (db().prepare(`SELECT id, titre, contenu, publie, cree_le AS creeLe, auteur FROM actualites ${seulementPubliees ? 'WHERE publie = 1' : ''} ORDER BY cree_le DESC LIMIT ?`).all(limite) as LigneActu[]).map(versActu);
export function creerActualite(a: Pick<Actualite, 'titre' | 'contenu' | 'publie'>, auteur: string) {
  const id = randomUUID();
  db().prepare('INSERT INTO actualites (id, titre, contenu, publie, cree_le, auteur) VALUES (?,?,?,?,?,?)').run(id, a.titre, a.contenu, a.publie ? 1 : 0, new Date().toISOString(), auteur);
  return id;
}
export const modifierActualite = (id: string, a: Pick<Actualite, 'titre' | 'contenu' | 'publie'>) =>
  db().prepare('UPDATE actualites SET titre = ?, contenu = ?, publie = ? WHERE id = ?').run(a.titre, a.contenu, a.publie ? 1 : 0, id).changes > 0;
export const supprimerActualite = (id: string) => db().prepare('DELETE FROM actualites WHERE id = ?').run(id).changes > 0;

/* ---------- Messages de contact (chiffrés) ---------- */
type LigneMsg = { id: string; cree_le: string; nom: string; email: string; sujet: string; message: string; lu: number };
export function ajouterMessage(m: Pick<MessageContact, 'nom' | 'email' | 'sujet' | 'message'>) {
  const id = randomUUID();
  db().prepare('INSERT INTO messages_contact (id, cree_le, nom, email, sujet, message) VALUES (?,?,?,?,?,?)').run(
    id, new Date().toISOString(), chiffrer(m.nom, `messages_contact.nom.${id}`), chiffrer(m.email, `messages_contact.email.${id}`),
    chiffrer(m.sujet, `messages_contact.sujet.${id}`), chiffrer(m.message, `messages_contact.message.${id}`));
  return id;
}
export const listerMessages = (): MessageContact[] =>
  (db().prepare('SELECT id, cree_le, nom, email, sujet, message, lu FROM messages_contact ORDER BY cree_le DESC LIMIT 500').all() as LigneMsg[]).map(l => ({
    id: l.id, creeLe: l.cree_le, lu: !!l.lu,
    nom: dechiffrer(l.nom, `messages_contact.nom.${l.id}`), email: dechiffrer(l.email, `messages_contact.email.${l.id}`),
    sujet: dechiffrer(l.sujet, `messages_contact.sujet.${l.id}`), message: dechiffrer(l.message, `messages_contact.message.${l.id}`)
  }));
export const compterMessagesNonLus = () => (db().prepare('SELECT COUNT(*) AS n FROM messages_contact WHERE lu = 0').get() as { n: number }).n;
export const marquerMessage = (id: string, lu: boolean) => db().prepare('UPDATE messages_contact SET lu = ? WHERE id = ?').run(lu ? 1 : 0, id).changes > 0;
export const supprimerMessage = (id: string) => db().prepare('DELETE FROM messages_contact WHERE id = ?').run(id).changes > 0;

/* ---------- CTF : défis, résolutions, classement ---------- */
type LigneDefi = Omit<Defi, 'publie'> & { publie: number };
export const listerDefis = (seulementPublies = false) =>
  (db().prepare(`SELECT id, titre, categorie, difficulte, points, description, publie FROM ctf_defis ${seulementPublies ? 'WHERE publie = 1' : ''}
    ORDER BY CASE difficulte WHEN 'facile' THEN 0 WHEN 'moyen' THEN 1 ELSE 2 END, points, titre`).all() as LigneDefi[]).map(l => ({ ...l, publie: !!l.publie }));
export function creerDefi(d: Omit<Defi, 'id'>) {
  const id = randomUUID();
  db().prepare('INSERT INTO ctf_defis (id, titre, categorie, difficulte, points, description, publie, cree_le) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, d.titre, d.categorie, d.difficulte, d.points, d.description, d.publie ? 1 : 0, new Date().toISOString());
  return id;
}
export const modifierDefi = (id: string, d: Omit<Defi, 'id'>) =>
  db().prepare('UPDATE ctf_defis SET titre = ?, categorie = ?, difficulte = ?, points = ?, description = ?, publie = ? WHERE id = ?')
    .run(d.titre, d.categorie, d.difficulte, d.points, d.description, d.publie ? 1 : 0, id).changes > 0;
export const supprimerDefi = (id: string) => db().prepare('DELETE FROM ctf_defis WHERE id = ?').run(id).changes > 0;
export const listerResolutions = () => db().prepare(`
  SELECT r.id, r.defi_id AS defiId, d.titre AS defiTitre, r.participant, r.cree_le AS creeLe
  FROM ctf_resolutions r JOIN ctf_defis d ON d.id = r.defi_id ORDER BY r.cree_le DESC LIMIT 500`).all() as Resolution[];
export function ajouterResolution(defiId: string, participant: string): 'ok' | 'doublon' | 'defi_inconnu' {
  if (!db().prepare('SELECT 1 FROM ctf_defis WHERE id = ?').get(defiId)) return 'defi_inconnu';
  try { db().prepare('INSERT INTO ctf_resolutions (id, defi_id, participant, cree_le) VALUES (?,?,?,?)').run(randomUUID(), defiId, participant, new Date().toISOString()); return 'ok'; }
  catch (e) { if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return 'doublon'; throw e; }
}
export const supprimerResolution = (id: string) => db().prepare('DELETE FROM ctf_resolutions WHERE id = ?').run(id).changes > 0;
/** Classement public : somme des points des défis publiés résolus, en cas d'égalité le plus tôt arrivé passe devant. */
export const classement = (limite = 10) => db().prepare(`
  SELECT MIN(r.participant) AS participant, SUM(d.points) AS points, COUNT(*) AS defis
  FROM ctf_resolutions r JOIN ctf_defis d ON d.id = r.defi_id WHERE d.publie = 1
  GROUP BY LOWER(r.participant) ORDER BY points DESC, defis DESC, MIN(r.cree_le) ASC LIMIT ?`).all(limite) as LigneClassement[];

/* ---------- Ressources ---------- */
export const listerRessources = () =>
  db().prepare('SELECT id, titre, url, categorie, type, niveau, description FROM ressources ORDER BY categorie, titre').all() as Ressource[];
export function creerRessource(r: Omit<Ressource, 'id'>) {
  const id = randomUUID();
  db().prepare('INSERT INTO ressources (id, titre, url, categorie, type, niveau, description, cree_le) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, r.titre, r.url, r.categorie, r.type, r.niveau, r.description, new Date().toISOString());
  return id;
}
export const modifierRessource = (id: string, r: Omit<Ressource, 'id'>) =>
  db().prepare('UPDATE ressources SET titre = ?, url = ?, categorie = ?, type = ?, niveau = ?, description = ? WHERE id = ?').run(r.titre, r.url, r.categorie, r.type, r.niveau, r.description, id).changes > 0;
export const supprimerRessource = (id: string) => db().prepare('DELETE FROM ressources WHERE id = ?').run(id).changes > 0;

/* ---------- FAQ : questions du club et réponses écrites par les visiteurs ---------- */
export const listerQuestionsFaq = (): QuestionFaq[] => db().prepare('SELECT id, question FROM faq_questions ORDER BY ordre ASC, rowid ASC').all() as QuestionFaq[];
export function creerQuestionFaq(question: string) {
  const id = randomUUID();
  const ordre = (db().prepare('SELECT COALESCE(MAX(ordre), -1) + 1 AS o FROM faq_questions').get() as { o: number }).o;
  db().prepare('INSERT INTO faq_questions (id, question, ordre) VALUES (?,?,?)').run(id, question, ordre);
  return id;
}
export const modifierQuestionFaq = (id: string, question: string) => db().prepare('UPDATE faq_questions SET question = ? WHERE id = ?').run(question, id).changes > 0;
/** Supprime la question et, avec elle, toutes les réponses reçues. */
export const supprimerQuestionFaq = (id: string) => db().prepare('DELETE FROM faq_questions WHERE id = ?').run(id).changes > 0;
/** Faux si la question n'existe plus. */
export function ajouterReponseFaq(questionId: string, texte: string): boolean {
  if (!db().prepare('SELECT 1 FROM faq_questions WHERE id = ?').get(questionId)) return false;
  const id = randomUUID();
  db().prepare('INSERT INTO faq_reponses (id, cree_le, texte, question_id) VALUES (?,?,?,?)').run(id, new Date().toISOString(), chiffrer(texte, `faq_reponses.texte.${id}`), questionId);
  return true;
}
export function listerQuestionsFaqAdmin(): QuestionFaqAdmin[] {
  const lignes = db().prepare('SELECT id, cree_le, texte, question_id FROM faq_reponses WHERE question_id IS NOT NULL AND candidature_id IS NULL ORDER BY cree_le DESC').all() as { id: string; cree_le: string; texte: string; question_id: string }[];
  const parQuestion = new Map<string, ReponseFaq[]>();
  for (const r of lignes) {
    const l = parQuestion.get(r.question_id) ?? [];
    l.push({ id: r.id, creeLe: r.cree_le, texte: dechiffrer(r.texte, `faq_reponses.texte.${r.id}`) });
    parQuestion.set(r.question_id, l);
  }
  return listerQuestionsFaq().map(q => ({ ...q, reponses: parQuestion.get(q.id) ?? [] }));
}
export const supprimerReponseFaq = (id: string) => db().prepare('DELETE FROM faq_reponses WHERE id = ?').run(id).changes > 0;
/** Efface les réponses de plus de `jours` jours : on ne garde pas de texte libre indéfiniment. */
export const purgerReponsesFaq = (jours = 180) =>
  db().prepare('DELETE FROM faq_reponses WHERE candidature_id IS NULL AND cree_le < ?').run(new Date(Date.now() - jours * 86400000).toISOString()).changes;

/* Notifications push : l'adresse technique du navigateur et ses clés sont chiffrées ; l'empreinte à clé sert à éviter les doublons. */
const MAX_ABONNES_PUSH = 5000;
export function ajouterAbonnementPush(a: { endpoint: string; p256dh: string; auth: string }): 'ok' | 'deja' | 'plein' {
  const empreinte = empreinteCle('push', a.endpoint);
  const d = db();
  const existe = d.prepare('SELECT id FROM abonnements_push WHERE empreinte = ?').get(empreinte) as { id: string } | undefined;
  if (existe) {
    // Même navigateur qui se réabonne : ses clés ont pu changer.
    d.prepare('UPDATE abonnements_push SET p256dh = ?, auth = ? WHERE id = ?').run(chiffrer(a.p256dh, `abonnements_push.p256dh.${existe.id}`), chiffrer(a.auth, `abonnements_push.auth.${existe.id}`), existe.id);
    return 'deja';
  }
  if ((d.prepare('SELECT COUNT(*) AS n FROM abonnements_push').get() as { n: number }).n >= MAX_ABONNES_PUSH) return 'plein';
  const id = randomUUID();
  d.prepare('INSERT INTO abonnements_push (id, empreinte, cree_le, endpoint, p256dh, auth) VALUES (?,?,?,?,?,?)')
    .run(id, empreinte, new Date().toISOString(), chiffrer(a.endpoint, `abonnements_push.endpoint.${id}`), chiffrer(a.p256dh, `abonnements_push.p256dh.${id}`), chiffrer(a.auth, `abonnements_push.auth.${id}`));
  return 'ok';
}
export const retirerAbonnementPush = (endpoint: string) => db().prepare('DELETE FROM abonnements_push WHERE empreinte = ?').run(empreinteCle('push', endpoint)).changes;
export const retirerAbonnementPushId = (id: string) => db().prepare('DELETE FROM abonnements_push WHERE id = ?').run(id).changes;
export const compterAbonnementsPush = () => (db().prepare('SELECT COUNT(*) AS n FROM abonnements_push').get() as { n: number }).n;
export function listerAbonnementsPush(): { id: string; endpoint: string; p256dh: string; auth: string }[] {
  const lignes = db().prepare('SELECT id, endpoint, p256dh, auth FROM abonnements_push ORDER BY cree_le').all() as { id: string; endpoint: string; p256dh: string; auth: string }[];
  const sortie: { id: string; endpoint: string; p256dh: string; auth: string }[] = [];
  for (const l of lignes) {
    try { sortie.push({ id: l.id, endpoint: dechiffrer(l.endpoint, `abonnements_push.endpoint.${l.id}`), p256dh: dechiffrer(l.p256dh, `abonnements_push.p256dh.${l.id}`), auth: dechiffrer(l.auth, `abonnements_push.auth.${l.id}`) }); } catch { /* ligne illisible (clé changée) : ignorée */ }
  }
  return sortie;
}

// Bandeau d'annonce affiché en haut de l'accueil (modifiable depuis l'administration). Stocké dans la table meta.
export type Annonce = { actif: boolean; texte: string; lien: string; modifieLe: string };
export function lireAnnonce(): Annonce {
  // Par défaut (aucune annonce enregistrée) : « Inscriptions ouvertes ». L'admin peut la modifier ou la retirer.
  const parDefaut: Annonce = { actif: true, texte: 'Inscriptions ouvertes : rejoins CYGNOS !', lien: '#rejoindre', modifieLe: 'defaut' };
  const vide: Annonce = { actif: false, texte: '', lien: '', modifieLe: '' };
  try {
    const l = db().prepare("SELECT valeur FROM meta WHERE cle = 'annonce'").get() as { valeur: string } | undefined;
    if (!l) return parDefaut;
    const a = JSON.parse(l.valeur) as Partial<Annonce>;
    return { actif: a.actif === true, texte: String(a.texte ?? '').slice(0, 160), lien: String(a.lien ?? '').slice(0, 300), modifieLe: String(a.modifieLe ?? '') };
  } catch { return vide; }
}
export function ecrireAnnonce(a: { actif: boolean; texte: string; lien: string }): void {
  db().prepare("INSERT INTO meta (cle, valeur) VALUES ('annonce', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur")
    .run(JSON.stringify({ ...a, modifieLe: new Date().toISOString() }));
}

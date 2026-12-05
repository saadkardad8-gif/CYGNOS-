import Database from 'better-sqlite3';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DOMAINES, EQUIPE_DEFAUT, EVENEMENTS_DEFAUT, type Difficulte, type Statut } from './data';
import { ROLE_IDS, type RoleAcces } from './roles';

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
};
export type Evenement = { id: string; titre: string; type: string; date: string; lieu: string; description: string };
export type Membre = { id: string; nom: string; role: string };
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
    lieu TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT ''
  );

  /* Le bureau du club. */
  CREATE TABLE IF NOT EXISTS equipe (
    id TEXT PRIMARY KEY, nom TEXT NOT NULL DEFAULT '', role TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0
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
  c: Omit<Candidature, 'id' | 'creeLe' | 'statut'>) {
  db.prepare(`INSERT INTO candidatures (id, cree_le, statut, nom, email, telephone, email_idx, campus, filiere, annee, niveau, motivation, consentement_le)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, creeLe, statut,
    chiffrer(c.nom, `candidatures.nom.${id}`), chiffrer(c.email, `candidatures.email.${id}`), chiffrer(c.telephone, `candidatures.telephone.${id}`),
    indexEmail(c.email), c.campus, c.filiere, c.annee, c.niveau, chiffrer(c.motivation, `candidatures.motivation.${id}`), consentementLe);
  const lien = db.prepare('INSERT OR IGNORE INTO candidature_domaines (candidature_id, domaine_id) VALUES (?,?)');
  for (const d of c.domaines) lien.run(id, d);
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
  const chemin = resolve(personnalise || CHEMIN_DEFAUT);
  const ancien = resolve(ANCIEN_CHEMIN);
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
  db.exec(SCHEMA);
  ajouterStatutLe(db); // après la création des tables : une base neuve a d'abord besoin de sa table candidatures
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
  return lignes.map(l => ({
    id: l.id, creeLe: l.cree_le, statut: l.statut, campus: l.campus, filiere: l.filiere, annee: l.annee, niveau: l.niveau,
    nom: dechiffrer(l.nom, `candidatures.nom.${l.id}`), email: dechiffrer(l.email, `candidatures.email.${l.id}`),
    telephone: dechiffrer(l.telephone, `candidatures.telephone.${l.id}`), motivation: dechiffrer(l.motivation, `candidatures.motivation.${l.id}`),
    domaines: domaines.get(l.id) ?? []
  }));
}

export function ajouterCandidature(c: Omit<Candidature, 'id' | 'creeLe' | 'statut'>): 'ok' | 'doublon' {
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
  db().prepare("SELECT * FROM evenements ORDER BY CASE WHEN date = '' THEN 1 ELSE 0 END, date ASC, titre ASC").all() as Evenement[];
export function creerEvenement(e: Omit<Evenement, 'id'>) {
  const id = randomUUID();
  db().prepare('INSERT INTO evenements (id, titre, type, date, lieu, description) VALUES (?,?,?,?,?,?)').run(id, e.titre, e.type, e.date, e.lieu, e.description);
  return id;
}
export const modifierEvenement = (id: string, e: Omit<Evenement, 'id'>) =>
  db().prepare('UPDATE evenements SET titre=?, type=?, date=?, lieu=?, description=? WHERE id=?').run(e.titre, e.type, e.date, e.lieu, e.description, id).changes > 0;
export const supprimerEvenement = (id: string) => db().prepare('DELETE FROM evenements WHERE id = ?').run(id).changes > 0;

/* ---------- Équipe ---------- */
export const listerEquipe = () => db().prepare('SELECT id, nom, role FROM equipe ORDER BY ordre ASC, rowid ASC').all() as Membre[];
export function creerMembre(m: Omit<Membre, 'id'>) {
  const id = randomUUID();
  const ordre = (db().prepare('SELECT COALESCE(MAX(ordre), -1) + 1 AS o FROM equipe').get() as { o: number }).o;
  db().prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)').run(id, m.nom, m.role, ordre);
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
export const modifierMembre = (id: string, m: Omit<Membre, 'id'>) => db().prepare('UPDATE equipe SET nom=?, role=? WHERE id=?').run(m.nom, m.role, id).changes > 0;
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

import Database from 'better-sqlite3';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DOMAINES, EQUIPE_DEFAUT, EVENEMENTS_DEFAUT, type Statut } from './data';
import { chiffrer, dechiffrer, empreinteCle, indexEmail, signerJournal } from './chiffrement';

export type Candidature = {
  id: string; creeLe: string; statut: Statut; nom: string; email: string; telephone: string;
  campus: string; filiere: string; annee: string; niveau: string; motivation: string; domaines: string[];
};
export type Evenement = { id: string; titre: string; type: string; date: string; lieu: string; description: string };
export type Membre = { id: string; nom: string; role: string };
export type CompteAdmin = { id: string; membreId: string; nom: string; role: string; identifiant: string; email: string; creeLe: string };
export type SecretCompteAdmin = CompteAdmin & { sel: string; empreinte: string };
export type LigneJournal = { seq: number; creeLe: string; acteur: string; action: string; cible: string };

/** Nom de la base : « CYGNOS Bastion » (fichier data/cygnos_bastion.db). */
export const NOM_BASE = 'cygnos_bastion';
const CHEMIN_DEFAUT = `./data/${NOM_BASE}.db`;
const ANCIEN_CHEMIN = './data/cygnos.db';
const VERSION_SCHEMA = '2';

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
    cree_le TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_comptes_admin_email ON comptes_admin(email COLLATE NOCASE) WHERE email <> '';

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

  /* Une candidature ne peut plus changer d'identité ni de date après sa création. */
  CREATE TRIGGER IF NOT EXISTS candidatures_champs_fixes BEFORE UPDATE OF id, cree_le, email_idx, consentement_le ON candidatures
    BEGIN SELECT RAISE(ABORT, 'candidatures : ce champ ne peut pas être modifié'); END;

  CREATE TABLE IF NOT EXISTS meta (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
`;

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
  db.exec(SCHEMA);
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
export const changerStatut = (id: string, statut: string) => db().prepare('UPDATE candidatures SET statut = ? WHERE id = ?').run(statut, id).changes > 0;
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
  SELECT c.id, c.membre_id AS membreId, e.nom, e.role, c.identifiant, c.email, c.cree_le AS creeLe
  FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id ORDER BY e.ordre, e.nom
`).all() as CompteAdmin[];
export const compterComptesAdmin = () => (db().prepare('SELECT COUNT(*) AS total FROM comptes_admin').get() as { total: number }).total;
export const lireCompteAdminParIdentifiant = (identifiant: string) => db().prepare(`
  SELECT c.id, c.membre_id AS membreId, e.nom, e.role, c.identifiant, c.email, c.cree_le AS creeLe, c.sel, c.empreinte
  FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id WHERE c.identifiant = ? COLLATE NOCASE
`).get(identifiant) as SecretCompteAdmin | undefined;
export const compteAdminExiste = (id: string) => !!db().prepare('SELECT 1 FROM comptes_admin WHERE id = ?').get(id);
export function creerCompteAdmin(membreId: string, identifiant: string, email: string, sel: string, empreinte: string) {
  const id = randomUUID();
  db().prepare('INSERT INTO comptes_admin (id, membre_id, identifiant, email, sel, empreinte, cree_le) VALUES (?,?,?,?,?,?,?)')
    .run(id, membreId, identifiant, email, sel, empreinte, new Date().toISOString());
  return id;
}
export function creerPremierCompteAdmin(membreId: string, identifiant: string, email: string, sel: string, empreinte: string) {
  const tx = db().transaction(() => {
    if (compterComptesAdmin() > 0) return null;
    return creerCompteAdmin(membreId, identifiant, email, sel, empreinte);
  });
  return tx();
}
export const supprimerCompteAdmin = (id: string) => db().prepare('DELETE FROM comptes_admin WHERE id = ?').run(id).changes > 0;

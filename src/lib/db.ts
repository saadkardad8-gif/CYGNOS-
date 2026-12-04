import Database from 'better-sqlite3';
import { chmodSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { EQUIPE_DEFAUT, EVENEMENTS_DEFAUT, type Statut } from './data';

export type Candidature = {
  id: string; creeLe: string; statut: Statut; nom: string; email: string; telephone: string;
  campus: string; filiere: string; annee: string; niveau: string; motivation: string; domaines: string[];
};
export type Evenement = { id: string; titre: string; type: string; date: string; lieu: string; description: string };
export type Membre = { id: string; nom: string; role: string };
export type CompteAdmin = { id: string; membreId: string; nom: string; role: string; identifiant: string; email: string; creeLe: string };
export type SecretCompteAdmin = CompteAdmin & { sel: string; empreinte: string };

const globale = globalThis as unknown as { __cygnosDb?: Database.Database };

function ouvrir(): Database.Database {
  const chemin = resolve(process.env.DATABASE_PATH || './data/cygnos.db');
  mkdirSync(dirname(chemin), { recursive: true, mode: 0o700 });
  const db = new Database(chemin);
  if (process.platform !== 'win32') chmodSync(chemin, 0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('secure_delete = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS candidatures (
      id TEXT PRIMARY KEY, cree_le TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'nouvelle',
      nom TEXT NOT NULL, email TEXT NOT NULL, telephone TEXT NOT NULL, campus TEXT NOT NULL,
      filiere TEXT NOT NULL, annee TEXT NOT NULL, niveau TEXT NOT NULL, motivation TEXT NOT NULL, domaines TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_candidatures_email ON candidatures (lower(email));
    CREATE TABLE IF NOT EXISTS evenements (
      id TEXT PRIMARY KEY, titre TEXT NOT NULL, type TEXT NOT NULL, date TEXT NOT NULL DEFAULT '',
      lieu TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS equipe (
      id TEXT PRIMARY KEY, nom TEXT NOT NULL DEFAULT '', role TEXT NOT NULL, ordre INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS comptes_admin (
      id TEXT PRIMARY KEY, membre_id TEXT NOT NULL UNIQUE REFERENCES equipe(id) ON DELETE CASCADE,
      identifiant TEXT NOT NULL COLLATE NOCASE UNIQUE, email TEXT NOT NULL DEFAULT '', sel TEXT NOT NULL, empreinte TEXT NOT NULL,
      cree_le TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
  `);
  let colonnesComptes = db.prepare('PRAGMA table_info(comptes_admin)').all() as { name: string }[];
  if (colonnesComptes.some(c => c.name === 'email') && !colonnesComptes.some(c => c.name === 'identifiant')) {
    const migrerComptes = db.transaction(() => {
      const anciens = db.prepare('SELECT c.id, c.membre_id AS membreId, e.nom, c.email, c.sel, c.empreinte, c.cree_le AS creeLe FROM comptes_admin c JOIN equipe e ON e.id = c.membre_id').all() as { id: string; membreId: string; nom: string; email: string; sel: string; empreinte: string; creeLe: string }[];
      db.exec('ALTER TABLE comptes_admin RENAME TO comptes_admin_ancien');
      db.exec(`CREATE TABLE comptes_admin (
        id TEXT PRIMARY KEY, membre_id TEXT NOT NULL UNIQUE REFERENCES equipe(id) ON DELETE CASCADE,
        identifiant TEXT NOT NULL COLLATE NOCASE UNIQUE, email TEXT NOT NULL DEFAULT '', sel TEXT NOT NULL, empreinte TEXT NOT NULL, cree_le TEXT NOT NULL
      )`);
      const inserer = db.prepare('INSERT INTO comptes_admin (id, membre_id, identifiant, email, sel, empreinte, cree_le) VALUES (?,?,?,?,?,?,?)');
      for (const c of anciens) inserer.run(c.id, c.membreId, c.nom.trim(), c.email, c.sel, c.empreinte, c.creeLe);
      db.exec('DROP TABLE comptes_admin_ancien');
    });
    migrerComptes();
    colonnesComptes = db.prepare('PRAGMA table_info(comptes_admin)').all() as { name: string }[];
  }
  if (!colonnesComptes.some(c => c.name === 'email')) db.exec("ALTER TABLE comptes_admin ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_comptes_admin_email ON comptes_admin(email COLLATE NOCASE) WHERE email <> ''");
  // Contenus de départ : insérés une seule fois, même si tout est supprimé ensuite.
  if (!db.prepare("SELECT 1 FROM meta WHERE cle = 'amorce'").get()) {
    const tx = db.transaction(() => {
      const ie = db.prepare('INSERT INTO evenements (id, titre, type, date, lieu, description) VALUES (?,?,?,?,?,?)');
      EVENEMENTS_DEFAUT.forEach(e => ie.run(randomUUID(), e.titre, e.type, e.date, e.lieu, e.description));
      const im = db.prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)');
      EQUIPE_DEFAUT.forEach((m, i) => im.run(randomUUID(), m.nom, m.role, i));
      db.prepare("INSERT INTO meta (cle, valeur) VALUES ('amorce', '1')").run();
    });
    tx();
  }
  return db;
}
export const db = () => (globale.__cygnosDb ??= ouvrir());

/* ---------- Candidatures ---------- */
type LigneCand = Omit<Candidature, 'creeLe' | 'domaines'> & { cree_le: string; domaines: string };
const versCandidature = (r: LigneCand): Candidature => {
  const { cree_le, domaines, ...reste } = r;
  return { ...reste, creeLe: cree_le, domaines: JSON.parse(domaines) as string[] };
};
export const listerCandidatures = () =>
  (db().prepare('SELECT * FROM candidatures ORDER BY cree_le DESC').all() as LigneCand[]).map(versCandidature);

export function ajouterCandidature(c: Omit<Candidature, 'id' | 'creeLe' | 'statut'>): 'ok' | 'doublon' {
  try {
    db().prepare(`INSERT INTO candidatures (id, cree_le, statut, nom, email, telephone, campus, filiere, annee, niveau, motivation, domaines)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), new Date().toISOString(), 'nouvelle', c.nom, c.email, c.telephone, c.campus,
      c.filiere, c.annee, c.niveau, c.motivation, JSON.stringify(c.domaines));
    return 'ok';
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return 'doublon';
    throw e;
  }
}
export const changerStatut = (id: string, statut: string) => db().prepare('UPDATE candidatures SET statut = ? WHERE id = ?').run(statut, id).changes > 0;
export const supprimerCandidature = (id: string) => db().prepare('DELETE FROM candidatures WHERE id = ?').run(id).changes > 0;
export const supprimerToutesCandidatures = () => db().prepare('DELETE FROM candidatures').run().changes;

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

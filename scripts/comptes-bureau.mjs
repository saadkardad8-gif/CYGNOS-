// Crée un compte d'administration pour chaque membre du bureau, avec un mot de passe aléatoire robuste.
//   npm run comptes                 crée les comptes manquants
//   npm run comptes -- --renouveler génère aussi de nouveaux mots de passe pour les comptes existants (et ferme leurs sessions)
// Les mots de passe sont écrits UNE SEULE FOIS dans un fichier hors du projet (Bureau de Windows par défaut), jamais affichés ici.
// Le site doit avoir été démarré une fois avec cette version (npm run dev) pour que la base soit à jour.
import Database from 'better-sqlite3';
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomBytes, randomInt, scryptSync } from 'node:crypto';

const args = process.argv.slice(2);
const renouveler = args.includes('--renouveler');
const iSortie = args.indexOf('--sortie');
const racine = process.cwd();

const lireEnv = () => {
  const f = join(racine, '.env.local');
  const env = {};
  if (existsSync(f)) for (const l of readFileSync(f, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2]; }
  return env;
};
const env = lireEnv();
const chemin = resolve(process.env.DATABASE_PATH || env.DATABASE_PATH
  || (existsSync('./data/cygnos_bastion.db') ? './data/cygnos_bastion.db' : './data/cygnos.db'));
if (!existsSync(chemin)) { console.error(`Base introuvable : ${chemin}\nDémarrez d'abord le site (npm run dev) pour la créer.`); process.exit(1); }

const db = new Database(chemin);
db.pragma('foreign_keys = ON');
const colonnes = db.prepare('PRAGMA table_info(comptes_admin)').all().map(c => c.name);
if (!colonnes.includes('role_acces')) {
  console.error('La base n\'est pas encore à jour. Lancez « npm run dev », ouvrez http://localhost:3000 une fois, arrêtez le site, puis relancez cette commande.');
  process.exit(1);
}

// Mêmes règles que src/lib/roles.ts
const roleParDefaut = fonction => {
  const f = fonction.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (f.includes('president')) return 'president';
  if (f.includes('encadrant')) return 'encadrant';
  if (f.includes('ctf')) return 'chef_ctf';
  return 'membre';
};
const EMAILS = {
  'mehdi boutaibi': 'mehdi.boutaibi@edu.isga.ma', 'lahcen aitibourek': 'lahcen.aitibourek@isga.ma',
  'ismail el karmani': 'ismail.elkarmani@edu.isga.ma', 'el karmani ismail': 'ismail.elkarmani@edu.isga.ma',
  'saad kardad': 'saad.kardad@edu.isga.ma', 'zakariyaa raoudi': 'zakariyaa.raoudi@edu.isga.ma'
};

// 20 caractères tirés au hasard (≈ 115 bits), sans caractères ambigus (0/O, 1/l/I), avec au moins une minuscule, une majuscule, un chiffre et un symbole.
const CLASSES = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '#$%&*+-=?@^_'];
function genererMotDePasse(longueur = 20) {
  const tout = CLASSES.join('');
  const lettres = CLASSES.map(c => c[randomInt(c.length)]);
  while (lettres.length < longueur) lettres.push(tout[randomInt(tout.length)]);
  for (let i = lettres.length - 1; i > 0; i--) { const j = randomInt(i + 1); [lettres[i], lettres[j]] = [lettres[j], lettres[i]]; }
  return lettres.join('');
}
// Mêmes paramètres que src/lib/auth.ts : scrypt N=32768, r=8, p=1, 64 octets, sel de 16 octets en hexadécimal.
const hacher = mdp => { const sel = randomBytes(16).toString('hex'); return { sel, empreinte: scryptSync(mdp, sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex') }; };

const equipe = db.prepare('SELECT id, nom, role FROM equipe WHERE trim(nom) <> \'\' ORDER BY ordre, rowid').all();
const comptes = new Map(db.prepare('SELECT id, membre_id FROM comptes_admin').all().map(c => [c.membre_id, c.id]));
const ADMINS = ['president', 'encadrant'];
const lignes = [];
const resume = [];

db.transaction(() => {
  const premierCompte = comptes.size === 0;
  for (const m of equipe) {
    const existant = comptes.get(m.id);
    if (existant && !renouveler) { resume.push(`${m.nom} : compte déjà existant, inchangé (utilisez --renouveler pour un nouveau mot de passe)`); continue; }
    const mdp = genererMotDePasse();
    const { sel, empreinte } = hacher(mdp);
    if (existant) {
      db.prepare('UPDATE comptes_admin SET sel = ?, empreinte = ?, version_session = version_session + 1 WHERE id = ?').run(sel, empreinte, existant);
      resume.push(`${m.nom} : nouveau mot de passe, sessions fermées`);
    } else {
      // Le premier compte d'un site neuf reçoit tous les droits, comme à la création normale.
      const role = premierCompte && !lignes.length ? 'president' : roleParDefaut(m.role);
      const email = EMAILS[m.nom.trim().toLowerCase()] ?? '';
      db.prepare('INSERT INTO comptes_admin (id, membre_id, identifiant, email, sel, empreinte, cree_le, role_acces) VALUES (?,?,?,?,?,?,?,?)')
        .run(randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, '$1-$2-$3-$4-$5'), m.id, m.nom.trim(), email, sel, empreinte, new Date().toISOString(), role);
      resume.push(`${m.nom} : compte créé (rôle ${role})`);
    }
    lignes.push({ nom: m.nom.trim(), fonction: m.role, mdp });
  }
  // Garde-fou : le site doit garder au moins un compte président ou encadrant.
  const nbAdmins = db.prepare(`SELECT COUNT(*) AS n FROM comptes_admin WHERE role_acces IN (${ADMINS.map(() => '?').join(',')})`).get(...ADMINS).n;
  if (nbAdmins === 0) throw new Error('Aucun compte président ou encadrant : annulation.');
})();
db.close();

console.log(resume.join('\n'));
if (!lignes.length) { console.log('\nRien à écrire.'); process.exit(0); }

const bureau = join(homedir(), 'Desktop');
const sortie = iSortie >= 0 && args[iSortie + 1] ? resolve(args[iSortie + 1]) : join(existsSync(bureau) ? bureau : homedir(), 'CYGNOS-identifiants-bureau.txt');
const texte = [
  'CYGNOS : identifiants du back-office (http://localhost:3000/admin, ou l\'adresse du site en ligne)',
  `Générés le ${new Date().toLocaleString('fr-FR')}`,
  '',
  'À FAIRE : donner à chaque membre SEULEMENT sa ligne (message privé), puis SUPPRIMER ce fichier.',
  'Chaque membre doit ensuite changer son mot de passe et activer la double authentification (onglet « Mon compte »).',
  'Identifiant = nom complet, exactement comme ci-dessous.',
  '',
  ...lignes.map(l => `${l.nom} (${l.fonction})\n   identifiant : ${l.nom}\n   mot de passe : ${l.mdp}\n`)
].join('\n');
writeFileSync(sortie, texte, { mode: 0o600 });
try { chmodSync(sortie, 0o600); } catch { /* Windows : ignoré */ }
console.log(`\nMots de passe écrits dans : ${sortie}\nOuvrez ce fichier, transmettez à chacun sa ligne, puis supprimez-le.`);

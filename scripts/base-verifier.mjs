// Contrôle de santé de la base CYGNOS Bastion (lecture seule) :  npm run db:verifier
import Database from 'better-sqlite3';
import { existsSync, readFileSync } from 'node:fs';
import { createHmac, hkdfSync } from 'node:crypto';
import { resolve } from 'node:path';

if (existsSync('.env.local')) {
  for (const l of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = l.match(/^([A-Z_]+)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const chemin = resolve(process.env.DATABASE_PATH || './data/cygnos_bastion.db');
if (!existsSync(chemin)) { console.log(`Aucune base trouvée (${chemin}). Lancez d’abord le site : npm run dev.`); process.exit(1); }

const db = new Database(chemin, { readonly: true });
let anomalies = 0;
const ok = t => console.log('  ✔ ' + t);
const ko = t => { anomalies++; console.log('  ✘ ' + t); };

console.log(`Base : ${chemin}`);
console.log('\nTables');
for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all())
  console.log(`  ${name.padEnd(22)} ${db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n} ligne(s)`);

console.log('\nBureau du club');
for (const m of db.prepare('SELECT nom, role FROM equipe ORDER BY ordre').all()) console.log(`  - ${m.nom} (${m.role})`);

console.log('\nContrôles');
db.pragma('integrity_check', { simple: true }) === 'ok' ? ok('Fichier SQLite intact (integrity_check)') : ko('integrity_check en échec');
db.pragma('foreign_key_check').length === 0 ? ok('Relations entre tables cohérentes') : ko('Relations cassées (foreign_key_check)');

const clair = db.prepare("SELECT COUNT(*) AS n FROM candidatures WHERE nom NOT LIKE 'v1.%' OR email NOT LIKE 'v1.%' OR telephone NOT LIKE 'v1.%' OR motivation NOT LIKE 'v1.%'").get().n;
clair === 0 ? ok('Données personnelles des candidatures chiffrées') : ko(`${clair} candidature(s) avec des données en clair`);

const tablesAttendues = ['comptes_admin','codes_secours','actualites','messages_contact','ctf_defis','ctf_resolutions','ressources'];
const presentes = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name));
const manquantes = tablesAttendues.filter(t => !presentes.has(t));
manquantes.length === 0 ? ok('Tables du back-office présentes (schéma v3)') : ko(`Tables manquantes : ${manquantes.join(', ')} (lancez le site une fois pour migrer)`);

if (presentes.has('messages_contact')) {
  const m = db.prepare("SELECT COUNT(*) AS n FROM messages_contact WHERE nom NOT LIKE 'v1.%' OR email NOT LIKE 'v1.%' OR message NOT LIKE 'v1.%'").get().n;
  m === 0 ? ok('Messages de contact chiffrés') : ko(`${m} message(s) de contact en clair`);
}
if (presentes.has('comptes_admin')) {
  const cols = db.prepare('PRAGMA table_info(comptes_admin)').all().map(c => c.name);
  if (cols.includes('totp_secret')) {
    const t = db.prepare("SELECT COUNT(*) AS n FROM comptes_admin WHERE totp_secret IS NOT NULL AND totp_secret <> '' AND totp_secret NOT LIKE 'v1.%'").get().n;
    t === 0 ? ok('Secrets de double authentification chiffrés') : ko(`${t} secret(s) 2FA en clair`);
    const sans2fa = db.prepare("SELECT identifiant FROM comptes_admin WHERE totp_actif = 0").all().map(c => c.identifiant);
    if (sans2fa.length) console.log(`  ℹ 2FA non activée pour : ${sans2fa.join(', ')}`);
  }
}

const hex = process.env.DATA_KEY ?? '';
if (!/^[0-9a-f]{64}$/i.test(hex)) ko('DATA_KEY absente ou invalide : chaîne du journal non vérifiable');
else {
  const cle = Buffer.from(hkdfSync('sha256', Buffer.from(hex, 'hex'), Buffer.alloc(0), 'cygnos:journal', 32));
  let prec = 'origine', attendu = 1, total = 0, faute = null;
  for (const l of db.prepare('SELECT * FROM journal_audit ORDER BY seq').all()) {
    const sig = createHmac('sha256', cle).update([prec, l.seq, l.cree_le, l.acteur, l.action, l.cible, l.ip_cle].join('|')).digest('hex');
    if (l.seq !== attendu || l.signature_prec !== prec || l.signature !== sig) { faute = l.seq; break; }
    prec = l.signature; attendu++; total++;
  }
  faute === null ? ok(`Journal de sécurité intact (${total} événement(s))`) : ko(`Journal modifié : anomalie à l’événement n° ${faute}`);
}
console.log(anomalies ? `\n${anomalies} anomalie(s) détectée(s).` : '\nTout est en ordre.');
process.exit(anomalies ? 1 : 0);

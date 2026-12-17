// Copie cohérente de la base SQLite, avec rotation :  node scripts/sauvegarder-base.mjs [dossier] [nombre-a-garder]
// Utilisé chaque nuit par le serveur (voir deploy/oracle). La copie reste chiffrée comme la base : sans DATA_KEY, les candidatures sont illisibles.
import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (existsSync('.env.local')) {
  for (const l of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = l.match(/^([A-Z_]+)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const base = resolve(process.env.DATABASE_PATH || './data/cygnos_bastion.db');
const dossier = resolve(process.argv[2] || '../cygnos-sauvegardes');
const garder = Number(process.argv[3] || 14);
if (!existsSync(base)) { console.error(`Aucune base trouvée (${base}).`); process.exit(1); }
mkdirSync(dossier, { recursive: true, mode: 0o700 });
const nom = `cygnos-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.db`;
const db = new Database(base, { readonly: true });
await db.backup(join(dossier, nom));
db.close();
const anciennes = readdirSync(dossier).filter(f => /^cygnos-.*\.db$/.test(f)).sort();
for (const f of anciennes.slice(0, Math.max(0, anciennes.length - garder))) rmSync(join(dossier, f));
console.log(`Sauvegarde : ${join(dossier, nom)} (${Math.min(anciennes.length, garder)} gardées)`);

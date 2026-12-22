// Synchronise les contenus publics du nouveau site avec le site réel en ligne : npm run sync:site-reel
// Lit /api/vitrine du site réel (actualités, événements, équipe, ressources) et met à jour contenu-pages/vitrine.json,
// le fichier lu par la version statique (GitHub Pages). Options : --source <url> (ou SITE_REEL_URL), --verifier (contrôle sans écrire).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (nom, defaut) => { const i = process.argv.indexOf(nom); return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : defaut; };
const source = arg('--source', process.env.SITE_REEL_URL ?? 'https://cygnos-production.up.railway.app').replace(/\/+$/, '');
const verifierSeulement = process.argv.includes('--verifier');
const cible = path.join(racine, 'contenu-pages', 'vitrine.json');
const cles = ['actualites', 'evenements', 'equipe', 'ressources'];

const rep = await fetch(`${source}/api/vitrine`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
if (!rep.ok) { console.error(`Synchronisation impossible : le site réel répond HTTP ${rep.status}.`); process.exit(1); }
const donnees = await rep.json().catch(() => null);
if (!donnees || typeof donnees !== 'object' || cles.some(k => !Array.isArray(donnees[k]))) {
  console.error('Synchronisation impossible : le flux du site réel est illisible ou incomplet.'); process.exit(1);
}

const actuel = (() => { try { return JSON.parse(fs.readFileSync(cible, 'utf8')); } catch { return null; } })();
const identique = JSON.stringify(donnees) === JSON.stringify(actuel);
const resume = cles.map(k => `${k} : ${donnees[k].length}`).join(', ');
if (identique) {
  console.log(`Nouveau site déjà synchronisé avec le site réel (${source}) — ${resume}.`);
  process.exit(0);
}
if (verifierSeulement) {
  console.error(`Nouveau site en retard sur le site réel (${source}) — ${resume}. Lancez « npm run sync:site-reel ».`);
  process.exit(1);
}
const contenu = JSON.stringify(donnees);
fs.mkdirSync(path.dirname(cible), { recursive: true });
fs.writeFileSync(cible, actuel === null ? contenu : contenu + '\n');
console.log(`Nouveau site synchronisé avec le site réel (${source}) — ${resume}.`);

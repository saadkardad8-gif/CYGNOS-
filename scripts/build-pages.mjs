// Construit la version statique du site pour GitHub Pages (sans serveur) : npm run build:pages
// Elle retire l'administration, l'API et la page newsletter, remplace les formulaires qui enregistrent par des liens WhatsApp,
// et lit les contenus dans contenu-pages/vitrine.json. Résultat : dossier out-pages/ (ou --out).
// Options : --base /CYGNOS-   (sous-dossier de l'adresse GitHub Pages ; "" pour un site à la racine)
//           --site https://saadkardad8-gif.github.io/CYGNOS-   (adresse publique complète, sans / final)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (nom, defaut) => { const i = process.argv.indexOf(nom); return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : defaut; };
const base = arg('--base', process.env.PAGES_BASE ?? '/CYGNOS-').replace(/\/+$/, '');
const site = arg('--site', process.env.PAGES_SITE ?? 'https://saadkardad8-gif.github.io/CYGNOS-').replace(/\/+$/, '');
const sortie = path.resolve(racine, arg('--out', 'out-pages'));
const travail = path.join(racine, '.pages-build');

fs.rmSync(travail, { recursive: true, force: true });
fs.mkdirSync(travail, { recursive: true });
for (const d of ['src', 'public', 'contenu-pages']) if (fs.existsSync(path.join(racine, d))) fs.cpSync(path.join(racine, d), path.join(travail, d), { recursive: true });
for (const f of ['package.json', 'tsconfig.json']) fs.copyFileSync(path.join(racine, f), path.join(travail, f));

// 1. Pages et routes qui ont besoin d'un serveur.
for (const d of ['src/app/api', 'src/app/admin', 'src/app/newsletter', 'src/app/statut', 'src/app/manifest.ts']) fs.rmSync(path.join(travail, d), { recursive: true, force: true });
fs.rmSync(path.join(travail, 'public/sw.js'), { force: true });

// 2. Remplacements ciblés (chacun doit trouver sa cible, sinon la construction s'arrête : le code a changé).
const remplacer = (fichier, de, par) => {
  const p = path.join(travail, fichier);
  const s = fs.readFileSync(p, 'utf8');
  if (!s.includes(de)) throw new Error(`build-pages : texte introuvable dans ${fichier} : ${de.slice(0, 60)}`);
  fs.writeFileSync(p, s.replace(de, par));
};
remplacer('src/app/page.tsx', "export const dynamic = 'force-dynamic';", '');
remplacer('src/app/page.tsx', "from '@/lib/db';", "from '@/lib/pages-contenu';");
remplacer('src/app/layout.tsx', "location.pathname==='/'", `(location.pathname==='/'||location.pathname==='${base}/')`);
// Les images et icônes écrites en dur (« /images/… ») ne reçoivent pas le sous-dossier automatiquement : on le leur ajoute.
const prefixer = (dossier) => {
  for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) { prefixer(p); continue; }
    if (!/\.(tsx?|scss)$/.test(e.name)) continue;
    const s = fs.readFileSync(p, 'utf8');
    const n = s.replace(/(["'`(])\/(images|icons|fonts)\//g, `$1${base}/$2/`);
    if (n !== s) fs.writeFileSync(p, n);
  }
};
if (base) prefixer(path.join(travail, 'src'));
for (const f of ['src/app/robots.ts', 'src/app/sitemap.ts']) fs.appendFileSync(path.join(travail, f), "\nexport const dynamic = 'force-static';\n");
remplacer('src/app/robots.ts', "disallow: ['/admin', '/api/', '/newsletter']", 'disallow: []');

// 3. Configuration Next : export statique.
fs.writeFileSync(path.join(travail, 'next.config.mjs'), `/** @type {import('next').NextConfig} */
export default {
  output: 'export',
  trailingSlash: true,
  basePath: ${JSON.stringify(base)},
  reactStrictMode: true,
  images: { unoptimized: true },
  serverExternalPackages: ['better-sqlite3'],
  sassOptions: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls', 'if-function'] }
};
`);
fs.symlinkSync(path.join(racine, 'node_modules'), path.join(travail, 'node_modules'), 'dir');

// 4. Construction. La base SQLite n'est lue qu'à la construction (contenus de départ) et jetée ensuite.
const env = { ...process.env, NEXT_PUBLIC_PAGES: '1', SITE_URL: site, DATABASE_PATH: path.join(os.tmpdir(), `cygnos-pages-${process.pid}.db`), NEXT_TELEMETRY_DISABLED: '1' };
const r = spawnSync('npx', ['next', 'build'], { cwd: travail, env, stdio: 'inherit' });
fs.rmSync(env.DATABASE_PATH, { force: true });
for (const s of ['-wal', '-shm']) fs.rmSync(env.DATABASE_PATH + s, { force: true });
if (r.status !== 0) { console.error('build-pages : la construction a échoué.'); process.exit(r.status ?? 1); }

fs.rmSync(sortie, { recursive: true, force: true });
fs.cpSync(path.join(travail, 'out'), sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, '.nojekyll'), '');
fs.rmSync(travail, { recursive: true, force: true });
console.log(`\nSite statique prêt dans ${path.relative(process.cwd(), sortie) || '.'} (adresse : ${site}/)`);

// Contenus de la page d'accueil pour la version GitHub Pages (pas de base de données sur place).
// Ils viennent d'une copie de /api/vitrine enregistrée dans contenu-pages/vitrine.json ; sans ce fichier, on retombe sur les contenus de départ du code.
// Ce module n'est utilisé que par la construction statique (scripts/build-pages.mjs).
import fs from 'node:fs';
import path from 'node:path';
import * as base from './db';

type Vitrine = {
  actualites?: ReturnType<typeof base.listerActualites>;
  evenements?: ReturnType<typeof base.listerEvenements>;
  equipe?: ReturnType<typeof base.listerEquipe>;
  ressources?: ReturnType<typeof base.listerRessources>;
};

function lire(): Vitrine {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'contenu-pages', 'vitrine.json'), 'utf8')) as Vitrine; } catch { return {}; }
}

export const listerActualites = (publiees?: boolean, limite?: number) => { const v = lire().actualites; return v ? v.slice(0, limite ?? v.length) : base.listerActualites(publiees, limite); };
export const listerEvenements = () => lire().evenements ?? base.listerEvenements();
export const listerEquipe = () => lire().equipe ?? base.listerEquipe();
export const listerRessources = () => lire().ressources ?? base.listerRessources();
export const listerQuestionsFaq = base.listerQuestionsFaq;
export const lireAnnonce = base.lireAnnonce;

// Définition des routes d'administration de contenu (actualités, ressources, défis CTF). Les fichiers route.ts les réexportent.
import { creerActualite, creerConstat, creerDefi, creerRessource, listerActualites, listerConstats, listerDefis, listerRessources, modifierActualite, modifierConstat, modifierDefi, modifierRessource, supprimerActualite, supprimerConstat, supprimerDefi, supprimerRessource } from './db';
import { routesCrud } from './crud';
import { actualiteSchema, constatSchema, defiSchema, ressourceSchema } from './validation';
import type { Difficulte } from './data';

export const actualites = routesCrud({
  permission: 'actualites', nom: 'actualite', cle: 'actualites', schema: actualiteSchema,
  lister: () => listerActualites(), creer: (d, auteur) => creerActualite(d, auteur), modifier: modifierActualite, supprimer: supprimerActualite
});
export const ressources = routesCrud({
  permission: 'ressources', nom: 'ressource', cle: 'ressources', schema: ressourceSchema,
  lister: listerRessources, creer: d => creerRessource(d), modifier: modifierRessource, supprimer: supprimerRessource
});
export const defis = routesCrud({
  permission: 'ctf', nom: 'defi', cle: 'defis', schema: defiSchema,
  lister: () => listerDefis(), creer: d => creerDefi({ ...d, difficulte: d.difficulte as Difficulte }),
  modifier: (id, d) => modifierDefi(id, { ...d, difficulte: d.difficulte as Difficulte }), supprimer: supprimerDefi
});
export const constats = routesCrud({
  permission: 'securite', nom: 'constat', cle: 'constats', schema: constatSchema,
  lister: listerConstats, creer: d => creerConstat(d), modifier: modifierConstat, supprimer: supprimerConstat
});

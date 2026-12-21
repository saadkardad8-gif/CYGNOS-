import { db } from './db';
import { DOMAINE_IDS, TYPES_EVT, TYPES_RESSOURCE } from './data';

/**
 * Synchronisation avec le site PHP/IIS du club (SQL Server) : le site PHP publie un flux JSON en lecture seule
 * (/api-public.php : événements, actualités publiées, ressources). Ici on le lit et on recopie ces trois listes dans la base locale.
 * Ce qui vient du site PHP porte l'identifiant « php-… » : il est mis à jour ou retiré à chaque synchronisation, le site PHP fait foi.
 * Les candidatures, e-mails et comptes ne circulent jamais dans ce sens ni dans l'autre.
 * L'adresse se change avec la variable d'environnement PHP_SYNC_URL (valeur « off » = synchronisation désactivée).
 */
const ADRESSE_PAR_DEFAUT = 'https://soccer-characteristics-colours-dans.trycloudflare.com';
const INTERVALLE_MS = 5 * 60_000;   // au plus une synchronisation toutes les 5 minutes
const DELAI_MS = 3_000;             // si le site PHP ne répond pas en 3 s, on garde les données locales
const TAILLE_MAX = 500_000;

export type ResultatSync = { ok: boolean; evenements?: number; actualites?: number; ressources?: number; raison?: string };

const texte = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '');
// Clé de comparaison : sans accents, apostrophes droites ou courbes équivalentes, espaces et majuscules ignorés.
const cle = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const entier = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1_000_000 ? v : null);
const liste = (v: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(v) ? (v.slice(0, max).filter(x => x && typeof x === 'object') as Record<string, unknown>[]) : [];

function adresseSource(): string | null {
  const brute = (process.env.PHP_SYNC_URL ?? ADRESSE_PAR_DEFAUT).trim();
  if (!brute || brute.toLowerCase() === 'off') return null;
  try {
    const u = new URL(brute);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))) return null;
    return u.origin + '/api-public.php';
  } catch { return null; }
}

function appliquer(flux: Record<string, unknown>): { evenements: number; actualites: number; ressources: number } {
  const d = db();
  const evenementsTous = liste(flux.evenements, 200).flatMap(e => {
    const id = entier(e.id), titre = texte(e.titre, 160);
    if (id === null || !titre) return [];
    const date = typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : '';
    const type = (TYPES_EVT as readonly string[]).includes(texte(e.type, 30)) ? texte(e.type, 30) : 'Autre';
    return [{ id: `php-${id}`, titre, type, date, lieu: texte(e.lieu, 80), description: texte(e.description, 500), places: Math.min(entier(e.places) ?? 0, 10_000) }];
  });
  const actualitesToutes = liste(flux.actualites, 200).flatMap(a => {
    const id = entier(a.id), titre = texte(a.titre, 160), contenu = texte(a.contenu, 4000);
    const t = typeof a.date === 'string' ? Date.parse(a.date) : NaN;
    if (id === null || !titre || !contenu || Number.isNaN(t)) return [];
    return [{ id: `php-${id}`, titre, contenu, creeLe: new Date(t).toISOString(), auteur: texte(a.auteur, 80) || 'Bureau du club' }];
  });
  const ressourcesToutes = liste(flux.ressources, 300).flatMap(r => {
    const id = entier(r.id), titre = texte(r.titre, 120), url = texte(r.url, 300), categorie = texte(r.categorie, 20);
    if (id === null || !titre || !/^https?:\/\/[^\s]+$/i.test(url) || !(DOMAINE_IDS as readonly string[]).includes(categorie)) return [];
    const type = (TYPES_RESSOURCE as readonly string[]).includes(texte(r.type, 30)) ? texte(r.type, 30) : 'Article';
    const niveau = ['debutant', 'intermediaire', 'avance'].includes(texte(r.niveau, 20)) ? texte(r.niveau, 20) : 'debutant';
    return [{ id: `php-${id}`, titre, url, categorie, type, niveau, description: texte(r.description, 300) }];
  });

  // Un élément déjà présent côté Next.js (créé ici, ou données de départ identiques) n'est pas recopié : pas de doublon à l'écran.
  const cles = (sql: string, f: (l: Record<string, string>) => string) =>
    new Set((d.prepare(sql).all() as Record<string, string>[]).map(f));
  const locEvt = cles(`SELECT titre, date FROM evenements WHERE id NOT LIKE 'php-%'`, l => `${cle(l.titre)}|${l.date}`);
  const locAct = cles(`SELECT titre FROM actualites WHERE id NOT LIKE 'php-%'`, l => cle(l.titre));
  const locRes = cles(`SELECT url FROM ressources WHERE id NOT LIKE 'php-%'`, l => l.url.replace(/\/+$/, '').toLowerCase());
  // Même titre et même date, ou même titre quand le site PHP n'a pas de date (« date à confirmer ») : c'est la même séance, on ne la recopie pas.
  const locTitres = new Set([...locEvt].map(k => k.split('|')[0]));
  const evenements = evenementsTous.filter(e => e.date ? !locEvt.has(`${cle(e.titre)}|${e.date}`) : !locTitres.has(cle(e.titre)));
  const actualites = actualitesToutes.filter(a => !locAct.has(cle(a.titre)));
  const ressources = ressourcesToutes.filter(r => !locRes.has(r.url.replace(/\/+$/, '').toLowerCase()));

  d.transaction(() => {
    const upEvt = d.prepare(`INSERT INTO evenements (id, titre, type, date, lieu, description, places) VALUES (@id,@titre,@type,@date,@lieu,@description,@places)
      ON CONFLICT(id) DO UPDATE SET titre=excluded.titre, type=excluded.type, date=excluded.date, lieu=excluded.lieu, description=excluded.description, places=excluded.places`);
    for (const e of evenements) upEvt.run(e);
    const upAct = d.prepare(`INSERT INTO actualites (id, titre, contenu, publie, cree_le, auteur) VALUES (@id,@titre,@contenu,1,@creeLe,@auteur)
      ON CONFLICT(id) DO UPDATE SET titre=excluded.titre, contenu=excluded.contenu, publie=1, cree_le=excluded.cree_le, auteur=excluded.auteur`);
    for (const a of actualites) upAct.run(a);
    const upRes = d.prepare(`INSERT INTO ressources (id, titre, url, categorie, type, niveau, description, cree_le) VALUES (@id,@titre,@url,@categorie,@type,@niveau,@description,@creeLe)
      ON CONFLICT(id) DO UPDATE SET titre=excluded.titre, url=excluded.url, categorie=excluded.categorie, type=excluded.type, niveau=excluded.niveau, description=excluded.description`);
    const maintenant = new Date().toISOString();
    for (const r of ressources) upRes.run({ ...r, creeLe: maintenant });

    // Ce qui a disparu du site PHP disparaît ici aussi (seulement les lignes « php-… »).
    const retirer = (table: string, ids: string[]) => {
      const gardes = new Set(ids);
      for (const { id } of d.prepare(`SELECT id FROM ${table} WHERE id LIKE 'php-%'`).all() as { id: string }[]) {
        if (!gardes.has(id)) d.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
      }
    };
    retirer('evenements', evenements.map(e => e.id));
    retirer('actualites', actualites.map(a => a.id));
    retirer('ressources', ressources.map(r => r.id));
  })();
  return { evenements: evenements.length, actualites: actualites.length, ressources: ressources.length };
}

let derniereTentative = 0;
let enCours: Promise<ResultatSync> | null = null;

/** Lit le flux du site PHP et met la base à jour. Ne lève jamais d'erreur : en cas de panne, le site garde ses données actuelles. */
export function synchroniserDepuisPhp(forcer = false): Promise<ResultatSync> {
  const adresse = adresseSource();
  if (!adresse) return Promise.resolve({ ok: false, raison: 'désactivée' });
  if (enCours) return enCours;
  if (!forcer && Date.now() - derniereTentative < INTERVALLE_MS) return Promise.resolve({ ok: false, raison: 'déjà à jour' });
  derniereTentative = Date.now();
  enCours = (async (): Promise<ResultatSync> => {
    try {
      const rep = await fetch(adresse, { signal: AbortSignal.timeout(DELAI_MS), cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!rep.ok) return { ok: false, raison: `HTTP ${rep.status}` };
      const brut = await rep.text();
      if (brut.length > TAILLE_MAX) return { ok: false, raison: 'réponse trop grande' };
      const flux = JSON.parse(brut) as Record<string, unknown>;
      if (flux.source !== 'cygnos-php' || flux.version !== 1) return { ok: false, raison: 'format inattendu' };
      return { ok: true, ...appliquer(flux) };
    } catch (e) {
      return { ok: false, raison: e instanceof Error ? e.name : 'erreur' };
    } finally {
      enCours = null;
    }
  })();
  return enCours;
}

/** Adresse publique du site PHP (pour le lien « connexion de secours »), ou null si la synchronisation est désactivée. */
export function adresseSitePhp(): string | null { const a = adresseSource(); return a ? a.replace(/\/api-public\.php$/, '') : null; }

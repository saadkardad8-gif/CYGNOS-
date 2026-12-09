// Limitation de débit. Les compteurs sont conservés dans la base : ils survivent à un redémarrage et au redéploiement.
// Si la base n'est pas disponible (clé de chiffrement absente), on retombe sur un compteur en mémoire plutôt que de planter.
import { compterLimite, effacerLimite } from './db';

const compteurs = new Map<string, { n: number; debut: number }>();
function enMemoire(cle: string, max: number, fenetreMs: number): { ok: boolean; secondes: number } {
  const now = Date.now();
  const c = compteurs.get(cle);
  if (!c || now - c.debut > fenetreMs) { compteurs.set(cle, { n: 1, debut: now }); return { ok: true, secondes: 0 }; }
  c.n++;
  if (compteurs.size > 5000) for (const [k, v] of compteurs) if (now - v.debut > fenetreMs) compteurs.delete(k);
  return { ok: c.n <= max, secondes: Math.ceil((c.debut + fenetreMs - now) / 1000) };
}

export function limiter(cle: string, max: number, fenetreMs: number): { ok: boolean; secondes: number } {
  try { return compterLimite(cle, max, fenetreMs); } catch { return enMemoire(cle, max, fenetreMs); }
}
export function reinitialiser(cle: string) {
  compteurs.delete(cle);
  try { effacerLimite(cle); } catch { /* base indisponible : rien d'autre à effacer */ }
}
/** Adresse du visiteur. Sur Railway, le serveur d’entrée remplace X-Real-IP par la vraie adresse : on la préfère à X-Forwarded-For, qu’un visiteur pourrait tenter de falsifier. */
export const ipDeEntetes = (h: { get(nom: string): string | null }) => {
  const brute = h.get('x-real-ip')?.trim() || h.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  return brute.slice(0, 64);
};
export const ipDe = (req: Request) => ipDeEntetes(req.headers);

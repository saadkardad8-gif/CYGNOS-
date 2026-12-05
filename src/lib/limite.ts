// Limitation de débit en mémoire (suffisante pour un petit site à un seul processus).
const compteurs = new Map<string, { n: number; debut: number }>();

export function limiter(cle: string, max: number, fenetreMs: number): { ok: boolean; secondes: number } {
  const now = Date.now();
  const c = compteurs.get(cle);
  if (!c || now - c.debut > fenetreMs) { compteurs.set(cle, { n: 1, debut: now }); return { ok: true, secondes: 0 }; }
  c.n++;
  if (compteurs.size > 5000) for (const [k, v] of compteurs) if (now - v.debut > fenetreMs) compteurs.delete(k);
  return { ok: c.n <= max, secondes: Math.ceil((c.debut + fenetreMs - now) / 1000) };
}
export const reinitialiser = (cle: string) => compteurs.delete(cle);
/** Adresse du visiteur. Sur Railway, le serveur d’entrée remplace X-Real-IP par la vraie adresse : on la préfère à X-Forwarded-For, qu’un visiteur pourrait tenter de falsifier. */
export const ipDe = (req: Request) => {
  const brute = req.headers.get('x-real-ip')?.trim() || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  return brute.slice(0, 64);
};

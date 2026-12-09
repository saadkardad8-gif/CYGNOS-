// Vérification publique d'un certificat. Le code est la seule preuve : on ne révèle rien sur les codes inconnus,
// et le nombre de vérifications par adresse est limité pour empêcher d'essayer des codes au hasard.
import { trouverCertificat } from './db';
import { limiter } from './limite';

export type ResultatCertificat =
  | { etat: 'valide'; nom: string; formation: string; details: string; dateDelivrance: string; code: string }
  | { etat: 'revoque'; code: string }
  | { etat: 'inconnu' }
  | { etat: 'limite'; secondes: number };

/** Remet un code saisi à la main sous la forme CYG-XXXX-XXXX-XXXX (espaces, tirets et minuscules acceptés). Renvoie '' si le format est faux. */
export function normaliserCode(brut: string): string {
  let c = brut.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length === 12) c = `CYG${c}`;
  return /^CYG[A-Z0-9]{12}$/.test(c) ? `CYG-${c.slice(3, 7)}-${c.slice(7, 11)}-${c.slice(11)}` : '';
}

export function verifierCertificat(brut: string, ip: string): ResultatCertificat {
  const l = limiter(`certificat:${ip}`, 30, 10 * 60 * 1000);
  if (!l.ok) return { etat: 'limite', secondes: l.secondes };
  const code = normaliserCode(brut);
  if (!code) return { etat: 'inconnu' };
  const c = trouverCertificat(code);
  if (!c) return { etat: 'inconnu' };
  if (c.revoque) return { etat: 'revoque', code: c.code };
  return { etat: 'valide', nom: c.nom, formation: c.formation, details: c.details, dateDelivrance: c.dateDelivrance, code: c.code };
}

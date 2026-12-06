// Liens signés de la newsletter (confirmation et désinscription). Aucun jeton n'est stocké : il se recalcule à partir de l'identifiant
// de l'abonné avec la clé du site, donc un lien ne peut pas être deviné et reste valable pour désinscrire, même dans un ancien e-mail.
import { timingSafeEqual } from 'node:crypto';
import { empreinteCle } from './chiffrement';
import { SITE_URL } from './data';

export type ActionNewsletter = 'confirmer' | 'desinscrire';
export const ACTIONS_NEWSLETTER: readonly ActionNewsletter[] = ['confirmer', 'desinscrire'];

const jeton = (action: ActionNewsletter, id: string) => empreinteCle(`newsletter-${action}`, id);

export function jetonValide(action: string, id: string, j: string): action is ActionNewsletter {
  if (!(ACTIONS_NEWSLETTER as readonly string[]).includes(action) || !/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f]{32}$/.test(j)) return false;
  try {
    const attendu = Buffer.from(jeton(action as ActionNewsletter, id)), recu = Buffer.from(j);
    return attendu.length === recu.length && timingSafeEqual(attendu, recu);
  } catch { return false; } // clé de chiffrement absente
}

export const lienNewsletter = (action: ActionNewsletter, id: string) =>
  `${SITE_URL}/newsletter?${new URLSearchParams({ a: action, i: id, j: jeton(action, id) }).toString()}`;

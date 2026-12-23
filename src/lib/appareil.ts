// Témoin d'appareil : un identifiant aléatoire propre à chaque navigateur, gardé un an dans un cookie httpOnly.
// Le serveur n'en conserve qu'une empreinte à clé. Il sert à repérer une connexion depuis un appareil jamais vu (voir « appareils_admin »). Ce fichier n'est importé que par le serveur.
import { randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { empreinteCle } from './chiffrement';

export const COOKIE_APPAREIL = 'cygnos_appareil';

/** Identifiant du navigateur (nouveau s'il n'en a pas encore) et son empreinte. */
export function appareilDe(req: NextRequest): { id: string; cle: string } {
  const recu = req.cookies.get(COOKIE_APPAREIL)?.value ?? '';
  const id = /^[0-9a-f]{32}$/.test(recu) ? recu : randomBytes(16).toString('hex');
  return { id, cle: empreinteCle('appareil', id) };
}

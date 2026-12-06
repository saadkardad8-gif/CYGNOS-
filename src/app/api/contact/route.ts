import { NextRequest } from 'next/server';
import { ajouterMessage } from '@/lib/db';
import { contactSchema, erreursParChamp } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { confirmerContact } from '@/lib/courriel';

export const runtime = 'nodejs';

/** Formulaire de contact public : limité par adresse IP, protégé par un champ piège, contenu chiffré avant stockage. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour recevoir des messages. Réessayez plus tard.', 503);
  const lim = limiter('contact:' + ipDe(req), 5, 60 * 60 * 1000);
  if (!lim.ok) return erreur('Trop de messages envoyés depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('contact:global', 200, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429); // plafond global contre l’inondation de la base

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = contactSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter
  ajouterMessage({ nom: r.data.nom, email: r.data.email, sujet: r.data.sujet, message: r.data.message });
  void confirmerContact(r.data.nom, r.data.email, r.data.sujet); // e-mail de confirmation (facultatif, sans attendre)
  return reponse({ ok: true }, 201);
}

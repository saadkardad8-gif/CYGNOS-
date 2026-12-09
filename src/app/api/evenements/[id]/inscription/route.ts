import { NextRequest } from 'next/server';
import { inscrireEvenement } from '@/lib/db';
import { erreursParChamp, inscriptionEvenementSchema } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse, type Contexte } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { confirmerInscriptionEvenement } from '@/lib/courriel';
import { aujourdhuiMaroc } from '@/lib/dates';
import { avecCors, origineVitrine, prevol } from '@/lib/vitrine';

export const runtime = 'nodejs';

/** Inscription publique à un événement : limitée par IP, champ piège, données chiffrées, places comptées dans une transaction.
 *  Une adresse déjà inscrite reçoit la même réponse qu'une nouvelle : on ne révèle pas qui participe.
 *  Événement complet : la personne est notée sur la liste d'attente (`attente: true`) et passe inscrite si une place se libère.
 *  30 inscriptions par heure et par connexion : le Wi-Fi du campus partage une seule adresse IP entre beaucoup d'étudiants. */
export const OPTIONS = (req: NextRequest) => prevol(req);
export const POST = async (req: NextRequest, contexte: Contexte) => avecCors(req, await inscrire(req, contexte));

async function inscrire(req: NextRequest, { params }: Contexte) {
  if (!origineOk(req) && !origineVitrine(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour les inscriptions. Réessayez plus tard.', 503);
  if (!limiter('inscription:' + ipDe(req), 30, 60 * 60 * 1000).ok) return erreur('Trop d’inscriptions depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('inscription:global', 300, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = inscriptionEvenementSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter

  const { id } = await params;
  const { etat, evenement } = inscrireEvenement(id, r.data.nom, r.data.email, aujourdhuiMaroc());
  if (etat === 'inconnu') return erreur('Cet événement n’existe plus.', 404);
  if (etat === 'ferme') return erreur('Les inscriptions à cet événement sont fermées.', 409);
  if (etat === 'complet') return erreur('Désolé, il n’y a plus de place pour cet événement.', 409, { complet: true });
  if (etat === 'ok' && evenement) void confirmerInscriptionEvenement(r.data.nom, r.data.email, evenement.titre, evenement.date, evenement.lieu);
  return reponse({ ok: true, nouveau: etat === 'ok' || etat === 'attente', attente: etat === 'attente' }, 201);
}

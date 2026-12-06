import { NextRequest } from 'next/server';
import { inscrireNewsletter, purgerAbonnesEnAttente } from '@/lib/db';
import { erreursParChamp, newsletterSchema } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { confirmerNewsletter, courrielConfigure, dejaInscritNewsletter } from '@/lib/courriel';
import { lienNewsletter } from '@/lib/newsletter';

export const runtime = 'nodejs';

/** Inscription publique à la newsletter : limitée par adresse IP, champ piège, adresse chiffrée, confirmation par e-mail si l'envoi est configuré.
 *  La réponse est la même que l'adresse soit nouvelle ou déjà inscrite : on ne révèle pas qui est abonné. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour les inscriptions. Réessayez plus tard.', 503);
  if (!limiter('newsletter:' + ipDe(req), 5, 60 * 60 * 1000).ok) return erreur('Trop d’inscriptions depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('newsletter:global', 200, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = newsletterSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true, confirmation: courrielConfigure() }, 201); // robot : on fait semblant d’accepter

  const verification = courrielConfigure();
  try { purgerAbonnesEnAttente(); } catch (e) { console.error('[purge de la newsletter]', e); }
  const { id, etat } = inscrireNewsletter(r.data.email, verification);
  if (verification) {
    if (etat === 'deja_actif') void dejaInscritNewsletter(r.data.email, lienNewsletter('desinscrire', id));
    else void confirmerNewsletter(r.data.email, lienNewsletter('confirmer', id), lienNewsletter('desinscrire', id));
  }
  return reponse({ ok: true, confirmation: verification }, 201);
}

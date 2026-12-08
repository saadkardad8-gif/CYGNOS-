import { NextRequest } from 'next/server';
import { ajouterCandidature, ajouterMessage, inscrireNewsletter, purgerAbonnesEnAttente } from '@/lib/db';
import { candidatureSchema, erreursParChamp } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { confirmerCandidature, confirmerNewsletter, courrielConfigure, dejaInscritNewsletter } from '@/lib/courriel';
import { lienNewsletter } from '@/lib/newsletter';
import { avecCors, origineVitrine, prevol } from '@/lib/vitrine';

export const runtime = 'nodejs';

export const OPTIONS = (req: NextRequest) => prevol(req);
export const POST = async (req: NextRequest) => avecCors(req, await recevoir(req));

async function recevoir(req: NextRequest) {
  if (!origineOk(req) && !origineVitrine(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour recevoir des candidatures. Réessayez plus tard.', 503);
  const lim = limiter('cand:' + ipDe(req), 5, 60 * 60 * 1000);
  if (!lim.ok) return erreur('Trop de candidatures envoyées depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('cand:global', 200, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429); // plafond global contre l’inondation de la base

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = candidatureSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter

  const { consent: _c, site: _s, question, newsletter, ...c } = r.data;
  void _c; void _s;
  const issue = ajouterCandidature(c);
  if (issue === 'doublon') return reponse({ erreur: 'Cette adresse e-mail a déjà été utilisée pour une candidature.', erreurs: { email: 'Une candidature avec cette adresse e-mail existe déjà.' } }, 409);
  if (question) ajouterMessage({ nom: c.nom, email: c.email, sujet: 'Question jointe à une candidature', message: question });
  if (newsletter) { // case facultative : même traitement que l'inscription directe à la newsletter ; un échec ici ne doit pas faire échouer la candidature
    try {
      const verification = courrielConfigure();
      purgerAbonnesEnAttente();
      const { id, etat } = inscrireNewsletter(c.email, verification);
      if (verification) {
        if (etat === 'deja_actif') void dejaInscritNewsletter(c.email, lienNewsletter('desinscrire', id));
        else void confirmerNewsletter(c.email, lienNewsletter('confirmer', id), lienNewsletter('desinscrire', id));
      }
    } catch (e) { console.error('[newsletter depuis la candidature]', e); }
  }
  void confirmerCandidature(c.nom, c.email); // e-mail de confirmation (facultatif, sans attendre)
  return reponse({ ok: true }, 201);
}

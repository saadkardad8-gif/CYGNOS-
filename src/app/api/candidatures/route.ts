import { NextRequest } from 'next/server';
import { ajouterCandidature, ajouterMessage, inscrireNewsletter } from '@/lib/db';
import { candidatureSchema, erreursParChamp } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { avecCors, prevol } from '@/lib/vitrine';

export const runtime = 'nodejs';

export const OPTIONS = (req: NextRequest) => prevol(req);
export const POST = async (req: NextRequest) => avecCors(req, await recevoir(req));

/** Formulaire de candidature public : limité par adresse IP, protégé par un champ piège, contenu chiffré avant stockage. */
async function recevoir(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour recevoir des candidatures. Réessayez plus tard.', 503);
  const lim = limiter('candidature:' + ipDe(req), 5, 60 * 60 * 1000);
  if (!lim.ok) return erreur('Trop de candidatures envoyées depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('candidature:global', 200, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de candidatures en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = candidatureSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter

  const c = r.data;
  const resultat = ajouterCandidature({
    nom: c.nom, email: c.email, telephone: c.telephone, campus: c.campus, filiere: c.filiere, annee: c.annee,
    niveau: c.niveau, motivation: c.motivation, domaines: c.domaines, reponses: c.reponses
  });
  if (resultat === 'doublon') return erreur('Une candidature avec cette adresse e-mail a déjà été enregistrée.', 409);
  if (c.question) ajouterMessage({ nom: c.nom, email: c.email, sujet: 'Question pour le bureau (candidature)', message: c.question });
  if (c.newsletter) {
    try { inscrireNewsletter(c.email, false); } catch (e) { console.error('[newsletter]', e); }
  }
  return reponse({ ok: true }, 201);
}

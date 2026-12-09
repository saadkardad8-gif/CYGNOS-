import { NextRequest } from 'next/server';
import { candidatureSchema, erreursParChamp } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { enregistrerCandidature, limiteAtteinte, tailleFichier } from '@/lib/candidatures-fichier';
import { ipDe } from '@/lib/limite';
import { confirmerCandidature } from '@/lib/courriel';
import { avecCors, origineVitrine, prevol } from '@/lib/vitrine';

export const runtime = 'nodejs';

export const OPTIONS = (req: NextRequest) => prevol(req);
export const POST = async (req: NextRequest) => avecCors(req, await recevoir(req));

// Le formulaire n'est relié à aucune base de données : la candidature est écrite dans un fichier texte (voir candidatures-fichier.ts).
async function recevoir(req: NextRequest) {
  if (!origineOk(req) && !origineVitrine(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (limiteAtteinte('cand:' + ipDe(req), 5)) return erreur('Trop de candidatures envoyées depuis cette connexion. Réessayez plus tard.', 429);
  if (limiteAtteinte('cand:global', 200)) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = candidatureSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter

  const { consent: _c, site: _s, ...c } = r.data;
  void _c; void _s;
  try {
    if (enregistrerCandidature(c) === 'plein') return erreur('Les candidatures sont momentanément fermées. Écrivez-nous via le formulaire de contact.', 503);
  } catch (e) {
    console.error('[candidature]', e);
    return erreur('Votre candidature n’a pas pu être enregistrée. Réessayez dans un moment.', 500);
  }
  console.log(`[cygnos] candidature écrite dans le fichier texte (le fichier fait maintenant ${tailleFichier()} octets)`); // aucune donnée personnelle dans le journal
  void confirmerCandidature(c.nom, c.email); // e-mail de confirmation (facultatif, sans attendre)
  return reponse({ ok: true }, 201);
}

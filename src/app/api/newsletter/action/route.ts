import { NextRequest } from 'next/server';
import { confirmerAbonne, supprimerAbonne } from '@/lib/db';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { ipDe, limiter } from '@/lib/limite';
import { jetonValide } from '@/lib/newsletter';

export const runtime = 'nodejs';

/** Confirmation ou désinscription, déclenchée par un bouton de la page /newsletter (jamais par un simple clic sur le lien : les antivirus de messagerie ouvrent les liens). */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!limiter('newsletter-action:' + ipDe(req), 20, 60 * 60 * 1000).ok) return erreur('Trop de tentatives. Réessayez plus tard.', 429);
  const c = await lireJson(req) as { action?: unknown; id?: unknown; j?: unknown } | null;
  const action = String(c?.action ?? ''), id = String(c?.id ?? ''), j = String(c?.j ?? '');
  if (!jetonValide(action, id, j)) return erreur('Ce lien n’est pas valide.', 400);
  if (action === 'confirmer') {
    const etat = confirmerAbonne(id);
    if (etat === 'inconnu') return erreur('Ce lien a expiré. Inscrivez-vous de nouveau depuis le site.', 410);
    return reponse({ ok: true, deja: etat === 'deja' });
  }
  supprimerAbonne(id); // aussi valable si l’adresse a déjà été supprimée : le résultat est le même
  return reponse({ ok: true });
}

import type { NextRequest } from 'next/server';
import { reponse } from '@/lib/api';
import { verifierCertificat } from '@/lib/certificats';
import { ipDe } from '@/lib/limite';

/** Vérification publique d'un certificat (utilisée par le terminal de l'accueil). Réponse identique pour un code inconnu ou mal écrit. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = verifierCertificat(decodeURIComponent(code).slice(0, 40), ipDe(req));
  if (r.etat === 'limite') return reponse({ erreur: `Trop de vérifications. Réessayez dans ${Math.ceil(r.secondes / 60)} min.` }, 429);
  if (r.etat === 'inconnu') return reponse({ valide: false }, 404);
  if (r.etat === 'revoque') return reponse({ valide: false, revoque: true }, 200);
  return reponse({ valide: true, nom: r.nom, formation: r.formation, details: r.details, date: r.dateDelivrance, code: r.code });
}

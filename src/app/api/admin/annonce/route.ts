import { NextRequest } from 'next/server';
import { ecrireAnnonce, lireAnnonce } from '@/lib/db';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';
import { annonceSchema, erreursParChamp } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'actualites'); if (refus) return refus;
  return reponse({ annonce: lireAnnonce() });
}
export async function PUT(req: NextRequest) {
  const refus = exigerAdmin(req, 'actualites'); if (refus) return refus;
  const r = annonceSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le bandeau contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  ecrireAnnonce(r.data);
  journaliser(req, r.data.actif ? 'annonce_publiee' : 'annonce_retiree');
  return reponse({ ok: true });
}

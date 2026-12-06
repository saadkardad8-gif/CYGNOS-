import { NextRequest } from 'next/server';
import { ecrireRebours, lireRebours } from '@/lib/db';
import { erreursParChamp, reboursSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  return reponse({ rebours: lireRebours() });
}
export async function PUT(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = reboursSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  ecrireRebours(r.data);
  journaliser(req, r.data.date ? 'rebours_modifie' : 'rebours_vide');
  return reponse({ ok: true });
}

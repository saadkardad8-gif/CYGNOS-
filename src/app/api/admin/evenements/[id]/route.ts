import { NextRequest } from 'next/server';
import { modifierEvenement, supprimerEvenement } from '@/lib/db';
import { erreursParChamp, evenementSchema } from '@/lib/validation';
import { exigerAdmin, lireJson, erreur, reponse, type Contexte } from '@/lib/api';
import { confirmerInscriptionEvenement } from '@/lib/courriel';

export async function PUT(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = evenementSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const { id } = await params;
  const { ok, promus } = modifierEvenement(id, r.data);
  if (!ok) return erreur('Événement introuvable.', 404);
  for (const p of promus) void confirmerInscriptionEvenement(p.nom, p.email, p.titre, p.date, p.lieu);   // places ajoutées : la liste d'attente avance
  return reponse({ ok: true, promus: promus.length });
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id } = await params;
  return supprimerEvenement(id) ? reponse({ ok: true }) : erreur('Événement introuvable.', 404);
}

import { NextRequest } from 'next/server';
import { modifierOptionSondage, supprimerOptionSondage } from '@/lib/db';
import { erreursParChamp, optionSondageSchema } from '@/lib/validation';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, type Contexte } from '@/lib/api';

export async function PUT(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = optionSondageSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const { id } = await params;
  if (!modifierOptionSondage(id, r.data.libelle, r.data.actif)) return erreur('Thème introuvable.', 404);
  journaliser(req, 'sondage_modifie', id);
  return reponse({ ok: true });
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerOptionSondage(id)) return erreur('Thème introuvable.', 404);
  journaliser(req, 'sondage_modifie', id);
  return reponse({ ok: true });
}

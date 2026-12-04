import { NextRequest } from 'next/server';
import { z } from 'zod';
import { marquerMessage, supprimerMessage } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, type Contexte } from '@/lib/api';

const schema = z.object({ lu: z.boolean() });

export async function PATCH(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Demande invalide.', 400);
  const { id } = await params;
  return marquerMessage(id, r.data.lu) ? reponse({ ok: true }) : erreur('Message introuvable.', 404);
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerMessage(id)) return erreur('Message introuvable.', 404);
  journaliser(req, 'message_supprime', id);
  return reponse({ ok: true });
}

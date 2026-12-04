import { NextRequest } from 'next/server';
import { listerMessages } from '@/lib/db';
import { exigerAdmin, reponse } from '@/lib/api';

/** Messages reçus par le formulaire de contact (déchiffrés pour les seuls rôles autorisés). */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  return reponse({ messages: listerMessages() });
}

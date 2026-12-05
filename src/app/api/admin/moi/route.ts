import { NextRequest } from 'next/server';
import { construireMoi } from '@/lib/moi';
import { exigerAdmin, reponse, sessionDe } from '@/lib/api';

/** Qui est connecté, avec quels droits : sert à adapter le menu de l'administration. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, undefined, { sans2fa: true }); if (refus) return refus;
  return reponse({ moi: construireMoi(sessionDe(req)!) });
}

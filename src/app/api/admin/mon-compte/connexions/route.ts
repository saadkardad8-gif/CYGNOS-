import { NextRequest } from 'next/server';
import { resumeConnexions } from '@/lib/db';
import { exigerAdmin, reponse, sessionDe } from '@/lib/api';

/** Dernières connexions réussies du compte et tentatives échouées récentes : de quoi repérer une connexion qui n'est pas la vôtre. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, undefined, { sans2fa: true }); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.compteId) return reponse({ dernieres: [], echecs7j: 0 });
  return reponse(resumeConnexions(session.compteId));
}

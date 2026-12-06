import { NextRequest } from 'next/server';
import { listerAbonnes, purgerAbonnesEnAttente } from '@/lib/db';
import { exigerAdmin, reponse } from '@/lib/api';
import { courrielConfigure } from '@/lib/courriel';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'newsletter'); if (refus) return refus;
  try { purgerAbonnesEnAttente(); } catch (e) { console.error('[purge de la newsletter]', e); }
  return reponse({ abonnes: listerAbonnes(), confirmationParEmail: courrielConfigure() });
}

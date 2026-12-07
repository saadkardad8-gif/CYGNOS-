import { NextRequest } from 'next/server';
import { listerInscrits, purgerInscriptionsAnciennes } from '@/lib/db';
import { exigerAdmin, reponse, type Contexte } from '@/lib/api';
import { aujourdhuiMaroc } from '@/lib/dates';

export async function GET(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  try { purgerInscriptionsAnciennes(aujourdhuiMaroc()); } catch (e) { console.error('[purge des inscriptions]', e); }
  const { id } = await params;
  return reponse({ inscrits: listerInscrits(id) });
}

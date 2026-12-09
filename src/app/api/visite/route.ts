import { NextRequest, NextResponse } from 'next/server';
import { compterVisite } from '@/lib/db';
import { origineOk } from '@/lib/api';
import { ipDe, limiter } from '@/lib/limite';

export const runtime = 'nodejs';

const ROBOTS = /bot|crawl|spider|slurp|curl|wget|python|monitor|headless|preview|lighthouse|uptime|check/i;

/** Compte une visite (une par navigateur et par jour, voir CompteurVisite). Aucune donnée personnelle : une ligne par jour. Ne doit jamais gêner le visiteur. */
export async function POST(req: NextRequest) {
  const vide = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (!origineOk(req)) return vide();
  const ua = req.headers.get('user-agent') ?? '';
  if (!ua || ROBOTS.test(ua)) return vide();
  if (!limiter('visite:' + ipDe(req), 30, 60 * 60 * 1000).ok) return vide(); // une même connexion ne peut pas gonfler le compteur
  try { compterVisite(); } catch (e) { console.error('[compteur de visites]', e); }
  return vide();
}

import { NextRequest, NextResponse } from 'next/server';
import { listerAbonnes } from '@/lib/db';
import { exigerAdmin, journaliser } from '@/lib/api';

// Une cellule qui commencerait par = + - @ serait interprétée comme une formule par Excel : on la neutralise.
const cellule = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

/** Adresses des abonnés actifs, au format CSV. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'newsletter'); if (refus) return refus;
  journaliser(req, 'newsletter_export');
  const lignes = listerAbonnes().filter(a => a.statut === 'actif')
    .map(a => [a.email, new Date(a.creeLe).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }), a.verifie ? 'Oui' : 'Non'].map(cellule).join(';'));
  const csv = '﻿' + [['Adresse e-mail', 'Inscrit le', 'Confirmée par e-mail'].map(cellule).join(';'), ...lignes].join('\r\n');
  return new NextResponse(csv, { headers: {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="newsletter-cygnos-${new Date().toISOString().slice(0, 10)}.csv"`,
    'Cache-Control': 'no-store'
  } });
}

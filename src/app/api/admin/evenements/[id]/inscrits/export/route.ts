import { NextRequest, NextResponse } from 'next/server';
import { listerEvenements, listerInscrits } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, type Contexte } from '@/lib/api';

// Une cellule qui commencerait par = + - @ serait interprétée comme une formule par Excel : on la neutralise.
const cellule = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

export async function GET(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id } = await params;
  const evenement = listerEvenements().find(e => e.id === id);
  if (!evenement) return erreur('Événement introuvable.', 404);
  journaliser(req, 'inscrits_export', id);
  const lignes = listerInscrits(id).map(i => [i.nom, i.email, i.attente ? 'Liste d’attente' : 'Inscrit', new Date(i.creeLe).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })].map(cellule).join(';'));
  const csv = '﻿' + [['Nom complet', 'Adresse e-mail', 'Statut', 'Inscrit le'].map(cellule).join(';'), ...lignes].join('\r\n');
  const nom = evenement.titre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'evenement';
  return new NextResponse(csv, { headers: {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="inscrits-${nom}.csv"`,
    'Cache-Control': 'no-store'
  } });
}

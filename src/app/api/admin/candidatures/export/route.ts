import { NextRequest, NextResponse } from 'next/server';
import { listerCandidatures } from '@/lib/db';
import { STATUTS, nomDomaine, nomNiveau } from '@/lib/data';
import { exigerAdmin, journaliser } from '@/lib/api';

// Une cellule qui commencerait par = + - @ serait interprétée comme une formule par Excel : on la neutralise.
const cellule = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  journaliser(req, 'export_csv');
  const entetes = ['Date de réception', 'Nom complet', 'Adresse e-mail', 'Numéro de téléphone', 'Campus', 'Filière d’études', 'Année d’études', 'Niveau en cybersécurité', 'Domaines', 'Motivation', 'Statut'];
  const lignes = listerCandidatures().map(c => [
    new Date(c.creeLe).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }), c.nom, c.email, c.telephone, c.campus, c.filiere, c.annee,
    nomNiveau(c.niveau), c.domaines.map(nomDomaine).join(', '), c.motivation, STATUTS[c.statut] ?? c.statut
  ].map(cellule).join(';'));
  const csv = '﻿' + [entetes.map(cellule).join(';'), ...lignes].join('\r\n');
  return new NextResponse(csv, { headers: {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="candidatures-cygnos-${new Date().toISOString().slice(0, 10)}.csv"`,
    'Cache-Control': 'no-store'
  } });
}

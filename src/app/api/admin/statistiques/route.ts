import { NextRequest } from 'next/server';
import { reinitialiserVisites, statistiquesParJour } from '@/lib/db';
import { exigerAdmin, journaliser, reponse } from '@/lib/api';

/** Visites, inscriptions et candidatures par jour (14 derniers jours). Seulement des totaux : aucune donnée personnelle, donc ouvert à tous les comptes du bureau. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  return reponse(statistiquesParJour(14));
}

/** Remet le compteur de visites à zéro. Réservé aux comptes qui gèrent les paramètres ; l'action est inscrite au journal de sécurité. */
export async function DELETE(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  const jours = reinitialiserVisites();
  journaliser(req, 'visites_reinitialisees', String(jours));
  return reponse({ ok: true, jours });
}

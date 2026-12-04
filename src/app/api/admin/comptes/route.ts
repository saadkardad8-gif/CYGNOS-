import { NextRequest } from 'next/server';
import { z } from 'zod';
import { creerCompteAdmin, listerComptesAdmin, listerEquipe } from '@/lib/db';
import { creerEmpreinteMotDePasse } from '@/lib/auth';
import { exigerAdmin, lireJson, reponse } from '@/lib/api';

const schema = z.object({
  membreId: z.string().uuid(),
  email: z.string().trim().email('Adresse e-mail invalide.').max(254).transform(v => v.toLowerCase()),
  motDePasse: z.string().min(14, 'Le mot de passe doit contenir au moins 14 caractères.').max(128, 'Le mot de passe ne peut pas dépasser 128 caractères.')
});

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  return reponse({ comptes: listerComptesAdmin() });
}

export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const resultat = schema.safeParse(await lireJson(req));
  if (!resultat.success) return reponse({ erreur: 'Vérifiez l’adresse e-mail et choisissez un mot de passe d’au moins 14 caractères.', erreurs: resultat.error.flatten().fieldErrors }, 400);
  const { membreId, email, motDePasse } = resultat.data;
  if (!listerEquipe().some(m => m.id === membreId)) return reponse({ erreur: 'Ce membre du bureau est introuvable.' }, 404);
  if (listerComptesAdmin().some(c => c.membreId === membreId)) return reponse({ erreur: 'Ce membre possède déjà un compte.' }, 409);

  const { sel, empreinte } = await creerEmpreinteMotDePasse(motDePasse);
  try {
    const id = creerCompteAdmin(membreId, email, sel, empreinte);
    return reponse({ id }, 201);
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return reponse({ erreur: 'Cette adresse e-mail est déjà associée à un compte.' }, 409);
    throw e;
  }
}

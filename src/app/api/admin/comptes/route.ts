import { NextRequest } from 'next/server';
import { z } from 'zod';
import { creerCompteAdmin, listerComptesAdmin, listerEquipe } from '@/lib/db';
import { ROLE_IDS, roleParDefaut } from '@/lib/roles';
import { sessionDe } from '@/lib/api';
import { creerEmpreinteMotDePasse } from '@/lib/auth';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';
import { emailBureauValide } from '@/lib/data';
import { verifierPolitique } from '@/lib/mdp';

const schema = z.object({
  membreId: z.string().uuid(),
  email: z.string().trim().email('Adresse e-mail invalide.').max(254).transform(v => v.toLowerCase()),
  motDePasse: z.string().min(14, 'Le mot de passe doit contenir au moins 14 caractères.').max(128, 'Le mot de passe ne peut pas dépasser 128 caractères.'),
  roleAcces: z.enum(ROLE_IDS).optional()
});

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'comptes'); if (refus) return refus;
  return reponse({ comptes: listerComptesAdmin() });
}

export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'comptes'); if (refus) return refus;
  const resultat = schema.safeParse(await lireJson(req));
  if (!resultat.success) return reponse({ erreur: 'Vérifiez l’adresse e-mail et choisissez un mot de passe d’au moins 14 caractères.', erreurs: resultat.error.flatten().fieldErrors }, 400);
  const { membreId, email, motDePasse } = resultat.data;
  const membre = listerEquipe().find(m => m.id === membreId);
  if (!membre) return reponse({ erreur: 'Ce membre du bureau est introuvable.' }, 404);
  if (listerComptesAdmin().some(c => c.membreId === membreId)) return reponse({ erreur: 'Ce membre possède déjà un compte.' }, 409);
  if (!emailBureauValide(email)) return reponse({ erreur: 'Utilisez l’adresse e-mail de l’école du membre (se terminant par isga.ma).' }, 400);
  const probleme = verifierPolitique(motDePasse, [membre.nom, email]);
  if (probleme) return reponse({ erreur: probleme }, 400);
  const roleAcces = resultat.data.roleAcces ?? roleParDefaut(membre.role);
  // Seul un président peut créer un autre compte président.
  if (roleAcces === 'president' && sessionDe(req)?.role !== 'president') return reponse({ erreur: 'Seul un président peut créer un compte président.' }, 403);
  const identifiant = membre.nom.trim();
  if (!identifiant) return reponse({ erreur: 'Renseignez le nom et le prénom dans l’onglet Équipe avant de créer le compte.' }, 400);
  if (listerComptesAdmin().some(c => c.identifiant.toLocaleLowerCase('fr') === identifiant.toLocaleLowerCase('fr'))) return reponse({ erreur: 'Un autre membre utilise déjà ce nom complet comme identifiant. Modifiez son nom dans l’onglet Équipe.' }, 409);

  const { sel, empreinte } = await creerEmpreinteMotDePasse(motDePasse);
  try {
    const id = creerCompteAdmin(membreId, identifiant, email, sel, empreinte, roleAcces);
    journaliser(req, 'compte_cree', `${id}:${roleAcces}`);
    return reponse({ id }, 201);
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return reponse({ erreur: 'Cet identifiant ou cette adresse e-mail est déjà utilisé.' }, 409);
    throw e;
  }
}

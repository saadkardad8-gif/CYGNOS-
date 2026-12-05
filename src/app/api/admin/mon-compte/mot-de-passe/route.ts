import { NextRequest } from 'next/server';
import { z } from 'zod';
import { COOKIE_SESSION, creerEmpreinteMotDePasse, creerJeton, optionsCookie, verifierCompteAdmin } from '@/lib/auth';
import { empreinteCle } from '@/lib/chiffrement';
import { compterEchecsConnexion, definirMotDePasse, effacerEchecsConnexion, lireCompteAdminParId, noterEchecConnexion } from '@/lib/db';
import { verifierPolitique } from '@/lib/mdp';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, sessionDe } from '@/lib/api';

const schema = z.object({
  actuel: z.string().min(1).max(256),
  nouveau: z.string().min(14, 'Le nouveau mot de passe doit contenir au moins 14 caractères.').max(128, 'Le mot de passe ne peut pas dépasser 128 caractères.')
});

/** Change le mot de passe du compte connecté. Toutes les autres sessions de ce compte sont fermées ; celle-ci reste ouverte. */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, undefined, { sans2fa: true }); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.compteId) return erreur('Cette session de démarrage n’a pas de mot de passe personnel.', 400);
  const compte = lireCompteAdminParId(session.compteId);
  if (!compte) return erreur('Compte introuvable.', 404);

  const cleCompte = empreinteCle('echec-compte', compte.identifiant);
  if (compterEchecsConnexion(cleCompte, 15 * 60) >= 5) return erreur('Trop d’échecs pour ce compte. Réessayez dans 15 minutes.', 429);
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur(r.error.issues[0]?.message ?? 'Saisissez votre mot de passe actuel et un nouveau mot de passe d’au moins 14 caractères.', 400);
  const probleme = verifierPolitique(r.data.nouveau, [compte.nom, compte.email]);
  if (probleme) return erreur(probleme, 400);
  if (r.data.actuel === r.data.nouveau) return erreur('Le nouveau mot de passe doit être différent de l’ancien.', 400);

  if (!(await verifierCompteAdmin(compte.identifiant, r.data.actuel))) {
    noterEchecConnexion(cleCompte);
    journaliser(req, 'mot_de_passe_echec', compte.id);
    return erreur('Le mot de passe actuel est incorrect.', 401);
  }
  effacerEchecsConnexion(cleCompte);
  const { sel, empreinte } = await creerEmpreinteMotDePasse(r.data.nouveau);
  const version = definirMotDePasse(compte.id, sel, empreinte);
  journaliser(req, 'mot_de_passe_change', compte.id);
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(compte.id, false, version, !!sessionDe(req)?.souvenir), optionsCookie(!!sessionDe(req)?.souvenir));
  return res;
}

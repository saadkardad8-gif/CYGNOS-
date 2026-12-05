import { NextRequest } from 'next/server';
import { z } from 'zod';
import { changerRoleAcces, compterAdministrateurs, desactiverTotp, invaliderSessions, lireCompteAdminParId, supprimerClesAcces, supprimerCompteAdmin } from '@/lib/db';
import { estAdministrateur, ROLE_IDS } from '@/lib/roles';
import { exigerAdmin, erreur, journaliser, lireJson, sessionDe, type Contexte, reponse } from '@/lib/api';

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('role'), roleAcces: z.enum(ROLE_IDS) }),
  z.object({ action: z.literal('reinitialiser_2fa') }),
  z.object({ action: z.literal('deconnecter') })
]);

/** Retirer ou rétrograder ce compte laisserait-il le site sans aucun administrateur ? */
const dernierAdministrateur = (role: string) => estAdministrateur(role as never) && compterAdministrateurs() <= 1;

export async function PATCH(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'comptes'); if (refus) return refus;
  const { id } = await params;
  const compte = lireCompteAdminParId(id);
  if (!compte) return erreur('Compte introuvable.', 404);
  const r = actionSchema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Action inconnue.', 400);
  const moi = sessionDe(req);

  if (r.data.action === 'role') {
    const nouveau = r.data.roleAcces;
    if (nouveau === compte.roleAcces) return reponse({ ok: true });
    if (compte.role.trim().toLocaleLowerCase('fr') !== 'encadrant' || (nouveau as string) !== 'encadrant') return erreur('Seul l’encadrant peut conserver l’unique accès à l’administration.', 403);
    // Les rôles président se gèrent entre présidents : un encadrant ne peut ni en créer ni en retirer.
    if ((nouveau === 'president' || compte.roleAcces === 'president') && moi?.role !== 'president') return erreur('Seul un président peut attribuer ou retirer le rôle de président.', 403);
    if (!estAdministrateur(nouveau) && dernierAdministrateur(compte.roleAcces)) return erreur('Conservez au moins un compte président ou encadrant.', 409);
    changerRoleAcces(id, nouveau);
    journaliser(req, 'compte_role_change', `${id}:${nouveau}`);
    return reponse({ ok: true });
  }
  if (r.data.action === 'reinitialiser_2fa') {
    desactiverTotp(id);
    supprimerClesAcces(id); // une clé d'accès remplace mot de passe et code : en cas de doute sur le compte, on les retire aussi
    invaliderSessions(id); // le compte devra se reconnecter, puis réactiver la double authentification
    journaliser(req, 'compte_2fa_reinitialisee', id);
    return reponse({ ok: true });
  }
  invaliderSessions(id);
  journaliser(req, 'compte_sessions_fermees', id);
  return reponse({ ok: true, vous: moi?.compteId === id });
}

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'comptes'); if (refus) return refus;
  const { id } = await params;
  const compte = lireCompteAdminParId(id);
  if (!compte) return erreur('Compte introuvable.', 404);
  if (dernierAdministrateur(compte.roleAcces)) return erreur('Conservez au moins un compte président ou encadrant pour gérer l’administration.', 409);
  if (compte.roleAcces === 'president' && sessionDe(req)?.role !== 'president') return erreur('Seul un président peut révoquer un compte président.', 403);
  if (!supprimerCompteAdmin(id)) return erreur('Compte introuvable.', 404);
  journaliser(req, 'compte_supprime', id);
  return reponse({ ok: true });
}

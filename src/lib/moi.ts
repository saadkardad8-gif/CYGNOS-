import { doubleAuthRequise, type Session } from './auth';
import { compterCodesSecours, lireCompteAdminParId } from './db';
import { permissionsDe, ROLES_ACCES, type Moi } from './roles';

/** Profil du compte connecté tel que l'interface d'administration le reçoit (jamais de mot de passe ni de secret). */
export function construireMoi(session: Session): Moi {
  const compte = session.compteId ? lireCompteAdminParId(session.compteId) : undefined;
  return {
    id: session.compteId ?? null, nom: compte?.nom ?? 'Démarrage', identifiant: session.identifiant, email: compte?.email ?? '', fonction: compte?.role ?? '',
    roleAcces: session.role, roleLibelle: ROLES_ACCES[session.role], permissions: permissionsDe(session.role),
    totpActif: !!compte?.totpActif, codesSecours: compte ? compterCodesSecours(compte.id) : 0,
    deuxfaRequise: doubleAuthRequise(session)
  };
}

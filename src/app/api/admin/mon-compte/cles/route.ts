import { NextRequest } from 'next/server';
import { z } from 'zod';
import { generateRegistrationOptions, verifyRegistrationResponse, type RegistrationResponseJSON } from '@simplewebauthn/server';
import { verifierCompteAdmin } from '@/lib/auth';
import { ajouterCleAcces, compterClesAcces, consommerDefiWebauthn, creerDefiWebauthn, identifiantsClesAcces, lireCompteAdminParId, listerClesAcces, MAX_CLES_ACCES, supprimerCleAcces } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, sessionDe } from '@/lib/api';
import { limiter } from '@/lib/limite';
import { nomCleValide, reglagesWebauthn } from '@/lib/webauthn';

export const runtime = 'nodejs';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('options'), motDePasse: z.string().min(1).max(256) }),
  z.object({ action: z.literal('enregistrer'), defiId: z.string().uuid(), nom: z.string().max(80).optional(), reponse: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal('supprimer'), id: z.string().min(1).max(512), motDePasse: z.string().min(1).max(256) })
]);

/** Liste les clés d'accès du compte connecté. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.compteId) return reponse({ cles: [] });
  return reponse({ cles: listerClesAcces(session.compteId), max: MAX_CLES_ACCES });
}

/** Ajoute ou retire une clé d'accès. Le mot de passe est redemandé : une session volée ne suffit pas à installer une clé « porte dérobée ». */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus; // la double authentification doit déjà être active
  const session = sessionDe(req)!;
  if (!session.compteId) return erreur('Créez d’abord votre compte personnel pour utiliser une clé d’accès.', 400);
  const compte = lireCompteAdminParId(session.compteId);
  if (!compte) return erreur('Compte introuvable.', 404);
  if (!compte.totpActif) return erreur('Activez d’abord la double authentification : la clé d’accès se rajoute ensuite.', 403); // une clé d’accès remplace mot de passe et code
  const lim = limiter(`cle:${compte.id}`, 10, 15 * 60 * 1000);
  if (!lim.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(lim.secondes / 60)} minute(s).`, 429);
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Demande invalide.', 400);
  const { rpID, origin, rpName } = reglagesWebauthn();

  if (r.data.action === 'options') {
    if (!(await verifierCompteAdmin(compte.identifiant, r.data.motDePasse))) { journaliser(req, 'cle_acces_echec', compte.id); return erreur('Mot de passe incorrect.', 401); }
    if (compterClesAcces(compte.id) >= MAX_CLES_ACCES) return erreur(`Vous avez déjà ${MAX_CLES_ACCES} clés d’accès : supprimez-en une avant d’en ajouter.`, 409);
    const options = await generateRegistrationOptions({
      rpName, rpID, userName: compte.identifiant, userDisplayName: compte.nom, userID: new TextEncoder().encode(compte.id),
      attestationType: 'none', // aucune information sur la marque de l'appareil n'est demandée
      excludeCredentials: identifiantsClesAcces(compte.id),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' } // clé « découvrable » et empreinte / visage / PIN obligatoire
    });
    return reponse({ options, defiId: creerDefiWebauthn('enregistrement', options.challenge, compte.id) });
  }

  if (r.data.action === 'enregistrer') {
    const defi = consommerDefiWebauthn(r.data.defiId, 'enregistrement');
    if (!defi || defi.compteId !== compte.id) return erreur('La demande a expiré. Recommencez l’ajout de la clé.', 400);
    let verifie;
    try {
      verifie = await verifyRegistrationResponse({ response: r.data.reponse as unknown as RegistrationResponseJSON, expectedChallenge: defi.defi, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
    } catch { return erreur('Clé refusée : vérification impossible. Recommencez, en confirmant avec votre empreinte, votre visage ou votre code PIN.', 400); }
    if (!verifie.verified) return erreur('Clé refusée.', 400);
    const c = verifie.registrationInfo.credential;
    const ajout = ajouterCleAcces({
      id: c.id, compteId: compte.id, clePublique: Buffer.from(c.publicKey).toString('base64url'), compteur: c.counter,
      transports: (c.transports ?? []).filter(t => /^[a-z-]{1,20}$/.test(t)), nom: nomCleValide(r.data.nom)
    });
    if (ajout === 'trop') return erreur(`Vous avez déjà ${MAX_CLES_ACCES} clés d’accès.`, 409);
    if (ajout === 'doublon') return erreur('Cette clé est déjà enregistrée.', 409);
    journaliser(req, 'cle_acces_ajoutee', compte.id);
    return reponse({ ok: true, cles: listerClesAcces(compte.id) });
  }

  if (!(await verifierCompteAdmin(compte.identifiant, r.data.motDePasse))) { journaliser(req, 'cle_acces_echec', compte.id); return erreur('Mot de passe incorrect.', 401); }
  if (!supprimerCleAcces(compte.id, r.data.id)) return erreur('Clé introuvable.', 404);
  journaliser(req, 'cle_acces_supprimee', compte.id);
  return reponse({ ok: true, cles: listerClesAcces(compte.id) });
}

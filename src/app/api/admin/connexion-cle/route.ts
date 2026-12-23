import { NextRequest } from 'next/server';
import { z } from 'zod';
import { generateAuthenticationOptions, verifyAuthenticationResponse, type AuthenticationResponseJSON } from '@simplewebauthn/server';
import { adminConfigure, comptesIndividuelsActifs, COOKIE_SESSION, creerJeton, optionsCookie } from '@/lib/auth';
import { erreur, journaliser, lireJson, origineOk, reponse } from '@/lib/api';
import { compterEchecsConnexion, consommerDefiWebauthn, creerDefiWebauthn, effacerEchecsConnexion, lireCleAcces, lireCompteAdminParId, noterAppareil, noterEchecConnexion, noterUsageCleAcces } from '@/lib/db';
import { empreinteCle } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';
import { compteAdminAutorise } from '@/lib/acces';
import { reglagesWebauthn } from '@/lib/webauthn';
import { alerterNouvelAppareil, decrireAppareil } from '@/lib/courriel';
import { COOKIE_APPAREIL, appareilDe } from '@/lib/appareil';

export const runtime = 'nodejs';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('options') }),
  z.object({ action: z.literal('verifier'), defiId: z.string().uuid(), reponse: z.record(z.string(), z.unknown()), souvenir: z.boolean().optional() })
]);

/** Connexion avec une clé d'accès (empreinte, visage ou PIN de l'appareil), sans mot de passe ni code : la clé prouve déjà les deux. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!adminConfigure()) return erreur('L’administration n’est pas configurée.', 503);
  if (!comptesIndividuelsActifs()) return erreur('Créez d’abord le compte personnel du premier membre du bureau.', 403);
  const lim = limiter('login-cle:' + ipDe(req), 30, 15 * 60 * 1000);
  if (!lim.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(lim.secondes / 60)} minute(s).`, 429);
  const cleIp = empreinteCle('echec-ip', ipDe(req));
  if (compterEchecsConnexion(cleIp, 15 * 60) >= 10) { journaliser(req, 'connexion_bloquee', '', 'anonyme'); return erreur('Trop d’échecs depuis cette connexion. Réessayez dans 15 minutes.', 429); }
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Demande invalide.', 400);
  const { rpID, origin } = reglagesWebauthn();

  if (r.data.action === 'options') {
    // Sans liste de clés : l'appareil propose lui-même ses clés pour ce site, et le serveur ne révèle jamais quels comptes existent.
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
    return reponse({ options, defiId: creerDefiWebauthn('connexion', options.challenge) });
  }

  const refuser = (compteId = '') => {
    noterEchecConnexion(cleIp);
    journaliser(req, 'connexion_echec', compteId, 'anonyme');
    return erreur('Connexion par clé d’accès impossible. Utilisez votre e-mail et votre mot de passe.', 401);
  };
  const defi = consommerDefiWebauthn(r.data.defiId, 'connexion');
  if (!defi) return refuser();
  const reponseCle = r.data.reponse as unknown as AuthenticationResponseJSON;
  const cle = typeof reponseCle.id === 'string' ? lireCleAcces(reponseCle.id) : undefined;
  if (!cle) return refuser();
  const compte = lireCompteAdminParId(cle.compteId);
  if (!compte || !compteAdminAutorise(compte.roleAcces, compte.role, compte.nom)) return refuser(cle.compteId);
  const poignee = reponseCle.response?.userHandle;
  if (typeof poignee === 'string' && Buffer.from(poignee, 'base64url').toString() !== compte.id) return refuser(compte.id); // la clé doit appartenir au compte annoncé
  let verifie;
  try {
    verifie = await verifyAuthenticationResponse({
      response: reponseCle, expectedChallenge: defi.defi, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
      credential: { id: cle.id, publicKey: Buffer.from(cle.clePublique, 'base64url'), counter: cle.compteur, transports: cle.transports }
    });
  } catch { return refuser(compte.id); }
  if (!verifie.verified) return refuser(compte.id);

  noterUsageCleAcces(cle.id, verifie.authenticationInfo.newCounter);
  effacerEchecsConnexion(cleIp);
  const souvenir = r.data.souvenir === true;
  const appareil = appareilDe(req);
  const nouveau = noterAppareil(compte.id, appareil.cle) === 'nouveau';
  if (nouveau) journaliser(req, 'connexion_nouvel_appareil', compte.id, compte.id);
  journaliser(req, 'connexion_reussie', compte.id, compte.id);
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(compte.id, false, compte.versionSession, souvenir), optionsCookie(souvenir));
  res.cookies.set(COOKIE_APPAREIL, appareil.id, { ...optionsCookie(), maxAge: 365 * 24 * 3600 });
  if (nouveau) void alerterNouvelAppareil(compte.email || compte.identifiant, compte.nom, decrireAppareil(req.headers.get('user-agent') ?? ''), ipDe(req), 'clé de sécurité');
  return res;
}

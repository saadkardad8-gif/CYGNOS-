import { NextRequest } from 'next/server';
import QRCode from 'qrcode';
import { z } from 'zod';
import { verifierCompteAdmin } from '@/lib/auth';
import { activerTotp, desactiverTotp, lireCompteAdminParId, lireSecretTotp, preparerTotp } from '@/lib/db';
import { empreinteCodeSecours, verifierSecondFacteur } from '@/lib/secondfacteur';
import { genererCodesSecours, genererSecretTotp, urlOtpauth, verifierCodeTotp } from '@/lib/totp';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, sessionDe } from '@/lib/api';
import { limiter } from '@/lib/limite';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preparer') }),
  z.object({ action: z.literal('activer'), code: z.string().trim().min(6).max(12) }),
  z.object({ action: z.literal('desactiver'), motDePasse: z.string().min(1).max(256), code: z.string().trim().min(6).max(12) })
]);

export const runtime = 'nodejs';

/** Active, confirme ou désactive la double authentification du compte connecté. */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.compteId) return erreur('Créez d’abord votre compte personnel pour activer la double authentification.', 400);
  const compte = lireCompteAdminParId(session.compteId);
  if (!compte) return erreur('Compte introuvable.', 404);
  const lim = limiter(`2fa:${compte.id}`, 10, 15 * 60 * 1000);
  if (!lim.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(lim.secondes / 60)} minute(s).`, 429);
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Demande invalide.', 400);

  if (r.data.action === 'preparer') {
    if (compte.totpActif) return erreur('La double authentification est déjà activée.', 409);
    // Un secret déjà préparé mais pas encore confirmé est réutilisé : retoucher le bouton ou recharger la page ne doit pas
    // invalider le QR code déjà scanné (le code de l'application ne correspondrait plus).
    const enAttente = lireSecretTotp(compte.id);
    const secret = enAttente && !enAttente.actif ? enAttente.secret : genererSecretTotp();
    if (!enAttente || enAttente.actif) preparerTotp(compte.id, secret);
    const uri = urlOtpauth(compte.identifiant, secret);
    const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: '#07130a', light: '#ffffff' } });
    return reponse({ secret: secret.match(/.{1,4}/g)!.join(' '), qr });
  }

  if (r.data.action === 'activer') {
    if (compte.totpActif) return erreur('La double authentification est déjà activée.', 409);
    const t = lireSecretTotp(compte.id);
    if (!t) return erreur('Générez d’abord un code QR.', 409);
    const pas = verifierCodeTotp(t.secret, r.data.code, 0);
    if (pas === null) { journaliser(req, '2fa_activation_echec', compte.id); return erreur('Code incorrect. Vérifiez l’heure de votre téléphone et réessayez.', 400); }
    const codes = genererCodesSecours(8);
    activerTotp(compte.id, pas, codes.map(c => empreinteCodeSecours(compte.id, c)));
    journaliser(req, '2fa_activee', compte.id);
    return reponse({ ok: true, codesSecours: codes }); // affichés une seule fois : seule leur empreinte est conservée
  }

  // Désactivation : mot de passe ET code valide, pour qu'une session volée ne suffise pas.
  if (!compte.totpActif) return erreur('La double authentification n’est pas activée.', 409);
  if (!(await verifierCompteAdmin(compte.identifiant, r.data.motDePasse))) { journaliser(req, '2fa_desactivation_echec', compte.id); return erreur('Mot de passe incorrect.', 401); }
  if (!verifierSecondFacteur(compte.id, r.data.code)) { journaliser(req, '2fa_desactivation_echec', compte.id); return erreur('Code incorrect ou déjà utilisé.', 401); }
  desactiverTotp(compte.id);
  journaliser(req, '2fa_desactivee', compte.id);
  return reponse({ ok: true });
}

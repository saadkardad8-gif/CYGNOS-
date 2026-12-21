// Connexion ISGA par le backend PHP (PHPMailer) : Next.js appelle le site PHP de serveur à serveur, jamais depuis le navigateur.
// Actif seulement si OTP_API_SECRET (32 caractères minimum, identique côté PHP dans le fichier .env) est défini ici.
// Chaque appel est signé : HMAC-SHA256 de « horodatage \n action \n corps » ; le site PHP refuse tout appel mal signé ou vieux de plus de 60 s.
import { createHmac } from 'node:crypto';
import { adresseSitePhp } from './sync-php';

const secret = () => { const s = process.env.OTP_API_SECRET ?? ''; return s.length >= 32 ? s : null; };
/** Vrai si la connexion ISGA doit passer par le backend PHP. */
export const otpPhpActif = () => !!secret() && !!adresseSitePhp();

export type ReponsePhp = { statut: number; corps: { ok?: boolean; code?: string; secondes?: number; email?: string } };

async function appeler(action: 'send-otp' | 'verify-otp', charge: Record<string, unknown>): Promise<ReponsePhp | null> {
  const base = adresseSitePhp(), cle = secret();
  if (!base || !cle) return null;
  const corps = JSON.stringify(charge);
  const ts = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', cle).update(`${ts}\n${action}\n${corps}`).digest('hex');
  try {
    const res = await fetch(`${base}/api/${action}.php`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', 'x-cygnos-ts': ts, 'x-cygnos-signature': signature },
      body: corps, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000)
    });
    const json = (await res.json().catch(() => ({}))) as ReponsePhp['corps'];
    return { statut: res.status, corps: json && typeof json === 'object' ? json : {} };
  } catch (e) {
    console.error('[otp-php] backend PHP injoignable :', e instanceof Error ? e.name : 'erreur inconnue');
    return null;
  }
}
export const phpEnvoyer = (email: string, ip: string) => appeler('send-otp', { email, ip });
export const phpVerifier = (email: string, code: string, ip: string) => appeler('verify-otp', { email, code, ip });

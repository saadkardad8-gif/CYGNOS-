import webpush from 'web-push';
import { chiffrer, cleDonneesOk, dechiffrer } from './chiffrement';
import { SITE_URL } from './data';
import { lireMeta, listerAbonnementsPush, retirerAbonnementPushId, ecrireMeta } from './db';

/** Services de notification des navigateurs. Le serveur n'envoie JAMAIS vers une autre adresse : sinon un visiteur pourrait
 *  nous faire contacter un service interne (attaque SSRF) en enregistrant une adresse « d'abonnement » de son choix. */
const HOTES_AUTORISES = [
  /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/,                       // Chrome, Edge, Brave, Opera, Samsung (Android et ordinateur)
  /^updates\.push\.services\.mozilla\.com$/, /^push\.services\.mozilla\.com$/,  // Firefox
  /^[a-z0-9-]+\.push\.apple\.com$/,                                              // Safari et iPhone installé sur l'écran d'accueil
  /^[a-z0-9.-]+\.notify\.windows\.com$/                                          // Edge historique / Windows
];

/** Renvoie l'adresse d'abonnement si elle vient d'un service connu (https, port par défaut, sans identifiants), sinon null. */
export function endpointAutorise(brut: unknown): string | null {
  if (typeof brut !== 'string' || brut.length > 600) return null;
  let u: URL;
  try { u = new URL(brut); } catch { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password || u.hash) return null;
  return HOTES_AUTORISES.some(re => re.test(u.hostname)) ? u.toString() : null;
}

/** Clés VAPID (identité du serveur auprès des services de notification), créées au premier besoin puis gardées en base :
 *  la clé privée est chiffrée avec DATA_KEY. Rien à configurer sur Railway. */
function cles(): { publique: string; privee: string } {
  const publique = lireMeta('vapid_publique');
  const chiffree = lireMeta('vapid_privee');
  if (publique && chiffree) return { publique, privee: dechiffrer(chiffree, 'meta.vapid_privee') };
  const k = webpush.generateVAPIDKeys();
  ecrireMeta('vapid_privee', chiffrer(k.privateKey, 'meta.vapid_privee'));
  ecrireMeta('vapid_publique', k.publicKey);
  return { publique: k.publicKey, privee: k.privateKey };
}

export const pushDisponible = () => cleDonneesOk();
export const clePubliquePush = () => cles().publique;

const jjmmaaaa = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : '');

/** Prévient tous les abonnés d'un nouvel événement. Les abonnements expirés (404/410) sont supprimés. */
export async function notifierNouvelEvenement(e: { titre: string; type: string; date: string; lieu: string }): Promise<{ envoyes: number; retires: number; echecs: number }> {
  const bilan = { envoyes: 0, retires: 0, echecs: 0 };
  if (!pushDisponible()) return bilan;
  const abonnes = listerAbonnementsPush();
  if (!abonnes.length) return bilan;
  const { publique, privee } = cles();
  const details = [e.type, jjmmaaaa(e.date), e.lieu].filter(Boolean).join(' · ');
  const charge = JSON.stringify({ titre: `Nouveau : ${e.titre}`.slice(0, 100), corps: (details || 'Inscriptions ouvertes sur le site.').slice(0, 160), url: '/#evenements' });
  const options = { vapidDetails: { subject: SITE_URL, publicKey: publique, privateKey: privee }, TTL: 60 * 60 * 24 * 3, timeout: 8000 };
  for (let i = 0; i < abonnes.length; i += 20) {
    const lot = abonnes.slice(i, i + 20);
    const res = await Promise.allSettled(lot.map(a => webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, charge, options)));
    res.forEach((r, k) => {
      if (r.status === 'fulfilled') { bilan.envoyes++; return; }
      const code = (r.reason as { statusCode?: number } | undefined)?.statusCode;
      if (code === 404 || code === 410) { retirerAbonnementPushId(lot[k].id); bilan.retires++; } else bilan.echecs++;
    });
  }
  return bilan;
}

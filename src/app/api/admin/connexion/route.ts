import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { adminConfigure, comptesIndividuelsActifs, COOKIE_SESSION, creerJeton, optionsCookie, verifierCompteAdmin } from '@/lib/auth';
import { erreur, journaliser, lireJson, origineOk, reponse } from '@/lib/api';
import { compterEchecsConnexion, effacerEchecsConnexion, lireCompteAdminParIdentifiant, noterAppareil, noterEchecConnexion } from '@/lib/db';
import { empreinteCle } from '@/lib/chiffrement';
import { verifierSecondFacteur } from '@/lib/secondfacteur';
import { ipDe, limiter, reinitialiser } from '@/lib/limite';
import { compteAdminAutorise } from '@/lib/acces';
import { preparerComptesPrevus } from '@/lib/provision';
import { alerterNouvelAppareil, decrireAppareil } from '@/lib/courriel';

const COOKIE_APPAREIL = 'cygnos_appareil';

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!adminConfigure()) return erreur('L’administration n’est pas configurée. Lancez « npm run setup » pour créer SESSION_SECRET, DATA_KEY et le mot de passe de démarrage dans .env.local.', 503);
  const cle = 'login:' + ipDe(req);
  const lim = limiter(cle, 5, 15 * 60 * 1000);
  if (!lim.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(lim.secondes / 60)} minute(s).`, 429);
  const cleIp = empreinteCle('echec-ip', ipDe(req));
  if (compterEchecsConnexion(cleIp, 15 * 60) >= 10) { journaliser(req, 'connexion_bloquee', '', 'anonyme'); return erreur('Trop d’échecs depuis cette connexion. Réessayez dans 15 minutes.', 429); }
  if (!comptesIndividuelsActifs()) return erreur('Créez d’abord le compte personnel du premier membre du bureau.', 403);
  preparerComptesPrevus(); // crée au besoin les comptes du président et du webmaster à partir de leur empreinte

  const corps = (await lireJson(req)) as { identifiant?: unknown; motDePasse?: unknown; code?: unknown; souvenir?: unknown } | null;
  const souvenir = corps?.souvenir === true; // « Rester connecté sur cet appareil »
  const saisi = typeof corps?.motDePasse === 'string' ? corps.motDePasse : '';
  const individuel = comptesIndividuelsActifs();
  let compteId: string | undefined;
  let versionSession = 0;
  let cleCompteAppareil = '';
  let alerteAppareil: { email: string; nom: string } | null = null;
  let idAppareil = '';
  if (individuel) {
    const identifiant = typeof corps?.identifiant === 'string' ? corps.identifiant.trim() : '';
    if (!identifiant || !saisi) return erreur('E-mail et mot de passe requis.', 401);
    const cleCompte = 'login-compte:' + identifiant.toLocaleLowerCase('fr');
    const cleDuCompte = empreinteCle('echec-compte', identifiant);
    // Deux niveaux : un blocage par compte ET par appareil (5 échecs), qui n'enferme pas le vrai propriétaire quand un inconnu s'acharne depuis ailleurs,
    // et un plafond plus haut pour le compte entier, qui arrête les attaques menées depuis beaucoup d'adresses à la fois.
    cleCompteAppareil = empreinteCle('echec-compte-ip', identifiant.toLocaleLowerCase('fr') + '|' + ipDe(req));
    if (compterEchecsConnexion(cleCompteAppareil, 15 * 60) >= 5) { journaliser(req, 'connexion_bloquee', '', 'anonyme'); return erreur('Trop d’échecs pour ce compte depuis cet appareil. Réessayez dans 15 minutes.', 429); }
    if (compterEchecsConnexion(cleDuCompte, 15 * 60) >= 25) { journaliser(req, 'connexion_bloquee', '', 'anonyme'); return erreur('Trop d’échecs pour ce compte. Réessayez dans 15 minutes.', 429); }
    const limiteCompte = limiter(cleCompte, 60, 15 * 60 * 1000);
    if (!limiteCompte.ok) return erreur(`Trop de tentatives pour ce compte. Réessayez dans ${Math.ceil(limiteCompte.secondes / 60)} minute(s).`, 429);
    const compte = await verifierCompteAdmin(identifiant, saisi);
    if (!compte || !compteAdminAutorise(compte.roleAcces, compte.role, compte.nom)) {
      noterEchecConnexion(cleIp); noterEchecConnexion(cleDuCompte); noterEchecConnexion(cleCompteAppareil);
      journaliser(req, 'connexion_echec', lireCompteAdminParIdentifiant(identifiant)?.id ?? '', 'anonyme'); // l'identifiant du compte visé permet d'afficher les tentatives dans « Mon compte »
      return erreur('E-mail ou mot de passe incorrect.', 401);
    }
    if (compte.totpActif) {
      // Mot de passe correct, mais la double authentification est activée : on demande le code (étape 2), sans ouvrir de session.
      const code = typeof corps?.code === 'string' ? corps.code.trim() : '';
      if (!code) return reponse({ code_requis: true });
      if (!verifierSecondFacteur(compte.id, code)) {
        noterEchecConnexion(cleIp); noterEchecConnexion(cleDuCompte); noterEchecConnexion(cleCompteAppareil);
        journaliser(req, 'connexion_2fa_echec', compte.id, 'anonyme');
        return erreur('Code incorrect ou déjà utilisé.', 401, { code_requis: true });
      }
    }
    effacerEchecsConnexion(cleDuCompte); effacerEchecsConnexion(cleCompteAppareil);
    reinitialiser(cleCompte);
    compteId = compte.id;
    versionSession = compte.versionSession;
    // Appareil : un témoin aléatoire propre à ce navigateur. Un appareil jamais vu pour ce compte déclenche un e-mail d'alerte (le tout premier est enregistré sans alerte).
    const recu = req.cookies.get(COOKIE_APPAREIL)?.value ?? '';
    idAppareil = /^[0-9a-f]{32}$/.test(recu) ? recu : randomBytes(16).toString('hex');
    if (noterAppareil(compte.id, empreinteCle('appareil', idAppareil)) === 'nouveau') {
      journaliser(req, 'connexion_nouvel_appareil', compte.id, compte.id);
      alerteAppareil = { email: compte.email || identifiant, nom: compte.nom };
    }
  }

  reinitialiser(cle);
  effacerEchecsConnexion(cleIp);
  journaliser(req, 'connexion_reussie', compteId ?? '', compteId ?? 'demarrage');
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(compteId, !individuel, versionSession, souvenir), optionsCookie(souvenir));
  if (idAppareil) res.cookies.set(COOKIE_APPAREIL, idAppareil, { ...optionsCookie(), maxAge: 365 * 24 * 3600 });
  if (alerteAppareil) void alerterNouvelAppareil(alerteAppareil.email, alerteAppareil.nom, decrireAppareil(req.headers.get('user-agent') ?? ''), ipDe(req));
  return res;
}

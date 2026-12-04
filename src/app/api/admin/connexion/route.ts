import { NextRequest } from 'next/server';
import { adminConfigure, comptesIndividuelsActifs, COOKIE_SESSION, creerJeton, optionsCookie, verifierCompteAdmin, verifierMotDePasse } from '@/lib/auth';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { ipDe, limiter, reinitialiser } from '@/lib/limite';

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!adminConfigure()) return erreur('L’administration n’est pas configurée. Renseignez SESSION_SECRET et définissez le mot de passe de démarrage dans .env.local.', 503);
  const cle = 'login:' + ipDe(req);
  const lim = limiter(cle, 5, 15 * 60 * 1000);
  if (!lim.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(lim.secondes / 60)} minute(s).`, 429);

  const corps = (await lireJson(req)) as { email?: unknown; motDePasse?: unknown } | null;
  const saisi = typeof corps?.motDePasse === 'string' ? corps.motDePasse : '';
  const individuel = comptesIndividuelsActifs();
  let compteId: string | undefined;
  if (individuel) {
    const email = typeof corps?.email === 'string' ? corps.email.trim().toLowerCase() : '';
    if (!email || !saisi) return erreur('Adresse e-mail et mot de passe requis.', 401);
    const cleCompte = 'login-compte:' + email;
    const limiteCompte = limiter(cleCompte, 10, 15 * 60 * 1000);
    if (!limiteCompte.ok) return erreur(`Trop de tentatives pour ce compte. Réessayez dans ${Math.ceil(limiteCompte.secondes / 60)} minute(s).`, 429);
    const compte = await verifierCompteAdmin(email, saisi);
    if (!compte) return erreur('Identifiant ou mot de passe incorrect.', 401);
    reinitialiser(cleCompte);
    compteId = compte.id;
  } else if (!saisi || !verifierMotDePasse(saisi)) return erreur('Mot de passe incorrect.', 401);

  reinitialiser(cle);
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(compteId, !individuel), optionsCookie());
  return res;
}

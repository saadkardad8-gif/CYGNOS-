import { NextRequest } from 'next/server';
import { z } from 'zod';
import { adminConfigure, creerEmpreinteMotDePasse, creerJeton, COOKIE_SESSION, optionsCookie, verifierMotDePasse } from '@/lib/auth';
import { compterComptesAdmin, creerCompteAdmin, emailCompteUtilise, listerMembresSansCompte, noterEchecConnexion, compterEchecsConnexion } from '@/lib/db';
import { empreinteCle } from '@/lib/chiffrement';
import { erreur, journaliser, lireJson, origineOk, reponse } from '@/lib/api';
import { ipDe, limiter } from '@/lib/limite';
import { emailBureauValide } from '@/lib/data';
import { EMAILS_ATTENDUS, roleAccesPourMembre } from '@/lib/acces';
import { verifierPolitique } from '@/lib/mdp';

const schema = z.object({
  membreId: z.string().uuid(),
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  motDePasseDemarrage: z.string().min(1).max(256),
  motDePasse: z.string().min(1).max(128)
});

/**
 * Un membre du bureau active son propre compte : il tape lui-même son e-mail de l'école et choisit son mot de passe.
 * Le mot de passe de démarrage (donné par le président) évite que n'importe qui crée un compte.
 * Seuls l'encadrant, le président et le webmaster du site peuvent activer un compte : le rôle dépend du membre, avec l'e-mail de l'école prévu pour lui.
 */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!adminConfigure()) return erreur('L’administration n’est pas configurée.', 503);
  if (compterComptesAdmin() === 0) return erreur('Le premier compte doit d’abord être créé par la personne qui installe le site.', 409);

  const limite = limiter(`activation:${ipDe(req)}`, 5, 15 * 60 * 1000);
  if (!limite.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(limite.secondes / 60)} minute(s).`, 429);
  const cleIp = empreinteCle('echec-ip', ipDe(req));
  if (compterEchecsConnexion(cleIp, 15 * 60) >= 10) return erreur('Trop d’échecs depuis cette connexion. Réessayez dans 15 minutes.', 429);

  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Choisissez votre nom, saisissez votre e-mail de l’école et votre mot de passe.', 400);
  const { membreId, email, motDePasseDemarrage, motDePasse } = r.data;
  if (!verifierMotDePasse(motDePasseDemarrage)) { noterEchecConnexion(cleIp); journaliser(req, 'activation_echec', '', 'anonyme'); return erreur('Mot de passe de démarrage incorrect.', 401); }

  const membre = listerMembresSansCompte().find(m => m.id === membreId);
  if (!membre) return erreur('Ce membre n’existe pas ou a déjà un compte.', 409);
  const roleAcces = roleAccesPourMembre(membre.nom, membre.role);
  if (!roleAcces) return erreur('Ce membre n’a pas droit à un compte d’administration.', 403);
  if (!emailBureauValide(email)) return erreur('Utilisez votre adresse e-mail de l’école (se terminant par isga.ma).', 400);
  const attendu = EMAILS_ATTENDUS[roleAcces];
  if (attendu && email !== attendu) { noterEchecConnexion(cleIp); journaliser(req, 'activation_echec', '', 'anonyme'); return erreur('Cette adresse ne correspond pas à celle prévue pour ce compte.', 403); }
  const probleme = verifierPolitique(motDePasse, [membre.nom, email]);
  if (probleme) return erreur(probleme, 400);
  if (emailCompteUtilise(email)) return erreur('Cette adresse e-mail est déjà utilisée par un autre compte.', 409);

  const { sel, empreinte } = await creerEmpreinteMotDePasse(motDePasse);
  try {
    const id = creerCompteAdmin(membreId, membre.nom.trim(), email, sel, empreinte, roleAcces);
    journaliser(req, 'compte_active', id, id);
    const res = reponse({ ok: true }, 201);
    res.cookies.set(COOKIE_SESSION, creerJeton(id), optionsCookie());
    return res;
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return erreur('Ce membre ou cette adresse e-mail a déjà un compte.', 409);
    throw e;
  }
}

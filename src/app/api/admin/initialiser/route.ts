import { NextRequest } from 'next/server';
import { z } from 'zod';
import { adminConfigure, creerEmpreinteMotDePasse, creerJeton, COOKIE_SESSION, optionsCookie, verifierMotDePasse } from '@/lib/auth';
import { creerPremierCompteAdmin, compterComptesAdmin, listerEquipe } from '@/lib/db';
import { erreur, journaliser, lireJson, origineOk, reponse } from '@/lib/api';
import { ipDe, limiter } from '@/lib/limite';
import { emailBureauValide, estEncadrant } from '@/lib/data';
import { verifierPolitique } from '@/lib/mdp';

const schema = z.object({
  membreId: z.string().uuid(),
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  motDePasseDemarrage: z.string().min(1).max(256),
  motDePasse: z.string().min(14).max(128)
});

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!adminConfigure()) return erreur('L’administration n’est pas configurée.', 503);
  if (compterComptesAdmin() > 0) return erreur('Le premier compte a déjà été créé. Connectez-vous avec votre identifiant personnel.', 409);

  const cle = `initialisation:${ipDe(req)}`;
  const limite = limiter(cle, 5, 15 * 60 * 1000);
  if (!limite.ok) return erreur(`Trop de tentatives. Réessayez dans ${Math.ceil(limite.secondes / 60)} minute(s).`, 429);

  const resultat = schema.safeParse(await lireJson(req));
  if (!resultat.success) return erreur('Choisissez un membre, saisissez l’e-mail associé et un mot de passe personnel d’au moins 14 caractères.', 400);
  const { membreId, email, motDePasseDemarrage, motDePasse } = resultat.data;
  if (!verifierMotDePasse(motDePasseDemarrage)) { journaliser(req, 'initialisation_echec', '', 'anonyme'); return erreur('Mot de passe de démarrage incorrect.', 401); }
  const membre = listerEquipe().find(m => m.id === membreId);
  if (!membre?.nom.trim()) return erreur('Membre du bureau introuvable ou sans nom complet.', 404);
  if (!estEncadrant(membre.role)) return erreur('Le premier compte doit être celui de l’encadrant. Les autres membres activent ensuite leur compte.', 403);
  if (!emailBureauValide(email)) return erreur('Utilisez votre adresse e-mail de l’école (se terminant par isga.ma).', 400);
  const probleme = verifierPolitique(motDePasse, [membre.nom, email]);
  if (probleme) return erreur(probleme, 400);

  const { sel, empreinte } = await creerEmpreinteMotDePasse(motDePasse);
  try {
    const id = creerPremierCompteAdmin(membreId, membre.nom.trim(), email, sel, empreinte, 'encadrant');
    if (!id) return erreur('Un premier compte vient d’être créé. Connectez-vous avec cet identifiant.', 409);
    journaliser(req, 'premier_compte_cree', id, id);
    const res = reponse({ ok: true });
    res.cookies.set(COOKIE_SESSION, creerJeton(id), optionsCookie());
    return res;
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') return erreur('Cet identifiant ou cette adresse e-mail est déjà utilisé.', 409);
    throw e;
  }
}

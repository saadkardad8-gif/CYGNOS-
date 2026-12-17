import { NextRequest } from 'next/server';
import { z } from 'zod';
import { listerEvenements, listerRessources } from '@/lib/db';
import { DOMAINE_IDS, NIVEAUX } from '@/lib/data';
import { aujourdhuiMaroc } from '@/lib/dates';
import { construireBienvenue } from '@/lib/bienvenue';
import { courrielConfigure, envoyerBienvenue } from '@/lib/courriel';
import { exigerAdmin, journaliser, lireJson, erreur, reponse } from '@/lib/api';
import { limiter } from '@/lib/limite';

const schema = z.object({
  action: z.enum(['apercu', 'envoyer']),
  nom: z.string().trim().min(2, 'Indiquez le nom du nouveau membre.').max(80),
  email: z.string().trim().max(120).optional(),
  niveau: z.enum(NIVEAUX.map(n => n.id) as unknown as [string, ...string[]], { error: 'Niveau inconnu.' }),
  domaine: z.enum(DOMAINE_IDS).optional()
});

/** Message de bienvenue d'un nouveau membre, construit avec les prochains événements et les ressources du site.
 *  « apercu » ne fait que construire le texte ; « envoyer » l'adresse par e-mail (Brevo) si le service est configuré. */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  const r = schema.safeParse(await lireJson(req));
  if (!r.success) return erreur(r.error.issues[0]?.message ?? 'Données invalides.');
  const { action, nom, email, niveau, domaine } = r.data;
  const message = construireBienvenue({
    nom, niveau, domaine, aujourdhui: aujourdhuiMaroc(),
    evenements: listerEvenements(), ressources: listerRessources(),
    lienGroupe: process.env.WHATSAPP_GROUPE_URL
  });
  const configure = courrielConfigure();
  if (action === 'apercu') return reponse({ ...message, courriel: configure });

  if (!configure) return erreur('L’envoi d’e-mails n’est pas configuré sur ce site : copiez le message ou ouvrez-le dans Gmail.', 409);
  if (!email || !z.email().safeParse(email).success) return erreur('Indiquez une adresse e-mail valide.');
  if (!limiter('bienvenue:envoi', 30, 24 * 60 * 60 * 1000).ok) return erreur('Trop de messages de bienvenue aujourd’hui. Réessayez demain.', 429);
  const ok = await envoyerBienvenue(email, nom, message.sujet, message.texte);
  if (!ok) return erreur('Le message n’a pas pu être envoyé (limite par adresse ou service indisponible). Copiez-le ou ouvrez-le dans Gmail.', 502);
  journaliser(req, 'bienvenue_envoyee');
  return reponse({ ok: true });
}

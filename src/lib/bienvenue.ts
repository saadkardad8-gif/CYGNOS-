// Message de bienvenue d'un nouveau membre : généré à partir des événements et ressources publiés sur le site.
// Fonction pure (aucun accès à la base, ni au réseau) : le serveur lui passe les données, l'administration affiche le résultat.
import { INSTAGRAM_CLUB, SITE_URL, WHATSAPP_CLUB, nomDomaine } from './data';
import type { Evenement, Ressource } from './db';

const propre = (v: string, max: number) => v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const premierPrenom = (nom: string) => {
  const p = propre(nom, 80).split(' ')[0] ?? '';
  return p ? p.charAt(0).toLocaleUpperCase('fr-FR') + p.slice(1) : '';
};
const dateLongue = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const lienHttp = (u: string) => /^https?:\/\//i.test(u);

export type EntreeBienvenue = {
  nom: string;
  niveau: string;      // debutant | intermediaire | avance
  domaine?: string;    // un domaine du site, facultatif
  evenements: Pick<Evenement, 'titre' | 'type' | 'date' | 'lieu'>[];
  ressources: Pick<Ressource, 'titre' | 'url' | 'categorie' | 'niveau'>[];
  aujourdhui: string;  // AAAA-MM-JJ, heure du Maroc
  lienGroupe?: string; // lien d'invitation du groupe WhatsApp des membres, s'il existe
};

export function construireBienvenue(e: EntreeBienvenue): { sujet: string; texte: string } {
  const prenom = premierPrenom(e.nom);
  const prochain = e.evenements.filter(x => x.date && x.date >= e.aujourdhui).sort((a, b) => a.date.localeCompare(b.date))[0];
  const choisies = e.ressources.filter(r => lienHttp(r.url))
    .sort((a, b) => Number(b.niveau === e.niveau) - Number(a.niveau === e.niveau) || Number(b.categorie === e.domaine) - Number(a.categorie === e.domaine))
    .slice(0, 3);
  const whatsapp = e.lienGroupe && lienHttp(e.lienGroupe) ? e.lienGroupe : `https://wa.me/${WHATSAPP_CLUB}`;

  const lignes = [
    `Bonjour${prenom ? ' ' + prenom : ''},`, '',
    'Bonne nouvelle : le bureau a étudié votre candidature et vous faites désormais partie du club CYGNOS. Bienvenue !', '',
    'Pour bien démarrer :', '',
    `1. Restez en contact sur WhatsApp${e.lienGroupe ? ' (groupe des membres)' : ' (écrivez-nous pour être ajouté(e) au groupe des membres)'} :`, `   ${whatsapp}`, '',
    prochain
      ? `2. Le prochain rendez-vous : ${propre(prochain.titre, 120)} (${propre(prochain.type, 30)}), le ${dateLongue(prochain.date)}${prochain.lieu ? ', ' + propre(prochain.lieu, 80) : ''}.\n   Réservez votre place : ${SITE_URL}/#evenements`
      : `2. Les prochaines dates sont annoncées sur le site et sur WhatsApp : ${SITE_URL}/#evenements`,
    ''
  ];
  if (choisies.length) {
    lignes.push(`3. Pour commencer à votre rythme${e.domaine ? ` (${nomDomaine(e.domaine)})` : ''} :`);
    for (const r of choisies) lignes.push(`   - ${propre(r.titre, 80)} : ${r.url}`);
    lignes.push('');
  }
  lignes.push(
    `${choisies.length ? '4' : '3'}. Testez-vous sur la Cyber Arena : ${SITE_URL}/#arene`, '',
    `Le club est aussi sur Instagram : https://www.instagram.com/${INSTAGRAM_CLUB}/`, '',
    'Une question ? Répondez simplement à ce message.', '',
    'À très bientôt,', 'Le bureau du club CYGNOS'
  );
  return { sujet: 'Bienvenue au club CYGNOS !', texte: lignes.join('\n') };
}

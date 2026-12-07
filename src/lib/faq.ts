// Questions des futurs membres. Le même texte alimente la section visible et les données structurées (FAQPage).
import { CAMPUS, DOMAINES } from './data';

export type QuestionFaq = { id: string; q: string; r: string; lien?: { href: string; texte: string } };

// « Casablanca, Rabat, Marrakech et Fès » : la mention « Autre campus » du formulaire n'a pas sa place dans une phrase.
const campusCites = CAMPUS.filter(c => !/^autre/i.test(c));
const listeCampus = `${campusCites.slice(0, -1).join(', ')} et ${campusCites[campusCites.length - 1]}`;

export const FAQ: QuestionFaq[] = [
  { id: 'qui', q: 'Qui peut rejoindre CYGNOS ?',
    r: `Toute étudiante et tout étudiant de l’ISGA, quelle que soit son année d’études, sur tous les campus (${listeCampus}). Aucun prérequis n’est demandé.` },
  { id: 'niveau', q: 'Faut-il déjà connaître la cybersécurité ?',
    r: 'Non. Le club n’impose aucun niveau minimum : on peut partir de zéro ou venir avec déjà quelques CTF à son actif. Les ateliers sont progressifs, de la ligne de commande aux tests d’intrusion, et chacun avance à son rythme.' },
  { id: 'candidater', q: 'Comment envoyer ma candidature ?',
    r: 'Remplissez le formulaire de la section « Rejoindre » : nom, adresse e-mail, téléphone, campus, filière, année d’études, niveau, motivation et domaines qui vous intéressent. Cela prend moins de cinq minutes.',
    lien: { href: '#rejoindre', texte: 'Aller au formulaire' } },
  { id: 'apres', q: 'Que se passe-t-il après l’envoi ?',
    r: 'Le bureau du club examine votre dossier, puis vous répond par e-mail. Vérifiez donc votre adresse avant d’envoyer, et regardez aussi vos courriers indésirables.' },
  { id: 'activites', q: 'Que fait-on dans le club ?',
    r: 'Des ateliers pratiques, des conférences avec des professionnels, des défis CTF en équipe dans la Cyber Arena et des projets dans le Cyber Lab, un laboratoire isolé où l’on peut attaquer et défendre sans risque.',
    lien: { href: '#evenements', texte: 'Voir le programme' } },
  { id: 'domaines', q: 'Quels domaines étudie-t-on ?',
    r: `${DOMAINES.map(d => d.court).join(', ')}. Vous indiquez dans le formulaire ceux qui vous attirent, sans être obligé de vous y limiter.`,
    lien: { href: '#domaines', texte: 'Découvrir les domaines' } },
  { id: 'inscription', q: 'Comment m’inscrire à un atelier ?',
    r: 'Quand un événement ouvre ses inscriptions, un bouton « Je participe » apparaît dans la section « Au programme », avec le nombre de places restantes. Il suffit d’indiquer votre nom et votre adresse e-mail.',
    lien: { href: '#evenements', texte: 'Voir le programme' } },
  { id: 'regles', q: 'Quelles sont les règles du club ?',
    r: 'Notre charte est simple : on ne teste que ce que l’on est autorisé à tester, sur des machines et des réseaux autorisés, et on partage ce que l’on apprend.' },
  { id: 'dates', q: 'Comment connaître les dates des prochains événements ?',
    r: 'Elles sont publiées dans la section « Au programme » dès qu’elles sont confirmées. Tant qu’une date n’est pas annoncée, l’événement affiche « Date à confirmer » : revenez bientôt ou rejoignez le club pour être prévenu.',
    lien: { href: '#evenements', texte: 'Voir les événements' } },
  { id: 'donnees', q: 'Que devient mon dossier de candidature ?',
    r: 'Vos informations ne servent qu’à gérer les adhésions au club et sont stockées chiffrées. Les candidatures refusées sont supprimées automatiquement six mois après le refus.' },
  { id: 'autre', q: 'Ma question n’est pas dans la liste, que faire ?',
    r: 'Posez-la avec le formulaire sous cette liste : le bureau vous répond par e-mail.',
    lien: { href: '#faq-question', texte: 'Poser ma question' } }
];

/** Données structurées schema.org (FAQPage) : même contenu que la section visible. */
export const faqStructuree = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(({ q, r }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } }))
});

// Questions des futurs membres. Le même texte alimente la section visible et les données structurées (FAQPage).
import { CAMPUS, DOMAINES } from './data';

export type QuestionFaq = { id: string; q: string; r: string; lien?: { href: string; texte: string } };

export const FAQ: QuestionFaq[] = [
  { id: 'qui', q: 'Qui peut rejoindre CYGNOS ?',
    r: `Toute étudiante et tout étudiant de l’ISGA, quelle que soit l’année d’études et quel que soit le campus (${CAMPUS.join(', ')}). Aucun prérequis n’est demandé.` },
  { id: 'niveau', q: 'Faut-il déjà connaître la cybersécurité ?',
    r: 'Non. Le club n’impose aucun niveau minimum : on peut partir de zéro comme participer déjà à des CTF. Les ateliers sont progressifs, de la ligne de commande aux tests d’intrusion, et chacun avance à son rythme.' },
  { id: 'candidater', q: 'Comment envoyer ma candidature ?',
    r: 'Remplissez le formulaire de la section « Rejoindre » : nom, adresse e-mail, téléphone, campus, filière, année d’études, niveau, motivation et domaines qui vous intéressent. Il prend moins de cinq minutes.',
    lien: { href: '#rejoindre', texte: 'Aller au formulaire' } },
  { id: 'apres', q: 'Que se passe-t-il après l’envoi ?',
    r: 'Le bureau du club examine votre dossier, puis vous répond par e-mail. Vérifiez donc que votre adresse est correcte avant d’envoyer, et regardez aussi vos courriers indésirables.' },
  { id: 'activites', q: 'Que fait-on dans le club ?',
    r: 'Des ateliers pratiques, des conférences avec des professionnels, des défis CTF en équipes dans la Cyber Arena et des projets dans le Cyber Lab, un laboratoire isolé où l’on peut attaquer et défendre sans risque.',
    lien: { href: '#evenements', texte: 'Voir le programme' } },
  { id: 'domaines', q: 'Quels domaines étudie-t-on ?',
    r: `${DOMAINES.map(d => d.court).join(', ')}. Vous indiquez ceux qui vous attirent dans le formulaire, sans obligation de vous limiter à eux.`,
    lien: { href: '#domaines', texte: 'Découvrir les domaines' } },
  { id: 'regles', q: 'Quelles sont les règles du club ?',
    r: 'Notre charte est simple : on ne teste que ce que l’on est autorisé à tester, sur des machines et des réseaux autorisés, et on partage ce que l’on apprend.' },
  { id: 'dates', q: 'Comment connaître les dates des prochains événements ?',
    r: 'Elles sont publiées dans la section « Au programme » dès qu’elles sont confirmées. Tant que la date n’est pas annoncée, l’événement affiche « Date à confirmer » : revenez bientôt ou rejoignez le club pour être prévenu.',
    lien: { href: '#evenements', texte: 'Voir les événements' } },
  { id: 'donnees', q: 'Que devient mon dossier de candidature ?',
    r: 'Vos informations ne sont utilisées que pour la gestion des adhésions au club. Les candidatures refusées sont supprimées automatiquement six mois après leur refus.' },
  { id: 'autre', q: 'Ma question n’est pas dans la liste',
    r: 'Écrivez-nous avec le formulaire de contact : le bureau répond par e-mail.',
    lien: { href: '#contact', texte: 'Nous écrire' } }
];

/** Données structurées schema.org (FAQPage) : même contenu que la section visible. */
export const faqStructuree = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(({ q, r }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } }))
});

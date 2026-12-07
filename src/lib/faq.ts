// Questions de départ de la FAQ. Le club n'écrit pas de réponse : chaque visiteur écrit la sienne dans un champ,
// et le bureau les lit dans l'administration (Question FAQ). Les questions se modifient dans l'administration.
export const QUESTION_CLUB_DEFAUT = 'Pourquoi voulez-vous rejoindre CYGNOS ?';

export const QUESTIONS_FAQ_DEFAUT = [
  QUESTION_CLUB_DEFAUT,
  'Qui peut rejoindre CYGNOS ?',
  'Faut-il déjà connaître la cybersécurité ?',
  'Que fait-on dans le club ?',
  'Quelles sont les règles du club ?',
  'Que devient mon dossier de candidature ?'
];

// Questions retirées du formulaire (trop nombreuses, ou doublon d'un autre champ). Retirées une seule fois des bases existantes.
export const QUESTIONS_FAQ_RETIREES = [
  'Comment envoyer ma candidature ?',
  'Que se passe-t-il après l’envoi ?',
  'Quels domaines étudie-t-on ?',
  'Comment m’inscrire à un atelier ?',
  'Comment connaître les dates des prochains événements ?'
];

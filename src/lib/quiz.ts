/** Quiz de sensibilisation : 10 questions sur le phishing et les mots de passe. `bonne` est l'index de la bonne réponse dans `choix`. */
export type QuestionQuiz = { sujet: 'Phishing' | 'Mots de passe'; question: string; choix: string[]; bonne: number; explication: string };

export const QUIZ: QuestionQuiz[] = [
  {
    sujet: 'Phishing',
    question: 'Un e-mail « de votre banque » annonce que votre compte sera bloqué dans 24 heures si vous ne cliquez pas sur un lien. Que faites-vous ?',
    choix: ['Je clique vite sur le lien pour éviter le blocage', 'Je n’utilise pas le lien : j’ouvre moi-même le site de ma banque ou je l’appelle', 'Je réponds à l’e-mail pour demander si c’est vrai', 'Je transfère l’e-mail à mes amis pour les prévenir'],
    bonne: 1,
    explication: 'Les arnaqueurs imitent les banques. Passez toujours par l’adresse que vous tapez vous-même ou par le numéro officiel, jamais par le lien du message.'
  },
  {
    sujet: 'Phishing',
    question: 'Quel signe doit vous faire douter d’un message ?',
    choix: ['Il vous demande d’agir très vite, sous peine de menace ou de perte', 'Il vous appelle par votre prénom', 'Il est bien écrit', 'Il ne contient aucune pièce jointe'],
    bonne: 0,
    explication: 'L’urgence et la peur sont l’arme principale du phishing : elles vous poussent à agir avant de réfléchir. Un message bien écrit ou personnalisé n’est pas une preuve de sérieux.'
  },
  {
    sujet: 'Phishing',
    question: 'Comment voir où mène vraiment un lien, avant de cliquer ?',
    choix: ['Je lis le texte du lien : il dit toujours la vérité', 'Je survole le lien avec la souris (ou j’appuie longuement sur mobile) pour lire l’adresse réelle', 'Je clique : on verra bien', 'Je regarde si le message a un joli logo'],
    bonne: 1,
    explication: 'Le texte visible d’un lien peut afficher une adresse et mener ailleurs. Survoler ou appuyer longtemps révèle la vraie destination.'
  },
  {
    sujet: 'Phishing',
    question: 'Dans l’adresse https://www.paypal.com.verification-compte.example/login, quel est le vrai site ?',
    choix: ['paypal.com', 'www.paypal.com', 'verification-compte.example', 'login'],
    bonne: 2,
    explication: 'Le vrai domaine se lit juste avant le premier « / », en partant de la droite : ici verification-compte.example. « paypal.com » n’est qu’un sous-domaine pour vous tromper.'
  },
  {
    sujet: 'Phishing',
    question: 'Un « collègue » vous écrit en urgence depuis une adresse inhabituelle : il faut acheter des cartes cadeaux et lui envoyer les codes. Que faites-vous ?',
    choix: ['J’achète : c’est urgent', 'Je réponds au même message pour confirmer', 'Je le contacte par un autre moyen (appel, en personne) avant toute chose', 'Je demande les codes à quelqu’un d’autre'],
    bonne: 2,
    explication: 'C’est une arnaque très courante. Vérifiez toujours une demande inhabituelle par un autre canal que celui qui vous l’a envoyée.'
  },
  {
    sujet: 'Mots de passe',
    question: 'Quel mot de passe est le plus robuste ?',
    choix: ['P@ssw0rd!', 'Saad2005', 'cheval-lampe-orage-tricot-41', 'azerty123'],
    bonne: 2,
    explication: 'La longueur compte plus que les symboles. Une phrase de passe de plusieurs mots sans lien entre eux est longue, facile à retenir et très difficile à deviner.'
  },
  {
    sujet: 'Mots de passe',
    question: 'Pourquoi est-il dangereux d’utiliser le même mot de passe partout ?',
    choix: ['Il s’use à force d’être utilisé', 'Si un seul site est piraté, les autres comptes tombent aussi', 'Les sites refusent les mots de passe en double', 'Ce n’est pas dangereux s’il est long'],
    bonne: 1,
    explication: 'Après une fuite de données, les pirates essaient le même couple e-mail + mot de passe sur d’autres services. Un mot de passe unique par compte limite les dégâts.'
  },
  {
    sujet: 'Mots de passe',
    question: 'À quoi sert la validation en deux étapes (2FA) ?',
    choix: ['À rendre la connexion plus lente', 'À protéger le compte même si le mot de passe est volé', 'À remplacer le mot de passe pour toujours', 'À prévenir les virus'],
    bonne: 1,
    explication: 'Un second élément (application d’authentification, clé de sécurité, code) bloque l’accès à quelqu’un qui connaît seulement le mot de passe.'
  },
  {
    sujet: 'Mots de passe',
    question: 'Pourquoi utiliser un gestionnaire de mots de passe ?',
    choix: ['Il crée et retient un mot de passe long et différent pour chaque compte', 'Il rend les mots de passe inutiles', 'Il envoie mes mots de passe à mes amis', 'Il remplace l’antivirus'],
    bonne: 0,
    explication: 'Vous retenez un seul mot de passe principal solide, et le gestionnaire s’occupe du reste. C’est plus sûr et plus pratique que de tout noter ou réutiliser.'
  },
  {
    sujet: 'Mots de passe',
    question: 'Vous recevez par SMS un code de connexion que vous n’avez pas demandé. Que faites-vous ?',
    choix: ['Je le donne à la personne qui me le réclame, elle dit être du support', 'Je ne le communique à personne et je change mon mot de passe', 'Je le publie pour demander conseil', 'Je l’ignore sans rien faire d’autre'],
    bonne: 1,
    explication: 'Quelqu’un essaie sûrement d’entrer dans votre compte. Ne donnez jamais un code reçu, même au « support », puis changez votre mot de passe et vérifiez vos connexions.'
  }
];

export const messageScore = (score: number, total: number) => {
  const part = score / total;
  if (part === 1) return 'Sans faute ! Vous repérez les pièges comme un pro.';
  if (part >= 0.8) return 'Très bien : vous avez de solides réflexes. Relisez les explications des questions manquées.';
  if (part >= 0.5) return 'Un bon début. Avec quelques réflexes de plus, les pièges deviendront évidents.';
  return 'Ces pièges trompent beaucoup de monde. Relisez les explications : les bons réflexes s’apprennent vite.';
};

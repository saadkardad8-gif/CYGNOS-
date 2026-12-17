/** Astuces de cybersécurité affichées à tour de rôle (une par jour). Courtes, vraies et applicables tout de suite. */
export const ASTUCES: { titre: string; texte: string }[] = [
  { titre: 'Un mot de passe long vaut mieux qu’un mot de passe compliqué', texte: 'Une phrase de quatre mots sans lien entre eux est plus difficile à deviner que « P@ssw0rd! », et bien plus facile à retenir.' },
  { titre: 'Un mot de passe par site', texte: 'Si un site se fait pirater, les mots de passe volés sont testés partout ailleurs. Un gestionnaire de mots de passe évite de tout retenir.' },
  { titre: 'Active la double authentification', texte: 'Même si ton mot de passe fuit, le second facteur bloque l’intrus. Préfère une application d’authentification aux SMS.' },
  { titre: 'Regarde l’adresse, pas le nom affiché', texte: 'Un e-mail de « ta banque » peut venir d’une adresse qui n’a rien à voir. Survole le lien avant de cliquer pour voir où il mène.' },
  { titre: 'Aucun service sérieux ne te demande ton mot de passe', texte: 'Ni ta banque, ni ton école, ni un « support technique ». Toute demande de mot de passe ou de code reçu par SMS est une arnaque.' },
  { titre: 'Mets à jour, surtout les petites mises à jour', texte: 'La plupart des attaques utilisent des failles déjà corrigées. Activer les mises à jour automatiques ferme la porte à bon compte.' },
  { titre: 'Méfie-toi du Wi-Fi public', texte: 'Sur un réseau ouvert, évite les opérations sensibles. Vérifie le cadenas du site (HTTPS) et utilise un VPN de confiance si possible.' },
  { titre: 'Sauvegarde selon la règle 3-2-1', texte: 'Trois copies de tes fichiers, sur deux supports différents, dont une hors de chez toi. Contre un rançongiciel, c’est la meilleure assurance.' },
  { titre: 'Verrouille ton écran', texte: 'Windows + L sur PC, ou un verrouillage automatique sur téléphone. Un appareil laissé ouvert 30 secondes suffit à un curieux.' },
  { titre: 'Le phishing joue sur l’urgence', texte: '« Ton compte sera supprimé dans 24 h ! » Un message qui te presse est fait pour t’empêcher de réfléchir. Respire, vérifie.' },
  { titre: 'Ne branche pas une clé USB inconnue', texte: 'Une clé trouvée par terre peut contenir un programme malveillant qui s’exécute dès qu’on la branche. Laisse-la où elle est.' },
  { titre: 'Chiffre ton téléphone et ton ordinateur', texte: 'Avec un code d’accès, le chiffrement protège tes données si l’appareil est perdu ou volé. Il est déjà intégré à la plupart des appareils.' },
  { titre: 'Vérifie si ton e-mail a fuité', texte: 'Le site Have I Been Pwned te dit si ton adresse apparaît dans une fuite de données connue. Si oui, change le mot de passe concerné.' },
  { titre: 'Pense à ce que tu publies', texte: 'Une photo avec un badge, un billet d’avion ou une façade de maison en dit long. Les pirates commencent souvent par les réseaux sociaux.' },
  { titre: 'Télécharge depuis les sources officielles', texte: 'Les logiciels « crackés » contiennent souvent des programmes cachés. Passe par le site de l’éditeur ou la boutique officielle.' },
  { titre: 'Lis les autorisations des applications', texte: 'Une lampe de poche qui demande l’accès à tes contacts et à ton micro, c’est suspect. N’accorde que ce qui est nécessaire.' },
  { titre: 'Les QR codes aussi peuvent piéger', texte: 'Un autocollant collé sur un vrai QR code peut t’envoyer vers un faux site. Regarde toujours l’adresse avant de te connecter.' },
  { titre: 'Change le mot de passe par défaut de ta box', texte: 'Le mot de passe écrit sous le routeur est connu de tous les modèles identiques. Choisis le tien, long et unique, pour le Wi-Fi comme pour l’administration.' },
  { titre: 'Un antivirus ne remplace pas la prudence', texte: 'Il attrape beaucoup de menaces connues, mais pas les arnaques qui te demandent de cliquer toi-même. Le réflexe vaut mieux que l’outil.' },
  { titre: 'Déconnecte-toi des ordinateurs partagés', texte: 'Dans une salle de classe ou un cybercafé, ferme tes sessions et vide l’historique, ou utilise la navigation privée.' },
  { titre: 'Un doute ? Appelle la personne', texte: 'Un message d’un ami qui demande de l’argent en urgence a peut-être été envoyé depuis un compte piraté. Vérifie par un autre moyen.' },
  { titre: 'Garde un œil sur les connexions inhabituelles', texte: 'La plupart des services montrent la liste de tes appareils connectés. Déconnecte ceux que tu ne reconnais pas.' },
  { titre: 'Les extensions du navigateur voient tout', texte: 'Une extension peut lire les pages que tu visites. Garde seulement celles dont tu as vraiment besoin, venant d’éditeurs connus.' },
  { titre: 'Le hacking éthique suit des règles', texte: 'On ne teste que ce qui nous appartient ou ce pour quoi on a une autorisation écrite. Sans accord, même une simple curiosité peut être un délit.' },
  { titre: 'Signale, ne transfère pas', texte: 'Reçu un e-mail de phishing ? Ne le fais pas suivre à tout le monde. Signale-le dans ta messagerie, puis supprime-le.' },
];

export type Astuce = { titre: string; texte: string };
/** Astuce du jour : change chaque jour à minuit (heure du Maroc), la même pour tous les visiteurs.
 *  Avec une série du mois (écrite par l'IA), la numérotation repart à 1 le jour où la série commence ; sans série, on utilise les astuces ci-dessus. */
export function astuceDuJour(aujourdhui: string, serie?: { debut: string; astuces: Astuce[] } | null) {
  const liste = serie?.astuces.length ? serie.astuces : ASTUCES;
  const jours = Math.floor(Date.parse(aujourdhui + 'T00:00:00Z') / 86400000);
  const depart = serie ? Math.floor(Date.parse(serie.debut + 'T00:00:00Z') / 86400000) : 0;
  const i = (((jours - depart) % liste.length) + liste.length) % liste.length;
  return { ...liste[i], numero: i + 1, total: liste.length };
}

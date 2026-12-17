# Base de données « CYGNOS Bastion »

**Nom :** `cygnos_bastion` (fichier `data/cygnos_bastion.db`). Un bastion est le point d'entrée durci d'un réseau : c'est l'idée de cette base, qui protège les données des candidats et garde la trace de tout ce qui se passe.

Moteur : SQLite (aucune installation). Version du schéma : 3.

## Tables

```
domaines ──────────┐
 (8 domaines)      │
                   ▼
candidatures ◄── candidature_domaines      equipe (le bureau) ◄── comptes_admin
 (chiffrées)       (liens N-N)               5 membres            (1 compte par membre)

evenements          journal_audit              echecs_connexion         meta
 (agenda)           (ajout seul, signé)        (blocage des attaques)   (nom, version)
```

| Table | Rôle |
|---|---|
| `equipe` | Le **bureau du club** : nom, rôle, ordre d'affichage. Contient Mehdi Boutaibi (Président), Lahcen Aitibourek (Encadrant), Zakariyaa Raoudi (Chef d'équipe CTF), Saad Kardad (Designer) et El Karmani Ismail (Membre). Modifiable depuis l'administration (onglet Équipe) ou par import CSV. |
| `comptes_admin` | Un accès personnel par membre du bureau. Le mot de passe est haché avec scrypt, jamais stocké en clair. Colonnes de sécurité : `role_acces` (president, encadrant, chef_ctf, membre), `version_session` (invalide les anciennes sessions), `totp_secret` (chiffré), `totp_actif`. |
| `codes_secours` | Codes de secours de la double authentification (8 par compte, à usage unique, conservés sous forme d'empreintes). |
| `actualites` | Actualités publiées sur le site (brouillon ou publiée). |
| `messages_contact` | Messages du formulaire de contact. Nom, e-mail, sujet et message sont **chiffrés**. |
| `ctf_defis` / `ctf_resolutions` | Défis CTF et résolutions saisies par le bureau ; le classement public en est déduit. |
| `ressources` | Liens utiles (cours, outils, plateformes) classés par domaine. |
| `candidatures` | Demandes d'adhésion. Nom, e-mail, téléphone et motivation sont **chiffrés**. |
| `newsletter` | Abonnés à la newsletter. L'e-mail est **chiffré**. Une inscription non confirmée est effacée au bout de 14 jours ; une désinscription supprime la ligne. |
| `inscriptions_evenement` | Inscriptions « Je participe » (`evenements.places` > 0 ouvre les inscriptions). Nom et e-mail **chiffrés**, un seul inscrit par adresse et par événement, effacées avec l'événement et 60 jours après sa date. `liste_attente` = 1 : la personne s'est inscrite alors que l'événement était complet ; elle passe inscrite (0), dans l'ordre d'arrivée, quand une place se libère ou que le nombre de places augmente. |
| `visites` | Compteur de visites du site : une ligne par jour (heure du Maroc) avec le nombre de visites. Aucune donnée personnelle ; alimente les graphiques du tableau de bord. |
| `faq_questions` | Questions du club posées dans le formulaire de candidature (modifiables en base). |
| `faq_reponses` | Réponses aux questions du club, liées à la candidature (`candidature_id`, supprimées avec elle) et lisibles dans Admin > Candidatures. Texte **chiffré**. Les anciennes réponses anonymes (sans candidature) sont effacées au bout de 180 jours. |
| `sondage_options`, `sondage_bulletins`, `sondage_votes` | Sondage « Quel atelier voulez-vous ? ». Aucun nom ni e-mail : un bulletin par navigateur, identifié par une empreinte à clé du cookie `cygnos_votant` (jamais l'adresse IP). Résultats visibles uniquement dans l'administration. |
| `domaines` | Les 8 domaines de la cybersécurité : hacking éthique, sécurité réseau, cryptographie, sécurité web, forensique, OSINT, rétro-ingénierie, gouvernance. |
| `candidature_domaines` | Relie chaque candidature aux domaines qui l'intéressent (un candidat peut en choisir plusieurs). |
| `evenements` | Ateliers, conférences, compétitions affichés sur le site. |
| `journal_audit` | Journal de sécurité : qui a fait quoi, et quand. |
| `echecs_connexion` | Échecs de connexion, pour bloquer les attaques par essais répétés. |
| `meta` | Nom de la base, version du schéma, origine de la migration. |

## Mesures de sécurité

| Menace | Protection |
|---|---|
| Vol du fichier de base | Nom, e-mail, téléphone et motivation chiffrés en **AES-256-GCM**. Le fichier seul ne révèle rien. Chaque donnée est liée à sa ligne et à sa colonne : un texte chiffré copié ailleurs est rejeté. |
| Doublons d'e-mail | Empreinte à clé (HMAC-SHA256) de l'e-mail : on détecte un doublon sans stocker l'e-mail en clair. |
| Mots de passe volés | Hachage scrypt avec sel propre à chaque compte. |
| Devinettes de mot de passe | Blocage conservé **sur disque** : 5 échecs par compte ou 10 par connexion en 15 minutes, même après un redémarrage. |
| Falsification des traces | `journal_audit` refuse toute modification ou suppression (déclencheurs SQL). Chaque ligne est signée (HMAC) et chaînée à la précédente : une ligne changée, retirée ou insérée à la main dans le fichier est détectée. |
| Fuite de vie privée dans le journal | Le journal ne contient que des identifiants techniques et une empreinte de l'adresse IP, jamais de nom, d'e-mail ni d'IP en clair. |
| Données incohérentes | Contraintes : statut limité à 4 valeurs, domaines vérifiés par clé étrangère, une candidature ne peut plus changer d'identité ni de date. |
| Récupération de données supprimées | `secure_delete` : les données effacées sont écrasées dans le fichier. |
| Injection SQL | Requêtes préparées uniquement, schéma non fiable désactivé (`trusted_schema = OFF`). |

Le journal enregistre : connexions réussies, refusées et bloquées, création et suppression de comptes, changements de statut des candidatures, suppressions, exports CSV, sauvegardes, modifications du bureau. Il s'affiche dans **Administration → Paramètres → Journal de sécurité**, avec le résultat de la vérification d'intégrité.

## Les clés (fichier `.env.local`)

| Variable | Usage |
|---|---|
| `DATA_KEY` | Clé de chiffrement des candidatures et de signature du journal. |
| `SESSION_SECRET` | Signature des sessions de connexion. |
| `ADMIN_PASSWORD` | Mot de passe de démarrage, utilisé une seule fois pour créer le premier compte. |
| `ADMIN_EMPREINTE_PRESIDENT`, `ADMIN_EMPREINTE_WEBMASTER` | Empreinte du mot de passe du président et du webmaster, calculée par chacun avec `npm run empreinte`. Le compte est créé automatiquement à la première connexion ; le mot de passe n'est jamais communiqué. |
| `ALERTE_TELEGRAM_TOKEN`, `ALERTE_TELEGRAM_CHAT` | Facultatif. Un bot Telegram qui prévient le webmaster : connexions admin, blocages, codes 2FA refusés, accès refusés, sauvegardes, suppressions. Aucun message ne contient d'adresse IP ni de donnée de candidature. |
| `ALERTE_WEBHOOK_URL` | Facultatif. Même chose avec un webhook Discord ou Slack. |
| `SITE_URL` | Facultatif. Adresse publique du site, par exemple `https://cygnos.isga.ma` une fois le nom de domaine acheté. Elle sert aussi aux clés d'accès : une clé d'accès est liée au nom de domaine et doit être recréée si le domaine change. |
| `WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_ID` | Facultatif, pour le développement local seulement (par exemple `http://localhost:3000`). Sinon les clés d'accès utilisent `SITE_URL`. |

> **Sauvegardez `DATA_KEY` à part** (gestionnaire de mots de passe, clé USB). Si elle est perdue, les candidatures sont **définitivement illisibles**. Ne la mettez jamais dans git, ni dans `.env.example`, ni dans un message.

## Commandes

```bash
npm run setup                    # crée ou complète .env.local (ne change rien si tout est présent)
npm run setup -- --renouveler    # renouvelle le mot de passe de démarrage et SESSION_SECRET (DATA_KEY conservée)
npm run db:verifier              # contrôle de santé : intégrité du fichier, chiffrement, journal
npm run equipe                   # remet à jour le bureau du club dans la base
```

## Rôles et double authentification

| Rôle | Accès |
|---|---|
| `president`, `encadrant` | Tout : candidatures, messages, comptes, équipe, paramètres, événements, actualités, newsletter, CTF, ressources. |
| `chef_ctf` | Événements, actualités, CTF, ressources. |
| `membre` | Son propre compte uniquement. |

Le rôle est relu en base à chaque requête (jamais pris dans le cookie). Le dernier administrateur ne peut être ni rétrogradé ni supprimé ; seul un président peut attribuer ou retirer le rôle président. Chaque compte peut activer une double authentification TOTP (application d'authentification) et dispose de codes de secours.

**Connexion et mots de passe.** On se connecte avec son **e-mail de l'école** (adresse en `isga.ma`, saisie par le membre lui-même) et un mot de passe que **le membre choisit seul**. Personne d'autre ne connaît ce mot de passe, et il n'est jamais généré ni stocké en clair. Règles imposées par le serveur : 14 caractères minimum ; au moins 3 types parmi minuscules, majuscules, chiffres, symboles (sauf phrase de passe de 24 caractères ou plus) ; pas de répétition (aaa), de suite (1234, abcd, azerty), de mot courant, du nom du club, ni de nom ou d'e-mail de la personne. Le formulaire affiche une jauge de solidité pendant la saisie.

**Création des comptes.** Le premier compte (encadrant) est créé à l'installation. Les comptes du président et du webmaster sont créés automatiquement à partir de leur empreinte (variables `ADMIN_EMPREINTE_PRESIDENT` et `ADMIN_EMPREINTE_WEBMASTER`, voir `npm run empreinte`). Il n'y a plus d'activation depuis la page `/admin`. Les autres comptes sont créés par un administrateur dans l'onglet Comptes.

## Migration depuis l'ancienne base

Au premier lancement, si `data/cygnos.db` existe, son contenu (bureau, événements, comptes, candidatures) est repris dans `cygnos_bastion.db` et les candidatures sont chiffrées au passage. L'ancien fichier n'est pas modifié : une fois la migration constatée, supprimez-le, car il contient les candidatures **en clair**.

Une base de version 2 est migrée automatiquement vers la version 3 au premier lancement : les comptes existants deviennent président, personne n'est bloqué.

## Limites à connaître

- Le chiffrement protège contre le vol du **fichier de base** seul. Si quelqu'un obtient aussi `.env.local`, il peut tout déchiffrer. Gardez les deux séparés.
- Le campus, la filière, l'année et le niveau ne sont pas chiffrés (ils servent aux statistiques).
- Pour protéger aussi le disque, activez BitLocker sur Windows.

## Clés d'accès (passkeys)

Dans « Mon compte », un membre qui a activé la double authentification peut ajouter une clé d'accès (empreinte, visage ou code PIN de son appareil, jusqu'à 10 par compte). Il se connecte ensuite avec le bouton « Se connecter avec une clé d'accès », sans mot de passe ni code : la clé prouve déjà les deux.

- Seule la clé **publique** est conservée (table `cles_acces`), avec un compteur de signatures qui détecte une clé clonée. La clé privée ne quitte jamais l'appareil.
- Ajouter ou supprimer une clé demande le mot de passe, pour qu'une session volée ne puisse pas installer de clé « porte dérobée ».
- La vérification de l'empreinte, du visage ou du PIN est obligatoire (`userVerification: required`). Les défis (table `defis_webauthn`) durent 5 minutes et ne servent qu'une fois.
- Le mot de passe et le code de double authentification restent la solution de secours.
- Quand un président ou l'encadrant réinitialise la double authentification d'un compte, ses clés d'accès sont supprimées aussi.
- Node 22 ou plus est requis (bibliothèque `@simplewebauthn/server`).

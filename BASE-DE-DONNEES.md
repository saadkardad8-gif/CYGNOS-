# Base de données « CYGNOS Bastion »

**Nom :** `cygnos_bastion` (fichier `data/cygnos_bastion.db`). Un bastion est le point d'entrée durci d'un réseau : c'est l'idée de cette base, qui protège les données des candidats et garde la trace de tout ce qui se passe.

Moteur : SQLite (aucune installation). Version du schéma : 2.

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
| `comptes_admin` | Un accès personnel par membre du bureau. Le mot de passe est haché avec scrypt, jamais stocké en clair. |
| `candidatures` | Demandes d'adhésion. Nom, e-mail, téléphone et motivation sont **chiffrés**. |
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

> **Sauvegardez `DATA_KEY` à part** (gestionnaire de mots de passe, clé USB). Si elle est perdue, les candidatures sont **définitivement illisibles**. Ne la mettez jamais dans git, ni dans `.env.example`, ni dans un message.

## Commandes

```bash
npm run setup                    # crée ou complète .env.local (ne change rien si tout est présent)
npm run setup -- --renouveler    # renouvelle le mot de passe de démarrage et SESSION_SECRET (DATA_KEY conservée)
npm run db:verifier              # contrôle de santé : intégrité du fichier, chiffrement, journal
npm run equipe                   # remet à jour le bureau du club dans la base
```

## Migration depuis l'ancienne base

Au premier lancement, si `data/cygnos.db` existe, son contenu (bureau, événements, comptes, candidatures) est repris dans `cygnos_bastion.db` et les candidatures sont chiffrées au passage. L'ancien fichier n'est pas modifié : une fois la migration constatée, supprimez-le, car il contient les candidatures **en clair**.

## Limites à connaître

- Le chiffrement protège contre le vol du **fichier de base** seul. Si quelqu'un obtient aussi `.env.local`, il peut tout déchiffrer. Gardez les deux séparés.
- Le campus, la filière, l'année et le niveau ne sont pas chiffrés (ils servent aux statistiques).
- Pour protéger aussi le disque, activez BitLocker sur Windows.

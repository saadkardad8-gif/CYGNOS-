# Site du club CYGNOS (ISGA)

Site web 100 % en français du club de cybersécurité CYGNOS, avec un vrai serveur :
les candidatures envoyées par les étudiants arrivent dans l'espace administration.

> **Base de données :** voir [BASE-DE-DONNEES.md](BASE-DE-DONNEES.md) (tables, chiffrement, journal de sécurité).

## Technologies
- **Next.js 15** (App Router) et **React 19**, en **TypeScript**
- **Bootstrap 5** (thème Sass personnalisé) et **React-Bootstrap** (barre de navigation, onglets, formulaires, fenêtres, notifications, tableaux)
- **SQLite** (better-sqlite3) pour les données : aucune base à installer
- **Zod** pour valider les formulaires, avec les mêmes messages en français côté navigateur et côté serveur

> jQuery n'est pas utilisé : dans une application React, Bootstrap s'utilise avec React-Bootstrap,
> et jQuery entrerait en conflit avec la gestion de l'affichage par React.

## Démarrage rapide
Prérequis : [Node.js](https://nodejs.org) version 18.18 ou plus récente.

```bash
npm install          # installe les dépendances (dont qrcode, pour la double authentification)
npm run setup        # crée .env.local (clés de sécurité, mot de passe de démarrage)
npm run dev          # lance le site sur http://localhost:3000
```

- Site public : http://localhost:3000
- Espace administration : http://localhost:3000/admin (adresse à saisir directement : il n'y a plus de lien public vers cette page)

Comptes du bureau : le premier compte (encadrant) se crée à la première visite de `/admin`. Les comptes du président et du webmaster sont créés à partir de leur empreinte (`npm run empreinte`, puis variables `ADMIN_EMPREINTE_PRESIDENT` et `ADMIN_EMPREINTE_WEBMASTER`). Chaque membre active la double authentification dans « Mon compte ».

Le mot de passe de démarrage est dans le fichier `.env.local` (variable `ADMIN_PASSWORD`, 10 caractères minimum).
Modifiez-le à votre guise, puis redémarrez le serveur.

## Mise en ligne
```bash
npm run build
npm start            # port 3000, ou PORT=8080 npm start
```
Il faut un hébergement qui exécute **Node.js** de façon continue (un VPS, un serveur de l'école, Render, Railway, Fly.io avec un volume persistant, etc.).
Un hébergement « serverless » comme Vercel ne convient pas avec SQLite, car le disque n'y est pas conservé.

À faire en ligne :
1. Servir le site en **HTTPS** (par exemple derrière Nginx ou Caddy).
2. Définir `ADMIN_PASSWORD` et `SESSION_SECRET` (chaîne aléatoire de 32 caractères ou plus : `openssl rand -hex 32`).
3. Sauvegarder régulièrement le dossier `data/` (fichier `cygnos.db`) ou utiliser le bouton « Télécharger une sauvegarde » de l'administration.

Si vous testez en HTTP simple (sans HTTPS) avec `npm start`, ajoutez `COOKIE_SECURE=false` dans `.env.local`, sinon la connexion administrateur échouera.

## Structure du projet
```
src/app/page.tsx            page d'accueil (assemble les sections)
src/app/admin/page.tsx      espace administration
src/app/api/…               routes API (candidatures, connexion, gestion)
src/components/             sections du site (Navbar, Heros, Domaines, JoinForm, …)
src/components/admin/       écrans de l'administration
src/lib/data.ts             textes réutilisables : campus, domaines, niveaux, défi CTF
src/lib/validation.ts       règles de validation et messages d'erreur en français
src/lib/db.ts               base SQLite
src/lib/auth.ts             session administrateur signée
src/styles/main.scss        thème Bootstrap et styles du club
public/images/              logos ISGA et CYGNOS
data/                       base de données (créée au premier lancement)
```

## Personnaliser
- **Événements et membres du bureau** : depuis l'espace administration (les exemples affichent « Date à confirmer » et « Nom à renseigner »).
- **Campus, années, niveaux, domaines** : `src/lib/data.ts`.
- **Couleurs** : variables en haut de `src/styles/main.scss` (`$lime`, `$nuit`, `$rouge`, …).
- **Défi de la Cyber Arena** : `DEFI_B64` et `DEFI_FLAG` dans `src/lib/data.ts`.

## Back-office
Rôles : président et encadrant (tout), chef CTF (événements, actualités, CTF, ressources), membre (son compte). Sections : candidatures, messages de contact, actualités, défis et classement CTF, ressources, événements, équipe, comptes, paramètres, journal. Double authentification TOTP avec codes de secours, fermeture des sessions, garde-fous sur le dernier administrateur.

## Sécurité en bref
- Mot de passe administrateur comparé en temps constant, session dans un cookie signé `HttpOnly` / `SameSite=Strict` (8 h).
- 5 tentatives de connexion par 15 minutes et 5 candidatures par heure et par adresse IP (limitation en mémoire).
- Validation de toutes les entrées côté serveur, requêtes SQL préparées, affichage échappé par React.
- Export CSV protégé contre l'injection de formules Excel.
- Les données personnelles des candidats sont stockées dans `data/cygnos.db` : protégez ce dossier et ne le publiez jamais.

## Détails ajoutés (décembre 2026)
- Écran de démarrage avec le loup (première visite de la session, sur l'accueil seulement ; désactivé si le mouvement réduit est demandé).
- Titre de l'accueil écrit lettre par lettre.
- Bandeau d'annonce : administration, onglet « Bandeau d'annonce » (droit « actualités »). Stocké dans la table `meta` (clé `annonce`).
- Boutons WhatsApp sur chaque actualité et événement : partager, ou écrire au club. Numéro : `WHATSAPP_CLUB` dans `src/lib/data.ts`.
- Page 404 « Accès refusé ».

## Effets visuels

Une pluie de code très discrète est active par défaut. Le bouton « Effets » de la barre du haut la coupe ; le choix est mémorisé dans le navigateur du visiteur (`localStorage`, clé `cygnos-effets`). La pluie s'arrête aussi si le visiteur a demandé moins d'animations, si l'onglet est caché, à l'impression, et elle n'apparaît pas dans l'administration. Fichiers : `PluieDeCode.tsx`, `BoutonEffets.tsx`, `CurseurCyber.tsx`.

## Petits détails (suite)

- **Titre d'onglet vivant** : `TitreOnglet.tsx`.
- **Statut du Cyber Lab** : `StatutLab.tsx`, horaires dans `HORAIRES_LAB` (`src/lib/data.ts`, heure du Maroc).
- **Barre de lecture, bouton retour en haut, message dans la console, code Konami** : `DetailsSite.tsx`. Code Konami : ↑ ↑ ↓ ↓ ← → ← → B A (Échap pour sortir du mode hacker).
- **Bouton « Copier »** à côté de l'e-mail dans la fiche d'un membre, et sélection de texte en vert.

## Défilement au ralenti

`DefilementDoux.tsx` : un clic sur un lien d'ancre (menu, pied de page, boutons) fait défiler la page lentement (1,2 à 2,6 s selon la distance, départ et arrivée très doux), puis le titre de la section se pose et un trait vert se dessine. Pour changer la vitesse, modifier `duree` dans ce fichier. Désactivé si le visiteur a demandé moins d'animations ; la molette, le toucher ou le clavier interrompent le défilement.

## Effets et appareils « moins d'animations »

Un appareil réglé sur « réduire les animations » (fréquent sur téléphone, ou Windows avec les effets coupés) reçoit les effets coupés par défaut. Un message l'explique une fois, et le bouton « Effets » les active : ce choix est mémorisé (`cygnos-effets` = `on`) et prime sur le réglage de l'appareil. L'état se lit sur `<html data-effets="on|off">`.

## Autres détails

- **Astuce cyber du jour** : `AstuceDuJour.tsx`, textes dans `src/lib/astuces.ts` (une astuce par jour, la même pour tous, changement à minuit heure du Maroc). Ajouter une astuce = ajouter une ligne au tableau.
- **Décompte des événements** (« Dans 5 jours », « Demain », « Terminé ») dans `Evenements.tsx`.
- **Numéro de version** en bas de page (fourni par Railway) pour vérifier les mises à jour.

## Micro-détails

- **Salutation** dans le terminal de l'accueil (selon l'heure du visiteur), **yeux du loup** qui s'embrasent au survol du logo, **effet d'appui** sur les boutons, **flèche ↗** sur les liens qui ouvrent un autre site (styles « Micro-détails » de `main.scss`).

## Partager en story

`PartagerStory.tsx` (pied de page) crée dans le navigateur une image 1080 × 1920 (loup, nom du club, adresse du site, compte Instagram `INSTAGRAM_CLUB` dans `src/lib/data.ts`). Sur téléphone, elle s'ouvre dans la feuille de partage (Instagram › Story) ; sur ordinateur, elle est enregistrée. Un lien « Instagram » mène au profil.

## Message de bienvenue

Administration → Candidatures → « Accueillir un nouveau membre » : le bureau saisit le nom et l'e-mail lus dans le fichier TXT du candidat, choisit son niveau (et un domaine), et le site compose le message : WhatsApp, prochain événement à venir, trois ressources adaptées, Cyber Arena, Instagram. On peut le **copier**, l'**ouvrir dans Gmail**, ou l'**envoyer depuis le site** si `BREVO_API_KEY` et `COURRIEL_EXPEDITEUR` sont définies (30 envois par jour au plus, journalisés). Variable facultative `WHATSAPP_GROUPE_URL` : lien d'invitation du groupe des membres (sinon le message renvoie vers le numéro du club).

## Hébergement gratuit sur Oracle Cloud

Le dossier `deploy/oracle/` contient le script d'installation, HTTPS automatique (Caddy), la sauvegarde nocturne et le guide pas à pas (`deploy/oracle/LISEZMOI.md`). Administration → Paramètres → « Télécharger le fichier de la base (.db) » sert à déménager le site sans perdre les candidatures (même `DATA_KEY` obligatoire).

## Assistant IA et astuces écrites par l'IA

Les deux fonctions utilisent une IA. Elles s'activent avec **une seule variable** (onglet Variables de l'hébergeur) : soit `GEMINI_API_KEY` (clé **gratuite** créée sur aistudio.google.com/apikey ; limites d'usage, et Google peut utiliser les échanges pour améliorer ses produits), soit `ANTHROPIC_API_KEY` (clé payante créée sur console.anthropic.com, utilisée en priorité si les deux existent). Sans clé, la bulle d'assistant n'apparaît pas et les astuces restent celles écrites à la main : rien d'autre ne change.

- **Assistant** (bulle en bas à droite) : agent Claude qui répond sur le club et la cybersécurité. Il peut consulter, en lecture seule, les événements, actualités et ressources publiés. Il ne voit ni candidatures, ni messages, ni comptes, et ne peut rien écrire ni envoyer. Il ne donne jamais les drapeaux CTF. Les conversations restent dans l'onglet du visiteur et ne sont pas enregistrées sur le serveur.
- **Limites (anti-abus et coût)** : 12 messages / 10 min et 60 / jour par visiteur, 400 / jour pour tout le site (`ASSISTANT_MAX_JOUR`). Message de 500 caractères au plus.
- **Astuces** : une par jour. Toutes les 4 semaines, l'IA écrit 28 nouvelles astuces (stockées dans la table `meta`, clé `astuces_serie`) ; la série est vérifiée (28 uniques, sans lien) avant d'être utilisée. En cas d'échec, la série actuelle continue, puis les 25 astuces de `src/lib/astuces.ts`.
- Variables facultatives : `ANTHROPIC_MODEL` (assistant, défaut `claude-haiku-5-5`), `ANTHROPIC_MODEL_ASTUCES` (défaut `claude-sonnet-5-5`), `GEMINI_MODEL` (défaut `gemini-2.5-flash-lite`), `GEMINI_MODEL_ASTUCES` (défaut `gemini-2.5-flash`), `ASSISTANT_IA=0` (coupe l'assistant), `ASTUCES_IA=0` (coupe la génération des astuces).
- Relis de temps en temps les astuces du mois : ce sont des textes générés.


## Version GitHub Pages (site statique, sans serveur)

`npm run build:pages` fabrique `out-pages/` : le site sans administration ni API. Les formulaires qui enregistrent sont remplacés par des liens WhatsApp ; l'assistant IA, le compteur de visites et les notifications sont retirés ; la candidature reste le fichier TXT.
- **Publication :** le workflow `.github/workflows/pages.yml` construit et publie le site à chaque envoi sur `main`, à la demande, et chaque nuit (pour changer l'astuce du jour). Réglage unique, dans GitHub : Settings → Pages → Source : **GitHub Actions** (dépôt public, ou offre payante).
- **Adresse :** `https://<compte>.github.io/CYGNOS-/` (variables `PAGES_BASE` et `PAGES_SITE` pour la changer).
- **Contenus :** événements, actualités, équipe et ressources viennent de `contenu-pages/vitrine.json`, copie de `/api/vitrine` du site complet. Pour les mettre à jour : ouvrir `/api/vitrine` sur le site complet, enregistrer le résultat dans ce fichier, puis envoyer sur `main`.

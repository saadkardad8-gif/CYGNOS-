# CYGNOS – Club de cybersécurité de l'ISGA

Site web 100 % en français du club de cybersécurité **CYGNOS** de l'Institut supérieur d'ingénierie et des affaires (ISGA).

> « Le monde numérique a besoin de défenseurs. »

Les étudiants découvrent le club, ses domaines et ses événements, puis envoient leur candidature. Les candidatures arrivent dans un espace d'administration protégé par mot de passe.

## Fonctionnalités

**Site public**
- Page d’accueil avec le loup CYGNOS en 3D (Three.js) qui suit le pointeur ; un clic sur le logo allume ou éteint ses yeux
- Sections : À propos, Nos domaines, Événements, Cyber Arena (mini-défi CTF), Cyber Lab (terminal simulé), Notre équipe
- Formulaire « Rejoindre CYGNOS » avec validation en français, côté navigateur et côté serveur
- Interface adaptée aux ordinateurs et aux téléphones

**Espace administration** (`/admin`)
- Connexion par mot de passe
- Tableau de bord et liste des candidatures (recherche, filtres, détail)
- Changement de statut : nouvelle, en cours, acceptée, refusée
- Export CSV et sauvegarde de la base
- Gestion des événements et de l'équipe affichés sur le site

## Technologies
- Next.js 15 (App Router), React 19, TypeScript
- Bootstrap 5 et React-Bootstrap (thème Sass personnalisé)
- Three.js pour le loup 3D
- SQLite pour les données
- Zod pour la validation des formulaires

## Installation

Prérequis : [Node.js](https://nodejs.org) (version LTS).

```bash
npm install
npm run setup    # crée .env.local et affiche le mot de passe administrateur
npm run dev      # http://localhost:3000
```

- Site public : http://localhost:3000
- Administration : http://localhost:3000/admin

Le mot de passe administrateur se trouve dans `.env.local` (variable `ADMIN_PASSWORD`).

## Mise en ligne

```bash
npm run build
npm start
```

Il faut un hébergement qui exécute Node.js en continu (VPS, serveur de l'école, Render, Railway…). Vercel ne convient pas, car la base SQLite est un fichier. Servez le site en HTTPS et définissez `ADMIN_PASSWORD` et `SESSION_SECRET` (32 caractères ou plus).

## Structure du projet

```
src/app/           pages et routes API
src/components/    sections du site et écrans d'administration
src/lib/           base de données, validation, authentification, textes
src/styles/        thème Bootstrap et styles du club
public/images/     logos
data/              base SQLite (non versionnée)
```

## Sécurité
- Cookie de session signé, `HttpOnly` et `SameSite=Strict`
- Limitation des tentatives de connexion et des candidatures
- Validation des entrées côté serveur et requêtes SQL préparées
- Export CSV protégé contre l'injection de formules

Les données personnelles des candidats sont dans `data/cygnos.db` : ce fichier ne doit jamais être publié.

## Auteur
Projet du club CYGNOS – ISGA.

## E-mails de confirmation (facultatif)

Quand quelqu'un envoie une candidature ou un message de contact, le site peut lui envoyer un accusé de réception. Sans configuration, il n'envoie rien.
Pour l'activer, créez un compte gratuit sur brevo.com, validez l'adresse d'expéditeur du club, créez une clé API (v3), puis ajoutez dans les variables de l'hébergeur :
`BREVO_API_KEY`, `COURRIEL_EXPEDITEUR` (adresse validée) et `COURRIEL_REPONSE` (adresse du bureau qui reçoit les réponses).
Plafonds : 100 e-mails par jour au total, 2 par jour vers une même adresse.

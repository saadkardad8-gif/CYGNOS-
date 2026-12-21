# Connexion ISGA : Next.js + backend PHP (PHPMailer)

La page `/connexion` du site Next.js (design inchangé) peut fonctionner de deux façons :

| Mode | Quand | Qui génère et envoie le code |
|---|---|---|
| **PHP (PHPMailer)** | `OTP_API_SECRET` est défini | le site PHP (`/api/send-otp.php`), par SMTP |
| Brevo (secours intégré) | `OTP_API_SECRET` absent, `BREVO_API_KEY` + `COURRIEL_EXPEDITEUR` définis | Next.js, par l'API HTTPS de Brevo |

Un seul mode est actif à la fois : le code est vérifié par le système qui l'a émis.

## Schéma

```
Navigateur ──(fetch, même origine)──► Next.js  /api/isga/code, /api/isga/verifier
                                          │  appel signé (HMAC-SHA256, valable 60 s), de serveur à serveur
                                          ▼
                                     Site PHP  /api/send-otp.php, /api/verify-otp.php
                                          │  PHPMailer + SMTP (Gmail) ; code haché dans SQL Server
                                          ▼
                                     e-mail @edu.isga.ma
```

Le navigateur ne parle jamais au site PHP : pas de CORS à ouvrir, pas de cookie PHP entre deux domaines, et l'adresse IP réelle du visiteur est transmise (signée) pour que les limites s'appliquent à chaque visiteur.

## Règles (identiques des deux côtés)

- Adresse acceptée : `prenom.nom@edu.isga.ma` uniquement.
- Code à 6 chiffres (`random_int`), stocké haché (`password_hash`), jamais renvoyé par l'API ni écrit dans un journal.
- Valable 5 minutes, usage unique, 5 essais maximum, 60 s entre deux envois, 3 codes par adresse et 10 par IP toutes les 15 minutes.
- Session Next.js : cookie signé `cygnos_isga`, HttpOnly, SameSite=Strict, Secure en production, 12 h.
- Les messages d'erreur sont explicites (adresse invalide, SMTP injoignable, code expiré ou incorrect, trop d'essais, attente de 60 s, backend PHP indisponible) et les codes HTTP cohérents (400, 401, 410, 422, 429, 502, 503).

## Mise en route

1. **Site PHP** (`C:\inetpub\cygnos`) : dans `.env`, régler le SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_FROM_NAME`) et ajouter `OTP_API_SECRET` (32 caractères minimum : `php -r "echo bin2hex(random_bytes(32));"`).
   Sur certains réseaux le port 587 est bloqué : utiliser `SMTP_PORT=465` et `SMTP_SECURE=ssl`.
2. **Next.js** : définir `OTP_API_SECRET` (même valeur) dans les variables Railway, et `PHP_SYNC_URL` si l'adresse du site PHP n'est pas celle du code (`src/lib/sync-php.ts`).
3. Lancer les deux : le site PHP (IIS, `http://localhost:8081`, accessible depuis Railway par le tunnel Cloudflare) et Next.js (`npm run dev` ou Railway).

## Tester

- Envoi SMTP seul, sans Next.js : `php bin\tester-smtp.php prenom.nom@edu.isga.ma` (affiche l'échange avec le serveur SMTP, identifiants masqués).
- Appel signé : un appel sans signature, avec une mauvaise signature ou vieux de plus de 60 s doit répondre `401` ; un `GET` doit répondre `405`.
- Bout en bout : ouvrir `/connexion`, saisir son adresse `@edu.isga.ma`, cliquer sur « Recevoir mon code », saisir le code reçu. Un e-mail n'est considéré comme envoyé que si le serveur SMTP l'a accepté : sinon le site affiche une erreur et le code est supprimé.

## Sécurité

- `OTP_API_SECRET` n'est jamais dans le dépôt (public) ni dans le navigateur ; le changer des deux côtés l'invalide aussitôt.
- Le fichier `.env` du site PHP est hors du dossier publié `wwwroot`.
- Si le site PHP est indisponible, Next.js répond « serveur d'envoi injoignable » et propose la connexion de secours.

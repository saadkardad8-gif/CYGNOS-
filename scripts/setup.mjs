// Prépare le fichier .env.local : génère une clé de session et un mot de passe administrateur aléatoires.
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

if (existsSync('.env.local')) {
  console.log('Le fichier .env.local existe déjà : rien n’a été modifié.');
  process.exit(0);
}
const motDePasse = randomBytes(9).toString('base64url');
const secret = randomBytes(32).toString('hex');
writeFileSync('.env.local', `ADMIN_PASSWORD=${motDePasse}\nSESSION_SECRET=${secret}\n`, { mode: 0o600 });
console.log('Fichier .env.local créé.');
console.log(`Mot de passe de l'espace administration : ${motDePasse}`);
console.log('Vous pouvez le modifier dans .env.local (10 caractères minimum).');

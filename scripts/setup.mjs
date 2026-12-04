// Prépare le fichier .env.local : clé de session, clé de chiffrement des données et mot de passe de démarrage.
//   npm run setup                       crée le fichier, ou ajoute seulement les valeurs qui manquent
//   npm run setup -- --renouveler       renouvelle le mot de passe de démarrage et la clé de session (DATA_KEY est conservée)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const renouveler = process.argv.includes('--renouveler');
const lignes = existsSync('.env.local') ? readFileSync('.env.local', 'utf8').split(/\r?\n/).filter(l => l.trim() !== '') : [];
const valeur = nom => lignes.find(l => l.startsWith(nom + '='))?.slice(nom.length + 1);
const definir = (nom, v) => {
  const i = lignes.findIndex(l => l.startsWith(nom + '='));
  if (i >= 0) lignes[i] = `${nom}=${v}`; else lignes.push(`${nom}=${v}`);
};

const notes = [];
let nouveauMotDePasse = null;
if (renouveler || !valeur('ADMIN_PASSWORD')) {
  nouveauMotDePasse = randomBytes(9).toString('base64url');
  definir('ADMIN_PASSWORD', nouveauMotDePasse);
  notes.push(renouveler ? 'Mot de passe de démarrage renouvelé.' : 'Mot de passe de démarrage créé.');
}
if (renouveler || (valeur('SESSION_SECRET') ?? '').length < 32) {
  definir('SESSION_SECRET', randomBytes(32).toString('hex'));
  notes.push(renouveler ? 'Clé de session renouvelée (les sessions ouvertes sont fermées).' : 'Clé de session créée.');
}
if (!/^[0-9a-f]{64}$/i.test(valeur('DATA_KEY') ?? '')) {
  definir('DATA_KEY', randomBytes(32).toString('hex'));
  notes.push('Clé de chiffrement des données (DATA_KEY) créée.');
}
if (!notes.length) {
  console.log('Le fichier .env.local est complet : rien n’a été modifié. (Pour renouveler les mots de passe : npm run setup -- --renouveler)');
  process.exit(0);
}
writeFileSync('.env.local', lignes.join('\n') + '\n', { mode: 0o600 });
notes.forEach(n => console.log('✔ ' + n));
if (nouveauMotDePasse) {
  console.log(`\nMot de passe de démarrage de l'espace administration : ${nouveauMotDePasse}`);
  console.log('Il sert uniquement à créer le premier compte personnel.');
}
console.log('\nIMPORTANT : sauvegardez DATA_KEY (fichier .env.local) dans un endroit sûr, séparé de la base.');
console.log('Sans cette clé, les candidatures chiffrées sont définitivement illisibles. Ne la publiez jamais.');
console.log('Redémarrez ensuite le site (npm run dev).');

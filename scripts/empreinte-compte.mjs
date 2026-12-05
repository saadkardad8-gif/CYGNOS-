// Calcule l'empreinte de VOTRE mot de passe d'administration, sans jamais l'afficher ni l'enregistrer.
// Utilisation : npm run empreinte   (ou : node empreinte-compte.mjs, ce fichier suffit, sans rien installer)
// Résultat : une ligne à envoyer au webmaster, qui la place dans la variable d'environnement de l'hébergement.
// L'empreinte ne permet pas de se connecter : seul le mot de passe le permet. Ne la publiez quand même pas.
import { randomBytes, scrypt } from 'node:crypto';
import { spawnSync } from 'node:child_process';

function saisieCachee(question) {
  return new Promise(resolve => {
    process.stdout.write(question);
    const entree = process.stdin;
    entree.setRawMode(true); entree.resume(); entree.setEncoding('utf8');
    let texte = '';
    const lire = morceau => {
      for (const c of morceau) {
        if (c === '\r' || c === '\n' || c === '\u0004') { entree.setRawMode(false); entree.pause(); entree.removeListener('data', lire); process.stdout.write('\n'); return resolve(texte); }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(1); }
        if (c === '\u007f' || c === '\b') texte = texte.slice(0, -1); else texte += c;
      }
    };
    entree.on('data', lire);
  });
}

const classes = m => [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter(r => r.test(m)).length;
function probleme(m) {
  if (m.length < 14) return `Au moins 14 caractères (actuellement ${m.length}).`;
  if (m.length > 128) return 'Au plus 128 caractères.';
  if (m !== m.trim()) return 'Pas d’espace au début ni à la fin.';
  if (m.length < 24 && classes(m) < 3) return 'Mélangez au moins 3 types : minuscules, majuscules, chiffres, symboles. Ou faites une phrase de passe de 24 caractères ou plus.';
  if (/(.)\1{2,}/u.test(m)) return 'Évitez de répéter le même caractère 3 fois de suite.';
  return null;
}

if (!process.stdin.isTTY) { console.error('Lancez ce script dans un terminal, pas dans un fichier ou un tube.'); process.exit(1); }
console.log('Choisissez le mot de passe personnel de votre compte d’administration CYGNOS.');
console.log('Il ne s’affichera pas pendant la saisie et ne sera enregistré nulle part.\n');
const mdp = await saisieCachee('Mot de passe : ');
const pb = probleme(mdp);
if (pb) { console.error('\nMot de passe refusé : ' + pb); process.exit(1); }
const confirmation = await saisieCachee('Confirmez le mot de passe : ');
if (mdp !== confirmation) { console.error('\nLes deux saisies ne sont pas identiques.'); process.exit(1); }

const sel = randomBytes(16).toString('hex');
const cle = await new Promise((ok, ko) => scrypt(mdp, sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? ko(e) : ok(k)));
console.log('\nVoici votre empreinte. Envoyez cette ligne au webmaster (pas votre mot de passe) :\n');
const ligne = `${sel}:${cle.toString('hex')}`;
console.log(`${ligne}\n`);
// Sous Windows, la ligne est aussi copiée dans le presse-papiers : plus besoin de la sélectionner à la souris (une sélection sur plusieurs lignes ajoute des retours à la ligne).
if (process.platform === 'win32') { try { if (spawnSync('clip', { input: ligne }).status === 0) console.log('La ligne a été copiée dans le presse-papiers : collez-la directement avec Ctrl+V.\n'); } catch { /* copie impossible : sélectionnez la ligne à la main */ } }
console.log('Retenez bien votre mot de passe : il ne peut pas être retrouvé à partir de l’empreinte.');

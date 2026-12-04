// Met à jour les membres du bureau sans toucher aux candidatures, événements ni comptes existants.
import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

const nouveau = resolve('./data/cygnos_bastion.db');
const chemin = resolve(process.env.DATABASE_PATH || (existsSync(nouveau) ? nouveau : './data/cygnos.db'));
if (!existsSync(chemin)) {
  console.log('Aucune base trouvée : lancez d’abord le site (npm run dev). Les noms seront alors créés automatiquement.');
  process.exit(0);
}
const bureau = [
  { nom: 'Mehdi Boutaibi', role: 'Président' },
  { nom: 'Lahcen Aitibourek', role: 'Encadrant' },
  { nom: 'Zakariyaa Raoudi', role: 'Chef d’équipe CTF' },
  { nom: 'Saad Kardad', role: 'Designer' },
  { nom: 'El Karmani Ismail', role: 'Membre' }
];
const db = new Database(chemin);
const cleNom = nom => nom.normalize('NFKC').trim().toLocaleLowerCase('fr').split(/\s+/).sort().join(' ');
const membresExistants = db.prepare('SELECT id, nom FROM equipe').all();
const comptesPresents = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'comptes_admin'").get();
const comptePourMembre = comptesPresents ? db.prepare('SELECT 1 FROM comptes_admin WHERE membre_id = ? LIMIT 1') : null;
const supprimerDoublon = db.prepare('DELETE FROM equipe WHERE id = ?');
db.transaction(() => {
  const modifier = db.prepare('UPDATE equipe SET nom = ?, role = ?, ordre = ? WHERE id = ?');
  const ajout = db.prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)');
  bureau.forEach((m, i) => {
    const correspondances = membresExistants.filter(x => cleNom(x.nom) === cleNom(m.nom));
    const actuel = correspondances.find(x => x.nom.trim() === m.nom) || correspondances[0];
    if (!actuel) {
      const id = randomUUID(); ajout.run(id, m.nom, m.role, i); membresExistants.push({ id, nom: m.nom });
      return;
    }
    modifier.run(m.nom, m.role, i, actuel.id);
    for (const doublon of correspondances) {
      if (doublon.id === actuel.id) continue;
      if (comptePourMembre?.get(doublon.id)) {
        console.warn(`Doublon conservé car un compte est associé : ${doublon.nom}.`);
      } else {
        supprimerDoublon.run(doublon.id);
      }
    }
  });
})();
console.log(`Bureau mis à jour : ${bureau.map(m => m.nom).join(', ')}.`);

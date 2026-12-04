// Met à jour le bureau du club dans une base DÉJÀ créée (candidatures et événements ne sont pas touchés).
// À lancer une seule fois : npm run equipe  (arrêtez le site avant, puis relancez-le).
import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

const chemin = resolve(process.env.DATABASE_PATH || './data/cygnos.db');
if (!existsSync(chemin)) {
  console.log('Aucune base trouvée : lancez d’abord le site (npm run dev). Les noms seront alors créés automatiquement.');
  process.exit(0);
}
const bureau = [
  { nom: 'Mehdi Boutaibi', role: 'Responsable de groupe' },
  { nom: 'Zakariyaa Raoudi', role: 'Chef d’équipe CTF' },
  { nom: 'Saad Kardad', role: 'Designer' }
];
const db = new Database(chemin);
db.transaction(() => {
  db.prepare('DELETE FROM equipe').run();
  const ajout = db.prepare('INSERT INTO equipe (id, nom, role, ordre) VALUES (?,?,?,?)');
  bureau.forEach((m, i) => ajout.run(randomUUID(), m.nom, m.role, i));
})();
console.log(`Bureau mis à jour : ${bureau.map(m => m.nom).join(', ')}.`);

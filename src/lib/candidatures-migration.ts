// Reprise unique des anciennes candidatures (celles reçues quand le formulaire écrivait dans la base) vers le fichier texte,
// puis suppression de la base. Ordre de sécurité : 1) copie dans le fichier, 2) relecture du fichier pour vérifier chaque candidature,
// 3) seulement ensuite suppression en base. À la moindre erreur, rien n'est supprimé et l'opération est retentée au prochain démarrage.
import type Database from 'better-sqlite3';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { cheminFichier, propre } from './candidatures-fichier';
import { dechiffrer } from './chiffrement';

type Ligne = { id: string; cree_le: string; statut: string; nom: string; email: string; telephone: string; campus: string; filiere: string; annee: string; niveau: string; motivation: string };

export function migrerCandidaturesVersFichier(db: Database.Database): void {
  try {
    if (db.prepare("SELECT 1 FROM meta WHERE cle = 'candidatures_vers_fichier'").get()) return;
    const lignes = db.prepare('SELECT id, cree_le, statut, nom, email, telephone, campus, filiere, annee, niveau, motivation FROM candidatures ORDER BY cree_le').all() as Ligne[];
    if (lignes.length) {
      const domaines = db.prepare('SELECT domaine_id AS d FROM candidature_domaines WHERE candidature_id = ? ORDER BY domaine_id');
      const reponses = db.prepare(`SELECT r.id, q.question FROM faq_reponses r JOIN faq_questions q ON q.id = r.question_id WHERE r.candidature_id = ? ORDER BY q.ordre, q.rowid`);
      const texte = db.prepare('SELECT texte FROM faq_reponses WHERE id = ?');
      const blocs = lignes.map(l => {
        const rep = (reponses.all(l.id) as { id: string; question: string }[])
          .map(r => `${propre(r.question).slice(0, 60)} = ${propre(dechiffrer((texte.get(r.id) as { texte: string }).texte, `faq_reponses.texte.${r.id}`))}`).join(' | ');
        return [
          '==== CANDIDATURE (reprise de l’ancienne base) ====',
          `Date : ${l.cree_le}`,
          `Statut : ${l.statut}`,
          `Nom : ${propre(dechiffrer(l.nom, `candidatures.nom.${l.id}`))}`,
          `E-mail : ${propre(dechiffrer(l.email, `candidatures.email.${l.id}`))}`,
          `Téléphone : ${propre(dechiffrer(l.telephone, `candidatures.telephone.${l.id}`))}`,
          `Campus : ${propre(l.campus)}`,
          `Filière : ${propre(l.filiere)}`,
          `Année : ${propre(l.annee)}`,
          `Niveau : ${propre(l.niveau)}`,
          `Domaines : ${(domaines.all(l.id) as { d: string }[]).map(x => propre(x.d)).join(', ')}`,
          `Motivation : ${propre(dechiffrer(l.motivation, `candidatures.motivation.${l.id}`))}`,
          `Réponses : ${rep}`,
          `Ancien identifiant : ${l.id}`,
          '', ''
        ].join('\n');
      });
      const chemin = cheminFichier();
      mkdirSync(dirname(chemin), { recursive: true, mode: 0o700 });
      const fd = openSync(chemin, 'a', 0o600);
      try { writeSync(fd, blocs.join('')); fsyncSync(fd); } finally { closeSync(fd); }
      const relu = existsSync(chemin) ? readFileSync(chemin, 'utf8') : '';
      if (!lignes.every(l => relu.includes(`Ancien identifiant : ${l.id}\n`))) throw new Error('vérification du fichier échouée : rien n’est supprimé');
      db.transaction(() => {
        db.prepare('DELETE FROM candidatures').run(); // supprime aussi les domaines et réponses liés (ON DELETE CASCADE)
        db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('candidatures_vers_fichier', ?)").run(new Date().toISOString());
      })();
      console.log(`[cygnos] ${lignes.length} ancienne(s) candidature(s) copiée(s) dans le fichier texte puis supprimée(s) de la base.`);
    } else {
      db.prepare("INSERT OR REPLACE INTO meta (cle, valeur) VALUES ('candidatures_vers_fichier', ?)").run(new Date().toISOString());
    }
  } catch (e) {
    console.error('[cygnos] reprise des candidatures vers le fichier texte impossible, rien n’a été supprimé :', (e as Error).message);
  }
}

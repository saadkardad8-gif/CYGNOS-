import Link from 'next/link';

export const metadata = { title: 'Accès refusé – CYGNOS', robots: { index: false } };

/** Page 404 : un faux terminal. Rien de réel n'est exécuté, ce sont des lignes de texte. */
export default function PageIntrouvable() {
  return (
    <main id="contenu" className="bo-log">
      <div className="carte page-404">
        <h1>Accès refusé</h1>
        <p className="page-404-sous">Ce dossier est protégé… ou il n’a jamais existé.</p>
        <pre className="terminal-404" aria-label="Terminal simulé">
{`$ cd /dossier-demande
bash: accès refusé : ce dossier est protégé
$ sudo cd /dossier-demande
[sudo] mot de passe pour intrus : ********
intrus n'est pas dans le fichier sudoers.
Cet incident sera signalé. (Non, on blague.)
$ erreur 404 : page introuvable_`}
        </pre>
        <p>Pas de panique : le loup garde la porte, mais il te laisse retourner à l’accueil.</p>
        <div className="d-flex gap-2 flex-wrap justify-content-center">
          <Link className="btn btn-primary btn-facette" href="/">Retour à l’accueil</Link>
          <Link className="btn btn-ligne" href="/#arene">Un petit défi pour te consoler</Link>
        </div>
      </div>
    </main>
  );
}

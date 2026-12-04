import Link from 'next/link';

export default function PageIntrouvable() {
  return (
    <main id="contenu" className="ad-log">
      <div className="carte">
        <h1>Page introuvable</h1>
        <p>Cette adresse n’existe pas ou a été déplacée.</p>
        <Link className="btn btn-primary btn-facette" href="/">Retour à l’accueil</Link>
      </div>
    </main>
  );
}

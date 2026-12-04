'use client';

export default function ErreurGlobale({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="contenu" className="bo-log">
      <div className="carte">
        <h1>Une erreur est survenue</h1>
        <p>La page n’a pas pu s’afficher. Réessayez dans un instant.</p>
        <button type="button" className="btn btn-primary btn-facette" onClick={reset}>Réessayer</button>
      </div>
    </main>
  );
}

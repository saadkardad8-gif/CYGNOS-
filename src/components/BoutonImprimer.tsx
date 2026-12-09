'use client';
export default function BoutonImprimer() {
  return <button type="button" className="btn btn-ligne btn-sm no-print" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>;
}

'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Container } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { estEncadrant } from '@/lib/data';

// La fenêtre (Modal de react-bootstrap) n'est téléchargée qu'au premier clic sur une carte.
const FicheMembre = dynamic(() => import('./FicheMembre'), { ssr: false });
const initiales = (nom: string) => nom ? nom.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() : 'C';

export default function Equipe({ equipe }: { equipe: Membre[] }) {
  const [choisi, setChoisi] = useState<Membre | null>(null);
  const [ouvert, setOuvert] = useState(false); // vrai dès la première ouverture : la fenêtre reste ensuite montée pour son animation de fermeture
  // L'encadrant n'est pas membre du bureau : il est présenté à part, sous le bureau.
  const encadrement = equipe.filter(m => estEncadrant(m.role));
  const bureau = equipe.filter(m => !estEncadrant(m.role));
  const carte = (m: Membre) => {
    const nom = m.nom.trim();
    return (
      <button type="button" className="membre membre-clic" key={m.id} onClick={() => { setChoisi(m); setOuvert(true); }} aria-haspopup="dialog"
        aria-label={`Voir la fiche de ${nom || 'ce membre'}, ${m.role}`}>
        <div className="avatar" aria-hidden="true">{initiales(nom)}</div>
        <div><h3 className={nom ? '' : 'nom-vide'}>{nom || 'Nom à renseigner'}</h3><p>{m.role}</p><span className="voir-fiche" aria-hidden="true">Voir la fiche</span></div>
      </button>
    );
  };
  return (
    <section className="sec fond" id="equipe" data-section="equipe" aria-labelledby="t-equipe">
      <Container>
        <div className="tete"><h2 className="h2" id="t-equipe">Le bureau du club</h2></div>
        <div className="equipe-grille">
          {bureau.length ? bureau.map(carte) : <div className="membre"><p>La composition du bureau sera bientôt publiée.</p></div>}
        </div>
        {encadrement.length > 0 && <>
          <h3 className="equipe-sous-titre" id="t-encadrement">Encadrement</h3>
          <div className="equipe-grille equipe-encadrement" role="group" aria-labelledby="t-encadrement">{encadrement.map(carte)}</div>
        </>}
      </Container>
      {ouvert && <FicheMembre membre={choisi} fermer={() => setChoisi(null)} />}
    </section>
  );
}

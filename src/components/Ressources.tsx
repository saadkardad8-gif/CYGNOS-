'use client';
import { useState } from 'react';
import { Container } from 'react-bootstrap';
import { DOMAINES, nomDomaine, nomNiveau } from '@/lib/data';
import type { Ressource } from '@/lib/db';

export default function Ressources({ ressources }: { ressources: Ressource[] }) {
  const [filtre, setFiltre] = useState('tous');
  const presents = DOMAINES.filter(d => ressources.some(r => r.categorie === d.id));
  const visibles = filtre === 'tous' ? ressources : ressources.filter(r => r.categorie === filtre);
  return (
    <section className="sec fond" id="ressources" data-section="ressources" aria-labelledby="t-ressources">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-ressources">Pour apprendre</h2>
          <p className="chapo">Des cours, des outils et des plateformes d’entraînement choisis par le bureau, pour progresser à votre rythme.</p>
        </div>
        {presents.length > 1 && <div className="evt-filtres" role="group" aria-label="Filtrer les ressources par domaine">
          {[{ id: 'tous', court: 'Tous' }, ...presents].map(d => <button key={d.id} type="button" className={`tag evt-filtre${filtre === d.id ? ' actif' : ''}`} aria-pressed={filtre === d.id} onClick={() => setFiltre(d.id)}>{d.court}</button>)}
        </div>}
        {visibles.length ? (
          <ul className="ressources" aria-live="polite">
            {visibles.map(r => (
              <li key={r.id}>
                <a href={r.url} target="_blank" rel="noopener noreferrer">
                  <span className="meta"><span className="tag">{r.type}</span><span className="niv">{nomNiveau(r.niveau)}</span></span>
                  <h3>{r.titre}</h3>
                  {r.description && <p>{r.description}</p>}
                  <small>{nomDomaine(r.categorie)}<span className="sr-only-cy"> (s’ouvre dans un nouvel onglet)</span></small>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="vide">Aucune ressource pour le moment.</p>}
      </Container>
    </section>
  );
}

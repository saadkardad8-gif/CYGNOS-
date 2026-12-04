'use client';

import { useState } from 'react';
import { Container } from 'react-bootstrap';
import type { Evenement } from '@/lib/db';

const dateFr = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export default function Evenements({ evenements }: { evenements: Evenement[] }) {
  const [filtre, setFiltre] = useState('Tous');
  const types = Array.from(new Set(evenements.map(e => e.type)));
  const visibles = filtre === 'Tous' ? evenements : evenements.filter(e => e.type === filtre);
  return (
    <section className="sec" id="evenements" data-section="evenements" aria-labelledby="t-evts">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-evts">Au programme</h2>
          <p className="chapo">Ateliers, conférences et compétitions ouverts aux membres du club.</p>
        </div>
        {types.length > 0 && <div className="evt-filtres" role="group" aria-label="Filtrer les événements par type">
          {['Tous', ...types].map(type => <button key={type} type="button" className={`tag evt-filtre${filtre === type ? ' actif' : ''}`} aria-pressed={filtre === type} onClick={() => setFiltre(type)}>{type}</button>)}
        </div>}
        <ul className="evts" aria-live="polite">
          {visibles.length ? visibles.map(e => {
            const d = e.date ? dateFr(e.date) : '';
            return (
              <li className="evt" key={e.id}>
                <div className={`evt-date${d ? '' : ' tbd'}`}>{d || 'Date à confirmer'}{e.lieu && <small>{e.lieu}</small>}</div>
                <div><h3>{e.titre}</h3>{e.description && <p>{e.description}</p>}</div>
                <span className="tag">{e.type}</span>
              </li>
            );
          }) : <li className="vide">Aucun événement n’est programmé pour le moment. Revenez bientôt ou rejoignez le club pour être prévenu.</li>}
        </ul>
      </Container>
    </section>
  );
}

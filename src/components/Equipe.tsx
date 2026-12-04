import { Container } from 'react-bootstrap';
import type { Membre } from '@/lib/db';

export default function Equipe({ equipe }: { equipe: Membre[] }) {
  return (
    <section className="sec fond" id="equipe" data-section="equipe" aria-labelledby="t-equipe">
      <Container>
        <div className="tete"><h2 className="h2" id="t-equipe">Le bureau du club</h2></div>
        <div className="equipe-grille">
          {equipe.length ? equipe.map(m => {
            const nom = m.nom.trim();
            const ini = nom ? nom.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() : 'C';
            return (
              <div className="membre" key={m.id}>
                <div className="avatar" aria-hidden="true">{ini}</div>
                <div><h3 className={nom ? '' : 'nom-vide'}>{nom || 'Nom à renseigner'}</h3><p>{m.role}</p></div>
              </div>
            );
          }) : <div className="membre"><p>La composition du bureau sera bientôt publiée.</p></div>}
        </div>
      </Container>
    </section>
  );
}

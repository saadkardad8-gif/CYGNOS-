import { Container } from 'react-bootstrap';
import { prochainMercredi } from '@/lib/rebours';

const dateFr = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Carte discrète sous le héros : jours restants avant le prochain mercredi, chaque semaine. */
export default function Rebours() {
  const { jours, date } = prochainMercredi();
  return (
    <section className="rebours" aria-label="Prochain mercredi">
      <Container>
        <div className="rebours-carte">
          <div className="rebours-chiffre" aria-hidden="true">
            <b>{jours}</b><span>{jours === 1 ? 'jour' : 'jours'}</span>
          </div>
          <div className="rebours-texte">
            <p className="rebours-titre">Prochain mercredi</p>
            <p className="rebours-detail">
              {jours === 0 ? 'C’est aujourd’hui, ' : `Dans ${jours} ${jours === 1 ? 'jour' : 'jours'}, le `}
              <time dateTime={date}>{dateFr(date)}</time>. Le décompte repart chaque mercredi.
            </p>
          </div>
          <a className="rebours-lien" href="#evenements">Voir le programme</a>
        </div>
      </Container>
    </section>
  );
}

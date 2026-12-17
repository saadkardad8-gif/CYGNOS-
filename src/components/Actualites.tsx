import { Container } from 'react-bootstrap';
import type { Actualite } from '@/lib/db';
import PartageWhatsApp from './PartageWhatsApp';

const dateFr = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };

export default function Actualites({ actualites }: { actualites: Actualite[] }) {
  return (
    <section className="sec" id="actualites" data-section="actualites" aria-labelledby="t-actus">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-actus">Dernières nouvelles du club</h2>
          <p className="chapo">Résultats de compétitions, nouveaux ateliers, annonces du bureau.</p>
        </div>
        {actualites.length ? (
          <div className="actus">
            {actualites.map(a => (
              <article className="actu" key={a.id}>
                <time dateTime={a.creeLe.slice(0, 10)}>{dateFr(a.creeLe)}</time>
                <h3>{a.titre}</h3>
                <p>{a.contenu}</p>
                <PartageWhatsApp titre={a.titre} resume={a.contenu} ancre="actualites" genre="actualité" />
              </article>
            ))}
          </div>
        ) : <p className="vide">Aucune actualité pour le moment. Revenez bientôt.</p>}
      </Container>
    </section>
  );
}

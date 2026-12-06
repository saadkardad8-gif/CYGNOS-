import { Container } from 'react-bootstrap';
import { joursRestants } from '@/lib/rebours';

const dateFr = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Carte discrète sous le héros. Sans date annoncée (ou date passée), elle reste à l’état « bientôt ». */
export default function Rebours({ date, titre }: { date: string; titre: string }) {
  const jours = joursRestants(date);
  const actif = jours !== null;
  const libelle = titre.trim() || 'Prochaine rencontre';
  return (
    <section className="rebours" aria-label="Prochaine rencontre du club">
      <Container>
        <div className={`rebours-carte${actif ? '' : ' vide'}`}>
          <div className="rebours-chiffre" aria-hidden="true">
            {actif ? <><b>{jours}</b><span>{jours === 1 ? 'jour' : 'jours'}</span></> : <><b>– –</b><span>jours</span></>}
          </div>
          <div className="rebours-texte">
            <p className="rebours-titre">{libelle}</p>
            {actif ? (
              <p className="rebours-detail">{jours === 0 ? 'C’est aujourd’hui. ' : `Dans ${jours} ${jours === 1 ? 'jour' : 'jours'}, `}<time dateTime={date}>{jours === 0 ? dateFr(date) : `le ${dateFr(date)}`}</time>.</p>
            ) : (
              <p className="rebours-detail">Date bientôt annoncée. Le bureau prépare le calendrier ; envoyez votre candidature pour être prévenu.</p>
            )}
          </div>
          <a className="rebours-lien" href={actif ? '#evenements' : '#rejoindre'}>{actif ? 'Voir le programme' : 'Rejoindre le club'}</a>
        </div>
      </Container>
    </section>
  );
}

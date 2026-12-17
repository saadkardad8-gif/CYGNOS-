import { Container } from 'react-bootstrap';
import { aujourdhuiMaroc } from '@/lib/dates';
import { astuceDuJour } from '@/lib/astuces';

/** Bandeau « Astuce cyber du jour » : une astuce différente chaque jour, sans base de données ni script côté navigateur. */
export default function AstuceDuJour() {
  const a = astuceDuJour(aujourdhuiMaroc());
  return (
    <aside className="astuce-jour" aria-labelledby="t-astuce">
      <Container>
        <p className="astuce-etiquette" id="t-astuce">Astuce cyber du jour <span>{a.numero}/{a.total}</span></p>
        <h3>{a.titre}</h3>
        <p>{a.texte}</p>
      </Container>
    </aside>
  );
}

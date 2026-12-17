import { Container } from 'react-bootstrap';
import { aujourdhuiMaroc } from '@/lib/dates';
import { astuceDuJour } from '@/lib/astuces';
import { lireSerieAstuces, renouvelerSerieAstuces, serieAExpire } from '@/lib/astuces-ia';

/** Bandeau « Astuce cyber du jour » : une astuce par jour. Toutes les 4 semaines, l'IA écrit une nouvelle série (si la clé API est configurée). */
export default function AstuceDuJour() {
  const jour = aujourdhuiMaroc();
  let serie = null;
  try {
    serie = lireSerieAstuces();
    if (serieAExpire(jour, serie)) void renouvelerSerieAstuces(jour); // en arrière-plan : la page n’attend pas l'IA
  } catch { /* base indisponible : astuces écrites à la main */ }
  const a = astuceDuJour(jour, serie);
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

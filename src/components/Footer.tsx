import Image from 'next/image';
import { Col, Container, Row } from 'react-bootstrap';
import PartagerStory from './PartagerStory';
import { INSTAGRAM_CLUB } from '@/lib/data';
import { MODE_PAGES } from '@/lib/pages';

export default function PiedDePage() {
  const annee = new Date().getFullYear();
  // Numéro de la version en ligne (Railway le fournit) : permet de vérifier qu'une mise à jour est bien arrivée.
  const version = (process.env.RAILWAY_GIT_COMMIT_SHA ?? '').slice(0, 7);
  return (
    <footer className="pied">
      <Container>
        <Row className="gx-lg-5 gy-5">
          <Col lg={5}>
            <div className="pied-logos">
              <span className="logo-cygnos">
                <Image src="/images/cygnos-loup-logo.webp" alt="" width={300} height={292} loading="eager" />
                <b>CYGNOS</b>
              </span>
            </div>
            <p>CYGNOS, le club de cybersécurité de l’Institut supérieur d’ingénierie et des affaires.</p>
            <ul className="pied-reperes" aria-label="Le club en bref">
              <li>Club d’étudiants</li>
              <li>Ateliers et CTF</li>
              <li>Éthique et légalité</li>
            </ul>
          </Col>
          <Col sm={6} lg={4}>
            <h3>Navigation</h3>
            <ul>
              {[['accueil', 'Accueil'], ['apropos', 'À propos'], ['domaines', 'Nos domaines'], ['evenements', 'Événements'], ['cyberlab', 'Cyber Lab'], ['equipe', 'Notre équipe'], ['rejoindre', 'Rejoindre CYGNOS']]
                .map(([id, n]) => <li key={id}><a href={`#${id}`}>{n}</a></li>)}
            </ul>
          </Col>
          <Col sm={6} lg={3}>
            <h3>Le club</h3>
            <ul>
              <li><a href="#actualites">Actualités</a></li>
              {!MODE_PAGES && <li><a href="/statut">Statut du club</a></li>}
              <li><a href="#arene">Cyber Arena</a></li>
              <li><a href="#ressources">Ressources pour apprendre</a></li>
              <li><a href="#rejoindre">Nous contacter</a></li>
              <li><a href="#cyberlab">Laboratoire de cybersécurité</a></li>
              <li><a href="#rejoindre">Envoyer ma candidature</a></li>
              {!MODE_PAGES && <li><a href="/admin" rel="nofollow">ESPACE ADMINISTRATION</a></li>}
            </ul>
          </Col>
        </Row>
        <div className="pied-bas">
          <span>© {annee} CYGNOS – Club de cybersécurité de l’ISGA. Tous droits réservés.</span>
          <nav className="pied-bas-liens" aria-label="Informations">
            <a href="#accueil">Retour en haut</a>
            <PartagerStory />
            <a href={`https://www.instagram.com/${INSTAGRAM_CLUB}/`} target="_blank" rel="noopener noreferrer">Instagram</a>
          </nav>
          <span className="pied-charte">Pratiquez la cybersécurité de façon éthique et légale.</span>
          {version && <span className="pied-version">Version {version}</span>}
        </div>
        </Container>
    </footer>
  );
}

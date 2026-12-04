import Image from 'next/image';
import { Col, Container, Row } from 'react-bootstrap';

export default function PiedDePage() {
  const annee = new Date().getFullYear();
  return (
    <footer className="pied">
      <Container>
        <Row className="gx-lg-5 gy-5">
          <Col lg={5}>
            <div className="pied-logos">
              <span className="logo-cygnos">
                <Image src="/images/cygnos-bouclier.png" alt="" width={300} height={292} loading="eager" />
                <b>CYGNOS</b>
              </span>
            </div>
            <p>CYGNOS, le club de cybersécurité de l’Institut supérieur d’ingénierie et des affaires.</p>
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
              <li><a href="#arene">Cyber Arena</a></li>
              <li><a href="#defis">Défis et classement</a></li>
              <li><a href="#ressources">Ressources pour apprendre</a></li>
              <li><a href="#contact">Nous contacter</a></li>
              <li><a href="#cyberlab">Laboratoire de cybersécurité</a></li>
              <li><a href="#rejoindre">Envoyer ma candidature</a></li>
              <li><a href="/admin">Administration</a></li>
            </ul>
          </Col>
        </Row>
        <div className="pied-bas"><span>© {annee} CYGNOS – Club de cybersécurité de l’ISGA. Tous droits réservés.</span><span>Pratiquez la cybersécurité de façon éthique et légale.</span></div>
      </Container>
    </footer>
  );
}

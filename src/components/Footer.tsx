import Image from 'next/image';
import { Col, Container, Row } from 'react-bootstrap';
import Newsletter from './Newsletter';

export default function PiedDePage() {
  const annee = new Date().getFullYear();
  return (
    <footer className="pied">
      <Container>
        <div className="pied-appel">
          <div>
            <h2>Défendre commence ici.</h2>
            <p>Rejoignez des étudiants qui s’entraînent, partagent et protègent. Aucun niveau minimum : on apprend ensemble.</p>
          </div>
          <div className="pied-appel-actions">
            <a className="btn btn-primary btn-facette" href="#rejoindre">Rejoindre CYGNOS</a>
            <a className="btn btn-ligne btn-facette" href="#contact">Nous écrire</a>
          </div>
        </div>
        <Newsletter />
        <Row className="gx-lg-5 gy-5">
          <Col lg={5}>
            <div className="pied-logos">
              <span className="logo-cygnos">
                <Image src="/images/cygnos-bouclier.png" alt="" width={300} height={292} loading="eager" />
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
              <li><a href="#arene">Cyber Arena</a></li>
              <li><a href="#ressources">Ressources pour apprendre</a></li>
              <li><a href="#faq">Questions fréquentes</a></li>
              <li><a href="#contact">Nous contacter</a></li>
              <li><a href="#cyberlab">Laboratoire de cybersécurité</a></li>
              <li><a href="#rejoindre">Envoyer ma candidature</a></li>
              <li><a href="/admin">Administration</a></li>
            </ul>
          </Col>
        </Row>
        <div className="pied-bas">
          <span>© {annee} CYGNOS – Club de cybersécurité de l’ISGA. Tous droits réservés.</span>
          <nav className="pied-bas-liens" aria-label="Informations">
            <a href="/.well-known/security.txt">Signaler une faille</a>
            <a href="#accueil">Retour en haut</a>
          </nav>
          <span className="pied-charte">Pratiquez la cybersécurité de façon éthique et légale.</span>
        </div>
        </Container>
    </footer>
  );
}

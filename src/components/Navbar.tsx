'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, Nav, NavDropdown, Navbar } from 'react-bootstrap';
import BoutonTheme from './BoutonTheme';
import BoutonEffets from './BoutonEffets';

const LIENS = [
  ['accueil', 'Accueil'], ['apropos', 'À propos'], ['domaines', 'Nos domaines'], ['evenements', 'Événements'], ['cyberlab', 'Cyber Lab'], ['equipe', 'Notre équipe']
] as const;
const PLUS = [['actualites', 'Actualités'], ['ressources', 'Ressources'], ['quiz', 'Quiz']] as const;

export default function BarreNavigation() {
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState('accueil');

  useEffect(() => {
    const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setActif((e.target as HTMLElement).dataset.section ?? ''); }), { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('[data-section]').forEach(s => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  return (
    <Navbar expand="xl" fixed="top" variant="dark" className="barre-haut" expanded={ouvert} onToggle={setOuvert} aria-label="Navigation principale">
      <Container>
        <div className="d-flex align-items-center">
          <a className="marque" href="#accueil" aria-label="CYGNOS – retour à l’accueil">
            <span className="marque-loup"><Image src="/images/cygnos-loup-logo.webp" alt="" width={300} height={292} priority /><Image className="marque-yeux" src="/images/cygnos-loup-yeux-braise.webp" alt="" width={160} height={156} /></span><span>CYGNOS</span>
          </a>
        </div>
        <div className="d-flex align-items-center gap-2 ms-auto order-xl-last d-xl-none">
          <Link href="/connexion" className="btn-isga" aria-label="Connexion ISGA"><span className="d-none d-sm-inline">Connexion ISGA</span><span className="d-sm-none">Connexion</span></Link>
          <BoutonEffets />
          <BoutonTheme />
          <Navbar.Toggle aria-controls="menu-principal" aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'} />
        </div>
        <Navbar.Collapse id="menu-principal" className="justify-content-end">
          <Nav onClick={() => setOuvert(false)}>
            {LIENS.map(([id, nom]) => <Nav.Link key={id} href={`#${id}`} className={actif === id ? 'actif' : ''}>{nom}</Nav.Link>)}
            <NavDropdown title="Plus" id="menu-plus" menuVariant="dark" className={PLUS.some(([id]) => id === actif) ? 'actif' : ''}>
              {PLUS.map(([id, nom]) => <NavDropdown.Item key={id} href={`#${id}`} active={actif === id}>{nom}</NavDropdown.Item>)}
            </NavDropdown>
            <Nav.Item className="nav-cta"><Nav.Link href="#rejoindre" className={actif === 'rejoindre' ? 'actif' : ''}>Rejoindre CYGNOS</Nav.Link></Nav.Item>
          </Nav>
          <Link href="/connexion" className="btn-isga d-none d-xl-inline-flex" aria-label="Connexion ISGA"><span>Connexion ISGA</span></Link>
          <BoutonEffets className="d-none d-xl-inline-flex" />
          <BoutonTheme className="d-none d-xl-inline-flex" />
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}

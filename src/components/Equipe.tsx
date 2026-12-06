'use client';
import { useState } from 'react';
import { Button, Container, Modal } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { separerNom } from '@/lib/membre';

const initiales = (nom: string) => nom ? nom.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() : 'C';

export default function Equipe({ equipe }: { equipe: Membre[] }) {
  const [choisi, setChoisi] = useState<Membre | null>(null);
  const nomChoisi = choisi?.nom.trim() ?? '';
  const identite = choisi ? separerNom(choisi.nom, choisi.prenom) : { prenom: '', nom: '' };
  return (
    <section className="sec fond" id="equipe" data-section="equipe" aria-labelledby="t-equipe">
      <Container>
        <div className="tete"><h2 className="h2" id="t-equipe">Le bureau du club</h2></div>
        <div className="equipe-grille">
          {equipe.length ? equipe.map(m => {
            const nom = m.nom.trim();
            return (
              <button type="button" className="membre membre-clic" key={m.id} onClick={() => setChoisi(m)} aria-haspopup="dialog"
                aria-label={`Voir la fiche de ${nom || 'ce membre'}, ${m.role}`}>
                <div className="avatar" aria-hidden="true">{initiales(nom)}</div>
                <div><h3 className={nom ? '' : 'nom-vide'}>{nom || 'Nom à renseigner'}</h3><p>{m.role}</p><span className="voir-fiche" aria-hidden="true">Voir la fiche</span></div>
              </button>
            );
          }) : <div className="membre"><p>La composition du bureau sera bientôt publiée.</p></div>}
        </div>
      </Container>
      <Modal show={!!choisi} onHide={() => setChoisi(null)} centered restoreFocus aria-labelledby="fiche-titre" contentClassName="fiche-membre">
        <Modal.Header closeButton closeLabel="Fermer"><Modal.Title id="fiche-titre" className="visually-hidden">{nomChoisi || 'Membre du bureau'}</Modal.Title></Modal.Header>
        {choisi && (
          <Modal.Body>
            <div className="fiche-tete">
              <div className="avatar" aria-hidden="true">{initiales(nomChoisi)}</div>
              <div><h3>{nomChoisi || 'Nom à renseigner'}</h3><p className="fiche-role">{choisi.role}</p></div>
            </div>
            <dl className="fiche-infos">
              <dt>Prénom</dt><dd>{identite.prenom || 'Non renseigné'}</dd>
              <dt>Nom</dt><dd>{identite.nom || 'Non renseigné'}</dd>
              <dt>Fonction</dt><dd>{choisi.role}</dd>
              {choisi.presentation && <><dt>Présentation</dt><dd>{choisi.presentation}</dd></>}
              <dt>E-mail</dt>
              <dd>{choisi.email ? <a href={`mailto:${choisi.email}`}>{choisi.email}</a> : <>Non renseigné. Utilisez le <a href="#contact" onClick={() => setChoisi(null)}>formulaire de contact</a>.</>}</dd>
            </dl>
            <div className="text-end"><Button variant="ligne" size="sm" onClick={() => setChoisi(null)}>Fermer</Button></div>
          </Modal.Body>
        )}
      </Modal>
    </section>
  );
}

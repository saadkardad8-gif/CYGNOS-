'use client';
import { Button, Modal } from 'react-bootstrap';

type Plateforme = 'ios' | 'android';

/** Guide d'installation de l'application (fenêtre). Fichier séparé : chargé seulement au premier clic. */
export default function GuideInstallation({ g, guide, setGuide }: { g: { titre: string; etapes: string[] } | null; guide: Plateforme | null; setGuide: (p: Plateforme | null) => void }) {
  return (
    <Modal show={!!g} onHide={() => setGuide(null)} centered restoreFocus>
      <Modal.Header closeButton closeLabel="Fermer"><Modal.Title>{g?.titre}</Modal.Title></Modal.Header>
      <Modal.Body>
        <ol className="app-mobile-etapes">{g?.etapes.map(e => <li key={e}>{e}</li>)}</ol>
        <p className="app-mobile-aide mb-0">CYGNOS n’est pas sur l’App Store ni sur Google Play : l’application s’installe depuis le navigateur, gratuitement, et s’ouvre ensuite en plein écran comme une application classique.</p>
      </Modal.Body>
      <Modal.Footer className="border-0">
        <Button variant="ligne" size="sm" onClick={() => setGuide(guide === 'ios' ? 'android' : 'ios')}>{guide === 'ios' ? 'Voir pour Android' : 'Voir pour iPhone'}</Button>
        <Button size="sm" className="btn-facette" onClick={() => setGuide(null)}>Fermer</Button>
      </Modal.Footer>
    </Modal>
  );
}

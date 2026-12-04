'use client';
import { Button, Modal } from 'react-bootstrap';

export default function ConfirmationModal({ ouvert, titre, message, libelle = 'Confirmer', onConfirmer, onAnnuler }:
  { ouvert: boolean; titre: string; message: string; libelle?: string; onConfirmer: () => void; onAnnuler: () => void }) {
  return (
    <Modal show={ouvert} onHide={onAnnuler} centered backdrop="static" restoreFocus>
      <Modal.Header closeButton closeLabel="Fermer"><Modal.Title>{titre}</Modal.Title></Modal.Header>
      <Modal.Body className="text-brume">{message}</Modal.Body>
      <Modal.Footer className="border-0">
        <Button variant="ligne" size="sm" onClick={onAnnuler}>Annuler</Button>
        <Button variant="danger" size="sm" className="btn-facette" onClick={onConfirmer}>{libelle}</Button>
      </Modal.Footer>
    </Modal>
  );
}

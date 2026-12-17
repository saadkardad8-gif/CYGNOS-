'use client';
import { Button, Modal } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { separerNom } from '@/lib/membre';
import { useToast } from './ToastProvider';

const initiales = (nom: string) => nom ? nom.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() : 'C';

/** Fiche d'un membre du bureau (fenêtre). Fichier séparé : chargé seulement quand on clique sur une carte. */
export default function FicheMembre({ membre: choisi, fermer }: { membre: Membre | null; fermer: () => void }) {
  const notifier = useToast();
  const copier = async (texte: string) => {
    try { await navigator.clipboard.writeText(texte); notifier('E-mail copié.'); } catch { notifier('Copie impossible : sélectionne l’adresse à la main.', 'alerte'); }
  };
  const nomChoisi = choisi?.nom.trim() ?? '';
  const identite = choisi ? separerNom(choisi.nom, choisi.prenom) : { prenom: '', nom: '' };
  return (
    <Modal show={!!choisi} onHide={fermer} centered restoreFocus aria-labelledby="fiche-titre" contentClassName="fiche-membre">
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
            <dd>{choisi.email ? <><a href={`mailto:${choisi.email}`}>{choisi.email}</a> <button type="button" className="btn-copier" onClick={() => copier(choisi.email ?? "")}>Copier</button></> : <>Non renseigné. Utilisez le <a href="#rejoindre" onClick={fermer}>formulaire</a>.</>}</dd>
          </dl>
          <div className="text-end"><Button variant="ligne" size="sm" onClick={fermer}>Fermer</Button></div>
        </Modal.Body>
      )}
    </Modal>
  );
}

'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Nav } from 'react-bootstrap';
import type { Candidature, Evenement, Membre } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import Tableau from './Tableau';
import Candidatures from './Candidatures';
import EvenementsAdmin from './EvenementsAdmin';
import EquipeAdmin from './EquipeAdmin';
import ComptesAdmin from './ComptesAdmin';
import Parametres from './Parametres';

const ONGLETS = [['tableau', 'Tableau de bord'], ['candidatures', 'Candidatures'], ['evenements', 'Événements'], ['equipe', 'Équipe'], ['comptes', 'Comptes bureau'], ['parametres', 'Paramètres']] as const;
type Onglet = (typeof ONGLETS)[number][0];

export default function AdminApp() {
  const routeur = useRouter();
  const notifier = useToast();
  const [onglet, setOnglet] = useState<Onglet>('tableau');
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [equipe, setEquipe] = useState<Membre[]>([]);
  const [chargement, setChargement] = useState(true);

  const recharger = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      appel<{ candidatures: Candidature[] }>('/api/admin/candidatures'),
      appel<{ evenements: Evenement[] }>('/api/admin/evenements'),
      appel<{ equipe: Membre[] }>('/api/admin/equipe')
    ]);
    if ([a, b, c].some(r => r.status === 401)) { routeur.refresh(); return; }
    if (a.ok) setCandidatures(a.data.candidatures);
    if (b.ok) setEvenements(b.data.evenements);
    if (c.ok) setEquipe(c.data.equipe);
    if (![a, b, c].every(r => r.ok)) notifier('Certaines données n’ont pas pu être chargées. Rechargez la page.', 'erreur');
    setChargement(false);
  }, [routeur, notifier]);

  useEffect(() => { recharger(); }, [recharger]);

  const deconnecter = async () => { await appel('/api/admin/deconnexion', 'POST'); notifier('Vous êtes déconnecté.'); routeur.refresh(); };
  const nouvelles = candidatures.filter(c => c.statut === 'nouvelle').length;

  return (
    <div className="admin">
      <header className="ad-top">
        <div className="d-flex align-items-center gap-3">
          <Image src="/images/cygnos-bouclier.png" alt="Logo CYGNOS" width={300} height={292} style={{ height: 40, width: 'auto' }} />
          <h1>Espace administration</h1>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link className="btn btn-ligne btn-sm" href="/">Voir le site</Link>
          <Button variant="ligne" size="sm" onClick={deconnecter}>Se déconnecter</Button>
        </div>
      </header>
      <div className="ad-corps">
        <Nav className="ad-nav flex-column" variant="pills" activeKey={onglet} onSelect={k => k && setOnglet(k as Onglet)} aria-label="Sections de l’administration">
          {ONGLETS.map(([id, nom]) => (
            <Nav.Item key={id}><Nav.Link as="button" type="button" eventKey={id}>{nom}{id === 'candidatures' && nouvelles > 0 && <Badge bg="danger" pill aria-label={`${nouvelles} nouvelles candidatures`}>{nouvelles}</Badge>}</Nav.Link></Nav.Item>
          ))}
        </Nav>
        <main id="contenu" className="ad-main">
          {chargement ? <p className="text-brume" role="status">Chargement des données…</p> : (
            <>
              {onglet === 'tableau' && <Tableau candidatures={candidatures} />}
              {onglet === 'candidatures' && <Candidatures candidatures={candidatures} recharger={recharger} />}
              {onglet === 'evenements' && <EvenementsAdmin evenements={evenements} recharger={recharger} />}
              {onglet === 'equipe' && <EquipeAdmin equipe={equipe} recharger={recharger} />}
              {onglet === 'comptes' && <ComptesAdmin equipe={equipe} />}
              {onglet === 'parametres' && <Parametres nombre={candidatures.length} recharger={recharger} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

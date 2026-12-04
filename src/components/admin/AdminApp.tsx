'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Nav } from 'react-bootstrap';
import type { Actualite, Candidature, Defi, Evenement, Membre, MessageContact, Ressource } from '@/lib/db';
import { appel } from '@/lib/client';
import { peut, type Moi, type Permission } from '@/lib/roles';
import { useToast } from '../ToastProvider';
import Tableau from './Tableau';
import Candidatures from './Candidatures';
import EvenementsAdmin from './EvenementsAdmin';
import EquipeAdmin from './EquipeAdmin';
import ComptesAdmin from './ComptesAdmin';
import Parametres from './Parametres';
import MonCompte from './MonCompte';
import ActualitesAdmin from './ActualitesAdmin';
import RessourcesAdmin from './RessourcesAdmin';
import MessagesAdmin from './MessagesAdmin';
import CtfAdmin from './CtfAdmin';

// [identifiant, libellé, droit nécessaire]. Le serveur revérifie chaque droit : masquer un onglet n'est qu'un confort.
const ONGLETS: readonly (readonly [string, string, Permission | null])[] = [
  ['tableau', 'Tableau de bord', null], ['candidatures', 'Candidatures', 'candidatures'], ['messages', 'Messages', 'messages'],
  ['evenements', 'Événements', 'evenements'], ['actualites', 'Actualités', 'actualites'], ['ctf', 'Défis CTF', 'ctf'], ['ressources', 'Ressources', 'ressources'],
  ['equipe', 'Équipe', 'equipe'], ['comptes', 'Comptes bureau', 'comptes'], ['parametres', 'Paramètres', 'parametres'], ['compte', 'Mon compte', null]
];

export default function AdminApp({ moiInitial }: { moiInitial: Moi }) {
  const routeur = useRouter();
  const notifier = useToast();
  const [onglet, setOnglet] = useState('tableau');
  const [moi, setMoi] = useState<Moi>(moiInitial);
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [equipe, setEquipe] = useState<Membre[]>([]);
  const [messages, setMessages] = useState<MessageContact[]>([]);
  const [actualites, setActualites] = useState<Actualite[]>([]);
  const [defis, setDefis] = useState<Defi[]>([]);
  const [ressources, setRessources] = useState<Ressource[]>([]);
  const [chargement, setChargement] = useState(true);

  const rechargerMoi = useCallback(async () => {
    const r = await appel<{ moi: Moi }>('/api/admin/moi');
    if (r.status === 401) { routeur.refresh(); return; }
    if (r.ok) setMoi(r.data.moi);
  }, [routeur]);

  const recharger = useCallback(async () => {
    const droit = (p: Permission) => peut(moi.roleAcces, p);
    const vide = Promise.resolve(null);
    const [a, b, c, d, e, f, g] = await Promise.all([
      droit('candidatures') ? appel<{ candidatures: Candidature[] }>('/api/admin/candidatures') : vide,
      droit('evenements') ? appel<{ evenements: Evenement[] }>('/api/admin/evenements') : vide,
      droit('equipe') ? appel<{ equipe: Membre[] }>('/api/admin/equipe') : vide,
      droit('messages') ? appel<{ messages: MessageContact[] }>('/api/admin/messages') : vide,
      droit('actualites') ? appel<{ actualites: Actualite[] }>('/api/admin/actualites') : vide,
      droit('ctf') ? appel<{ defis: Defi[] }>('/api/admin/ctf/defis') : vide,
      droit('ressources') ? appel<{ ressources: Ressource[] }>('/api/admin/ressources') : vide
    ]);
    const reponses = [a, b, c, d, e, f, g].filter((r): r is NonNullable<typeof r> => r !== null);
    if (reponses.some(r => r.status === 401)) { routeur.refresh(); return; }
    if (a?.ok) setCandidatures(a.data.candidatures);
    if (b?.ok) setEvenements(b.data.evenements);
    if (c?.ok) setEquipe(c.data.equipe);
    if (d?.ok) setMessages(d.data.messages);
    if (e?.ok) setActualites(e.data.actualites);
    if (f?.ok) setDefis(f.data.defis);
    if (g?.ok) setRessources(g.data.ressources);
    if (!reponses.every(r => r.ok)) notifier('Certaines données n’ont pas pu être chargées. Rechargez la page.', 'erreur');
    setChargement(false);
  }, [routeur, notifier, moi.roleAcces]);

  useEffect(() => { recharger(); }, [recharger]);

  const deconnecter = async () => { await appel('/api/admin/deconnexion', 'POST'); notifier('Vous êtes déconnecté.'); routeur.refresh(); };
  const nouvelles = candidatures.filter(c => c.statut === 'nouvelle').length;
  const nonLus = messages.filter(m => !m.lu).length;
  const visibles = ONGLETS.filter(([, , droit]) => !droit || peut(moi.roleAcces, droit));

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
        <Nav className="ad-nav flex-column" variant="pills" activeKey={onglet} onSelect={k => k && setOnglet(k)} aria-label="Sections de l’administration">
          {visibles.map(([id, nom]) => (
            <Nav.Item key={id}><Nav.Link as="button" type="button" eventKey={id}>{nom}
              {id === 'candidatures' && nouvelles > 0 && <Badge bg="danger" pill aria-label={`${nouvelles} nouvelles candidatures`}>{nouvelles}</Badge>}
              {id === 'messages' && nonLus > 0 && <Badge bg="danger" pill aria-label={`${nonLus} messages non lus`}>{nonLus}</Badge>}
            </Nav.Link></Nav.Item>
          ))}
        </Nav>
        <main id="contenu" className="ad-main">
          {chargement ? <p className="text-brume" role="status">Chargement des données…</p> : (
            <>
              {onglet === 'tableau' && (peut(moi.roleAcces, 'candidatures') ? <Tableau candidatures={candidatures} /> : <Accueil moi={moi} aller={setOnglet} />)}
              {onglet === 'candidatures' && <Candidatures candidatures={candidatures} recharger={recharger} />}
              {onglet === 'messages' && <MessagesAdmin messages={messages} recharger={recharger} />}
              {onglet === 'evenements' && <EvenementsAdmin evenements={evenements} recharger={recharger} />}
              {onglet === 'actualites' && <ActualitesAdmin actualites={actualites} recharger={recharger} />}
              {onglet === 'ctf' && <CtfAdmin defis={defis} recharger={recharger} />}
              {onglet === 'ressources' && <RessourcesAdmin ressources={ressources} recharger={recharger} />}
              {onglet === 'equipe' && <EquipeAdmin equipe={equipe} recharger={recharger} />}
              {onglet === 'comptes' && <ComptesAdmin equipe={equipe} moi={moi} />}
              {onglet === 'parametres' && <Parametres nombre={candidatures.length} recharger={recharger} />}
              {onglet === 'compte' && <MonCompte moi={moi} rechargerMoi={rechargerMoi} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/** Tableau de bord des rôles qui ne gèrent pas les candidatures : accès rapide à leurs sections. */
function Accueil({ moi, aller }: { moi: Moi; aller: (onglet: string) => void }) {
  const sections = ONGLETS.filter(([id, , droit]) => droit && id !== 'tableau' && peut(moi.roleAcces, droit));
  return <>
    <h2>Bonjour {moi.nom.split(' ')[0]}</h2>
    <p className="sous">Vous êtes connecté avec le rôle « {moi.roleLibelle} ».</p>
    {sections.length ? <div className="bloc" style={{ maxWidth: 640 }}>
      <h3>Vos sections</h3>
      <ul className="liste-gest mt-0">{sections.map(([id, nom]) => <li key={id}><b>{nom}</b><div className="act"><Button variant="ligne" size="sm" onClick={() => aller(id)}>Ouvrir</Button></div></li>)}</ul>
    </div> : <div className="bloc" style={{ maxWidth: 640 }}><p className="mb-3">Votre rôle permet de consulter ce tableau de bord. Pour gérer du contenu, demandez au président ou à l’encadrant de modifier votre rôle.</p>
      <Button variant="ligne" size="sm" onClick={() => aller('compte')}>Sécuriser mon compte</Button></div>}
  </>;
}

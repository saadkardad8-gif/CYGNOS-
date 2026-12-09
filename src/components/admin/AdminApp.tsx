'use client';
import BoutonTheme from '../BoutonTheme';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Nav } from 'react-bootstrap';
import type { Actualite, Candidature, Certificat, Defi, EvenementListe, Membre, MessageContact, Ressource, StatistiquesJour } from '@/lib/db';
import { appel } from '@/lib/client';
import { peut, type Moi, type Permission } from '@/lib/roles';
import { useToast } from '../ToastProvider';
import Tableau from './Tableau';
import Candidatures from './Candidatures';
import EvenementsAdmin from './EvenementsAdmin';
import Parametres from './Parametres';
import MonCompte from './MonCompte';
import ActualitesAdmin from './ActualitesAdmin';
import RessourcesAdmin from './RessourcesAdmin';
import CertificatsAdmin from './CertificatsAdmin';
import MessagesAdmin from './MessagesAdmin';
import CtfAdmin from './CtfAdmin';
import NewsletterAdmin from './NewsletterAdmin';
import SondageAdmin from './SondageAdmin';
import EquipeAdmin from './EquipeAdmin';

// [identifiant, libellé, droit nécessaire]. Le serveur revérifie chaque droit : masquer un onglet n'est qu'un confort.
const ONGLETS: readonly (readonly [string, string, Permission | null])[] = [
  ['tableau', 'Tableau de bord', null], ['candidatures', 'Candidatures', 'candidatures'], ['messages', 'Messages', 'messages'], ['newsletter', 'Newsletter', 'newsletter'],
  ['evenements', 'Événements', 'evenements'], ['sondage', 'Sondage', 'evenements'], ['equipe', 'Équipe', 'equipe'], ['actualites', 'Actualités', 'actualites'], ['ctf', 'Défis CTF', 'ctf'], ['ressources', 'Ressources', 'ressources'], ['certificats', 'Certificats', 'certificats'],
  ['parametres', 'Paramètres', 'parametres'], ['compte', 'Mon compte', null]
];

export default function AdminApp({ moiInitial }: { moiInitial: Moi }) {
  const routeur = useRouter();
  const notifier = useToast();
  const [onglet, setOnglet] = useState(moiInitial.deuxfaRequise ? 'compte' : 'tableau');
  const [moi, setMoi] = useState<Moi>(moiInitial);
  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [equipe, setEquipe] = useState<Membre[]>([]);
  const [evenements, setEvenements] = useState<EvenementListe[]>([]);
  const [messages, setMessages] = useState<MessageContact[]>([]);
  const [actualites, setActualites] = useState<Actualite[]>([]);
  const [defis, setDefis] = useState<Defi[]>([]);
  const [ressources, setRessources] = useState<Ressource[]>([]);
  const [certificats, setCertificats] = useState<Certificat[]>([]);
  const [stats, setStats] = useState<StatistiquesJour | null>(null);
  const [chargement, setChargement] = useState(true);
  const [intervalle, setIntervalle] = useState(30);   // secondes ; 0 = mise à jour automatique désactivée
  const [majLe, setMajLe] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  const rechargerMoi = useCallback(async () => {
    const r = await appel<{ moi: Moi }>('/api/admin/moi');
    if (r.status === 401) { routeur.refresh(); return; }
    if (r.ok) setMoi(r.data.moi);
  }, [routeur]);

  const recharger = useCallback(async (silencieux = false) => {
    if (moi.deuxfaRequise) { setChargement(false); return; } // rien à charger tant que la double authentification n'est pas activée
    const droit = (p: Permission) => peut(moi.roleAcces, p);
    const vide = Promise.resolve(null);
    const [a, b, c, d, e, f, g, h, i] = await Promise.all([
      droit('candidatures') ? appel<{ candidatures: Candidature[] }>('/api/admin/candidatures') : vide,
      droit('evenements') ? appel<{ evenements: EvenementListe[] }>('/api/admin/evenements') : vide,
      droit('equipe') ? appel<{ equipe: Membre[] }>('/api/admin/equipe') : vide,
      droit('messages') ? appel<{ messages: MessageContact[] }>('/api/admin/messages') : vide,
      droit('actualites') ? appel<{ actualites: Actualite[] }>('/api/admin/actualites') : vide,
      droit('ctf') ? appel<{ defis: Defi[] }>('/api/admin/ctf/defis') : vide,
      droit('ressources') ? appel<{ ressources: Ressource[] }>('/api/admin/ressources') : vide,
      appel<StatistiquesJour>('/api/admin/statistiques'),   // totaux par jour, sans donnée personnelle : ouvert à tous les comptes
      droit('certificats') ? appel<{ certificats: Certificat[] }>('/api/admin/certificats') : vide
    ]);
    const reponses = [a, b, c, d, e, f, g, h, i].filter((r): r is NonNullable<typeof r> => r !== null);
    if (reponses.some(r => r.status === 401)) { routeur.refresh(); return; }
    if (a?.ok) setCandidatures(a.data.candidatures);
    if (b?.ok) setEvenements(b.data.evenements);
    if (c?.ok) setEquipe(c.data.equipe);
    if (d?.ok) setMessages(d.data.messages);
    if (e?.ok) setActualites(e.data.actualites);
    if (f?.ok) setDefis(f.data.defis);
    if (g?.ok) setRessources(g.data.ressources);
    if (h?.ok) setStats(h.data);
    if (i?.ok) setCertificats(i.data.certificats);
    if (!reponses.every(r => r.ok) && !silencieux) notifier('Certaines données n’ont pas pu être chargées. Rechargez la page.', 'erreur');
    if (reponses.every(r => r.ok)) setMajLe(new Date());
    setChargement(false);
  }, [routeur, notifier, moi.roleAcces, moi.deuxfaRequise]);

  useEffect(() => { void recharger(); }, [recharger]);
  useEffect(() => { void appel('/api/admin/renouveler', 'POST'); }, []); // session « Rester connecté » : repart pour 14 jours

  // Mise à jour automatique : choix mémorisé sur cet appareil, en pause quand l'onglet est caché ou quand vous écrivez.
  useEffect(() => {
    try { const v = Number(localStorage.getItem('cygnos-admin-maj')); if ([0, 15, 30, 60, 300].includes(v) && localStorage.getItem('cygnos-admin-maj') !== null) setIntervalle(v); } catch { /* stockage indisponible */ }
  }, []);
  const changerIntervalle = (v: number) => {
    setIntervalle(v);
    try { localStorage.setItem('cygnos-admin-maj', String(v)); } catch { /* stockage indisponible */ }
  };
  useEffect(() => {
    if (!intervalle) return;
    const maj = () => {
      if (document.hidden || document.querySelector('.modal.show')) return;
      const actif = document.activeElement;
      if (actif && actif.closest('.bo-main') && /^(INPUT|TEXTAREA|SELECT)$/.test(actif.tagName)) return;
      void recharger(true); setTick(t => t + 1);
    };
    const minuteur = setInterval(maj, intervalle * 1000);
    const retour = () => { if (!document.hidden) maj(); };
    document.addEventListener('visibilitychange', retour);
    return () => { clearInterval(minuteur); document.removeEventListener('visibilitychange', retour); };
  }, [intervalle, recharger]);

  const deconnecter = async () => { await appel('/api/admin/deconnexion', 'POST'); notifier('Vous êtes déconnecté.'); routeur.refresh(); };
  const nouvelles = candidatures.filter(c => c.statut === 'nouvelle').length;
  const nonLus = messages.filter(m => !m.lu).length;
  const visibles = ONGLETS.filter(([id, , droit]) => moi.deuxfaRequise ? id === 'compte' : (!droit || peut(moi.roleAcces, droit)));

  return (
    <div className="admin">
      <header className="bo-top">
        <div className="d-flex align-items-center gap-3">
          <Image src="/images/cygnos-loup-logo.webp" alt="Logo CYGNOS" width={300} height={292} style={{ height: 40, width: 'auto' }} />
          <h1>Espace administration</h1>
        </div>
        <div className="d-flex gap-3 align-items-center flex-wrap">
          <Horloge />
          <label className="d-flex align-items-center gap-2 mb-0 text-brume" style={{ fontSize: '.85rem' }}>
            Mise à jour auto
            <select className="form-select form-select-sm" style={{ width: 'auto' }} value={intervalle} onChange={e => changerIntervalle(Number(e.target.value))} aria-label="Fréquence de la mise à jour automatique">
              <option value={0}>Désactivée</option><option value={15}>15 secondes</option><option value={30}>30 secondes</option><option value={60}>1 minute</option><option value={300}>5 minutes</option>
            </select>
          </label>
          {majLe && <small className="text-brume" role="status">Dernière mise à jour : {majLe.toLocaleTimeString('fr-FR')}</small>}
          <BoutonTheme />
          <Link className="btn btn-ligne btn-sm" href="/">Voir le site</Link>
          <Button variant="ligne" size="sm" onClick={deconnecter}>Se déconnecter</Button>
        </div>
      </header>
      <div className="bo-corps">
        <Nav className="bo-nav flex-column" variant="pills" activeKey={onglet} onSelect={k => k && setOnglet(k)} aria-label="Sections de l’administration">
          {visibles.map(([id, nom]) => (
            <Nav.Item key={id}><Nav.Link as="button" type="button" eventKey={id}>{nom}
              {id === 'candidatures' && nouvelles > 0 && <Badge bg="danger" pill aria-label={`${nouvelles} nouvelles candidatures`}>{nouvelles}</Badge>}
              {id === 'messages' && nonLus > 0 && <Badge bg="danger" pill aria-label={`${nonLus} messages non lus`}>{nonLus}</Badge>}
            </Nav.Link></Nav.Item>
          ))}
        </Nav>
        <main id="contenu" className="bo-main">
          {moi.deuxfaRequise && <div className="alert alert-warning" role="alert"><b>Une dernière étape avant d’entrer.</b> Pour protéger l’administration, activez la double authentification ci-dessous avec une application comme Google Authenticator. Les autres sections s’ouvrent ensuite.</div>}
          {chargement ? <p className="text-brume" role="status">Chargement des données…</p> : (
            <>
              {onglet === 'tableau' && (peut(moi.roleAcces, 'candidatures') ? <Tableau candidatures={candidatures} stats={stats} peutRemettreAZero={peut(moi.roleAcces, 'parametres')} recharger={() => recharger(true)} /> : <Accueil moi={moi} aller={setOnglet} />)}
              {onglet === 'candidatures' && <Candidatures candidatures={candidatures} recharger={recharger} />}
              {onglet === 'messages' && <MessagesAdmin messages={messages} recharger={recharger} />}
              {onglet === 'newsletter' && <NewsletterAdmin />}
              {onglet === 'evenements' && <EvenementsAdmin evenements={evenements} recharger={recharger} />}
              {onglet === 'equipe' && <EquipeAdmin equipe={equipe} recharger={recharger} />}
              {onglet === 'sondage' && <SondageAdmin />}
              {onglet === 'actualites' && <ActualitesAdmin actualites={actualites} recharger={recharger} />}
              {onglet === 'ctf' && <CtfAdmin defis={defis} recharger={recharger} />}
              {onglet === 'ressources' && <RessourcesAdmin ressources={ressources} recharger={recharger} />}
              {onglet === 'certificats' && <CertificatsAdmin certificats={certificats} equipe={equipe} recharger={recharger} />}
              {onglet === 'parametres' && <Parametres nombre={candidatures.length} recharger={recharger} tick={tick} />}
              {onglet === 'compte' && <MonCompte moi={moi} rechargerMoi={rechargerMoi} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/** Horloge en direct : composant à part pour que seule l'heure soit redessinée chaque seconde. */
function Horloge() {
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => {
    setMaintenant(new Date());
    const minuteur = setInterval(() => setMaintenant(new Date()), 1000);
    return () => clearInterval(minuteur);
  }, []);
  if (!maintenant) return null;
  return <span className="text-brume" aria-hidden="true" style={{ fontSize: '.85rem', fontVariantNumeric: 'tabular-nums', minWidth: '6.5rem' }}>Heure : {maintenant.toLocaleTimeString('fr-FR')}</span>;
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

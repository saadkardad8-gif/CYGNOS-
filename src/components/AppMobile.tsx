'use client';
import { useEffect, useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { useToast } from './ToastProvider';

type EvenementInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Plateforme = 'ios' | 'android';

const versOctets = (b64: string) => {
  const brut = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(brut, c => c.charCodeAt(0));
};
const json = { 'Content-Type': 'application/json' };

const GUIDES: Record<Plateforme, { titre: string; etapes: string[] }> = {
  ios: {
    titre: 'Installer CYGNOS sur iPhone',
    etapes: [
      'Ouvrez ce site dans Safari (l’installation se fait depuis Safari).',
      'Touchez le bouton Partager : le carré avec une flèche vers le haut, en bas de l’écran.',
      'Faites défiler le menu et touchez « Sur l’écran d’accueil ».',
      'Touchez « Ajouter » : l’icône CYGNOS apparaît avec vos autres applications.',
      'Ouvrez CYGNOS depuis cette icône, puis touchez « Activer les notifications ».'
    ]
  },
  android: {
    titre: 'Installer CYGNOS sur Android',
    etapes: [
      'Ouvrez ce site dans Chrome.',
      'Touchez le menu ⋮ (trois points, en haut à droite).',
      'Touchez « Installer l’application » (ou « Ajouter à l’écran d’accueil »), puis confirmez.',
      'Ouvrez CYGNOS depuis l’icône ajoutée, puis touchez « Activer les notifications ».'
    ]
  }
};

/** Installer le site comme une application (iPhone et Android) et recevoir une notification à chaque nouvel événement.
 *  Ce n'est pas une application des boutiques (App Store, Google Play) : elle s'installe depuis le navigateur.
 *  Sur iPhone, les notifications ne fonctionnent qu'une fois le site ajouté à l'écran d'accueil. */
export default function AppMobile() {
  const notifier = useToast();
  const [invite, setInvite] = useState<EvenementInstallation | null>(null);
  const [installee, setInstallee] = useState(false);
  const [ios, setIos] = useState(false);
  const [pushOk, setPushOk] = useState(false);
  const [abonne, setAbonne] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [pret, setPret] = useState(false);
  const [refuse, setRefuse] = useState(false);
  const [guide, setGuide] = useState<Plateforme | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstallee(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setPret(true);
    const avantInstall = (e: Event) => { e.preventDefault(); setInvite(e as EvenementInstallation); };
    const apresInstall = () => { setInvite(null); setInstallee(true); };
    window.addEventListener('beforeinstallprompt', avantInstall);
    window.addEventListener('appinstalled', apresInstall);
    const supporte = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushOk(supporte);
    if (supporte && Notification.permission === 'denied') setRefuse(true);
    if (supporte && Notification.permission === 'granted') {
      navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(s => setAbonne(!!s)).catch(() => {});
    }
    return () => { window.removeEventListener('beforeinstallprompt', avantInstall); window.removeEventListener('appinstalled', apresInstall); };
  }, []);

  /** Android : installation en un geste quand le navigateur la propose, sinon le guide pas à pas. */
  const installerAndroid = async () => {
    if (!invite) { setGuide('android'); return; }
    await invite.prompt();
    await invite.userChoice.catch(() => {});
    setInvite(null);
  };

  const activer = async () => {
    setOccupe(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { if (permission === 'denied') setRefuse(true); notifier('Notifications refusées : vous pouvez les autoriser dans les réglages du navigateur.', 'erreur'); return; }
      const reg = await navigator.serviceWorker.ready;
      const cle = await fetch('/api/push/cle').then(r => (r.ok ? r.json() : Promise.reject())).then(j => (j as { cle: string }).cle);
      const abonnement = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(cle) });
      const r = await fetch('/api/push/abonnement', { method: 'POST', headers: json, body: JSON.stringify(abonnement.toJSON()) });
      if (!r.ok) { await abonnement.unsubscribe().catch(() => {}); throw new Error(); }
      setAbonne(true); notifier('Notifications activées : vous serez prévenu des nouveaux événements.');
    } catch { notifier('Impossible d’activer les notifications pour le moment.', 'erreur'); } finally { setOccupe(false); }
  };

  const desactiver = async () => {
    setOccupe(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const s = await reg.pushManager.getSubscription();
      if (s) { await fetch('/api/push/abonnement', { method: 'DELETE', headers: json, body: JSON.stringify({ endpoint: s.endpoint }) }).catch(() => {}); await s.unsubscribe(); }
      setAbonne(false); notifier('Notifications désactivées.');
    } catch { notifier('Impossible de désactiver les notifications.', 'erreur'); } finally { setOccupe(false); }
  };

  if (!pret) return null;
  const iosNonInstalle = ios && !installee;
  let aideNotif = '';
  if (!iosNonInstalle) {
    if (!pushOk) aideNotif = 'Les notifications ne sont pas disponibles dans ce navigateur : ouvrez le site dans Chrome ou Firefox.';
    else if (refuse) aideNotif = installee
      ? 'Les notifications sont bloquées : ouvrez le menu ⋮ de l’application (en haut à droite), puis « Paramètres de l’application » ou « Infos sur l’application », et choisissez Notifications : Autoriser. Fermez et rouvrez ensuite l’application.'
      : 'Les notifications sont bloquées : touchez le cadenas à gauche de l’adresse, choisissez Notifications : Autoriser, puis rechargez la page.';
  }
  const g = guide ? GUIDES[guide] : null;
  return (
    <div className="app-mobile" role="group" aria-label="Application mobile et notifications">
      <p className="app-mobile-titre">{installee ? 'Application installée : recevez une notification à chaque nouvel événement.' : 'Installez l’application sur votre téléphone et recevez une notification à chaque nouvel événement.'}</p>
      <div className="app-mobile-actions">
        {!installee && <Button variant="ligne" size="sm" onClick={() => setGuide('ios')}>Télécharger pour iPhone</Button>}
        {!installee && <Button variant="ligne" size="sm" onClick={installerAndroid}>Télécharger pour Android</Button>}
        {pushOk && !iosNonInstalle && !refuse && (abonne
          ? <Button variant="ligne" size="sm" disabled={occupe} onClick={desactiver}>Désactiver les notifications</Button>
          : <Button variant="ligne" size="sm" disabled={occupe} onClick={activer}>Activer les notifications</Button>)}
      </div>
      {aideNotif && <p className="app-mobile-aide">{aideNotif}</p>}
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
    </div>
  );
}

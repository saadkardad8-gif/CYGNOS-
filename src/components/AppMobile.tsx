'use client';
import { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { useToast } from './ToastProvider';

type EvenementInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const versOctets = (b64: string) => {
  const brut = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(brut, c => c.charCodeAt(0));
};
const json = { 'Content-Type': 'application/json' };

/** Installer le site comme une application et recevoir une notification à chaque nouvel événement.
 *  Sur iPhone, les notifications ne fonctionnent qu'une fois le site ajouté à l'écran d'accueil. */
export default function AppMobile() {
  const notifier = useToast();
  const [invite, setInvite] = useState<EvenementInstallation | null>(null);
  const [installee, setInstallee] = useState(false);
  const [ios, setIos] = useState(false);
  const [pushOk, setPushOk] = useState(false);
  const [abonne, setAbonne] = useState(false);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstallee(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const avantInstall = (e: Event) => { e.preventDefault(); setInvite(e as EvenementInstallation); };
    const apresInstall = () => { setInvite(null); setInstallee(true); };
    window.addEventListener('beforeinstallprompt', avantInstall);
    window.addEventListener('appinstalled', apresInstall);
    const supporte = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushOk(supporte);
    if (supporte && Notification.permission === 'granted') {
      navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(s => setAbonne(!!s)).catch(() => {});
    }
    return () => { window.removeEventListener('beforeinstallprompt', avantInstall); window.removeEventListener('appinstalled', apresInstall); };
  }, []);

  const installer = async () => {
    if (!invite) return;
    await invite.prompt();
    await invite.userChoice.catch(() => {});
    setInvite(null);
  };

  const activer = async () => {
    setOccupe(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { notifier('Notifications refusées : vous pouvez les autoriser dans les réglages du navigateur.', 'erreur'); return; }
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

  const iosNonInstalle = ios && !installee;
  if (installee && !pushOk) return null;
  return (
    <div className="app-mobile">
      {invite && !installee && <Button variant="ligne" size="sm" onClick={installer}>Installer l’application</Button>}
      {pushOk && !iosNonInstalle && (abonne
        ? <Button variant="ligne" size="sm" disabled={occupe} onClick={desactiver}>Désactiver les notifications</Button>
        : <Button variant="ligne" size="sm" disabled={occupe} onClick={activer}>Activer les notifications</Button>)}
      {iosNonInstalle && <p className="app-mobile-aide">Sur iPhone : touchez Partager, puis « Sur l’écran d’accueil ». Ouvrez ensuite l’application pour activer les notifications.</p>}
    </div>
  );
}

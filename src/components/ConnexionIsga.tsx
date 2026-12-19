'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';

type Etape = 'email' | 'code' | 'connecte';

/** Connexion ISGA : e-mail universitaire (@edu.isga.ma) → code à 6 chiffres reçu par e-mail → session. */
export default function ConnexionIsga({ urlPhp }: { urlPhp: string | null }) {
  const [etape, setEtape] = useState<Etape>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [piege, setPiege] = useState('');
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [attente, setAttente] = useState(0);

  useEffect(() => {
    fetch('/api/isga/moi', { cache: 'no-store' }).then(r => r.json()).then(d => { if (d.connecte) { setEmail(d.email); setEtape('connecte'); } }).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (attente <= 0) return;
    const t = setTimeout(() => setAttente(a => a - 1), 1000);
    return () => clearTimeout(t);
  }, [attente]);

  const post = async (url: string, corps: unknown) => {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, d };
    } catch { return { ok: false, d: { erreur: 'Impossible de joindre le serveur. Réessayez dans un instant.' } }; }
  };

  const demander = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErreur(''); setInfo('');
    if (!/@edu\.isga\.ma$/i.test(email.trim())) { setErreur('Utilisez votre adresse e-mail universitaire qui se termine par @edu.isga.ma.'); return; }
    setEnvoi(true);
    const { ok, d } = await post('/api/isga/code', { email: email.trim(), site: piege });
    setEnvoi(false);
    if (ok) { setInfo(d.message ?? 'Un code de vérification a été envoyé à votre adresse email universitaire.'); setEtape('code'); setCode(''); setAttente(d.secondes ?? 60); }
    else { setErreur(d.erreur ?? 'Envoi impossible.'); if (d.secondes && d.secondes < 600) setAttente(d.secondes); }
  };
  const verifier = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur('');
    if (!/^\d{6}$/.test(code.replace(/\s+/g, ''))) { setErreur('Saisissez les 6 chiffres reçus par e-mail.'); return; }
    setEnvoi(true);
    const { ok, d } = await post('/api/isga/verifier', { email: email.trim(), code });
    setEnvoi(false);
    if (ok) { setEtape('connecte'); setInfo(''); }
    else { setErreur(d.erreur ?? 'Code incorrect ou expiré.'); if (d.expire) setCode(''); }
  };
  const deconnecter = async () => { await post('/api/isga/deconnexion', {}); setEtape('email'); setEmail(''); setCode(''); setInfo(''); setErreur(''); };

  return (
    <main id="contenu" className="bo-log">
      <Form onSubmit={etape === 'code' ? verifier : demander} noValidate>
        <div className="logos"><Image className="sh" src="/images/cygnos-loup-logo.webp" alt="Logo CYGNOS" width={300} height={292} /></div>
        <h1>Connexion ISGA</h1>
        {etape === 'connecte' ? (
          <>
            <p role="status">Vous êtes connecté(e) avec <b>{email}</b>.</p>
            <div className="d-flex gap-2 flex-wrap">
              <Link className="btn btn-primary btn-facette" href="/">Retour au site</Link>
              <Button type="button" variant="ligne" onClick={() => void deconnecter()}>Se déconnecter</Button>
            </div>
          </>
        ) : etape === 'email' ? (
          <>
            <p>Entrez votre adresse e-mail universitaire. Nous vous envoyons un code à 6 chiffres.</p>
            <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
              <label>Ne pas remplir<input type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></label>
            </div>
            <Form.Group controlId="isga-email" className="mb-3">
              <Form.Label>E-mail universitaire</Form.Label>
              <Form.Control type="email" name="email" autoComplete="email" inputMode="email" placeholder="prenom.nom@edu.isga.ma" value={email} onChange={ev => setEmail(ev.target.value)} autoFocus isInvalid={!!erreur} aria-describedby="isga-err" />
            </Form.Group>
            <div id="isga-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
            <Button type="submit" className="btn-facette" disabled={envoi || !email.trim() || attente > 0}>{envoi ? 'Envoi…' : attente > 0 ? `Patientez ${attente} s` : 'Recevoir mon code'}</Button>
          </>
        ) : (
          <>
            <p role="status">{info}</p>
            <Form.Group controlId="isga-code" className="mb-3">
              <Form.Label>Code à 6 chiffres</Form.Label>
              <Form.Control type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={7} placeholder="123456" value={code} onChange={ev => setCode(ev.target.value.replace(/[^\d ]/g, ''))} autoFocus isInvalid={!!erreur} aria-describedby="isga-err" />
              <Form.Text className="text-brume">Le code est valable 5 minutes. Pensez à vérifier vos courriers indésirables.</Form.Text>
            </Form.Group>
            <div id="isga-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
            <div className="d-flex gap-2 flex-wrap">
              <Button type="submit" className="btn-facette" disabled={envoi || !code.trim()}>{envoi ? 'Vérification…' : 'Se connecter'}</Button>
              <Button type="button" variant="ligne" disabled={envoi || attente > 0} onClick={() => void demander()}>{attente > 0 ? `Renvoyer (${attente} s)` : 'Renvoyer le code'}</Button>
              <Button type="button" variant="ligne" onClick={() => { setEtape('email'); setErreur(''); setCode(''); }}>Changer d’adresse</Button>
            </div>
          </>
        )}
        {etape !== 'connecte' && urlPhp && (
          <p className="mt-4 mb-0 isga-secours">Un souci avec le code ? <a href={`${urlPhp}/connexion.php`} target="_blank" rel="noopener noreferrer">Connexion de secours (site PHP)</a></p>
        )}
        <p className="mt-3 mb-0"><Link href="/">Retour au site</Link></p>
      </Form>
    </main>
  );
}

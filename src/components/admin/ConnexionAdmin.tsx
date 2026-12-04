'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { appel } from '@/lib/client';

export default function ConnexionAdmin({ configure, individuel }: { configure: boolean; individuel: boolean }) {
  const routeur = useRouter();
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const connecter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mdp || (individuel && !email)) return setErreur(individuel ? 'Saisissez votre adresse e-mail et votre mot de passe.' : 'Saisissez le mot de passe.');
    setEnvoi(true); setErreur('');
    const r = await appel('/api/admin/connexion', 'POST', { email, motDePasse: mdp });
    setEnvoi(false);
    if (r.ok) routeur.refresh(); else { setErreur(r.data.erreur ?? 'Connexion impossible.'); setMdp(''); }
  };

  return (
    <main id="contenu" className="ad-log">
      <Form onSubmit={connecter} noValidate>
        <div className="logos">
          <Image className="sh" src="/images/cygnos-bouclier.png" alt="Logo CYGNOS" width={300} height={292} />
        </div>
        <h1>Espace administration</h1>
        {configure ? (
          <>
            <p>{individuel ? 'Connectez-vous avec votre adresse e-mail et votre mot de passe personnel.' : 'Saisissez le mot de passe de démarrage pour créer les premiers comptes du bureau.'}</p>
            {individuel && <Form.Group controlId="a-email" className="mb-3">
              <Form.Label>Adresse e-mail</Form.Label>
              <Form.Control type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} autoFocus isInvalid={!!erreur} />
            </Form.Group>}
            <Form.Group controlId="a-mdp" className="mb-3">
              <Form.Label>Mot de passe</Form.Label>
              <Form.Control type="password" autoComplete="current-password" value={mdp} onChange={e => setMdp(e.target.value)} autoFocus={!individuel} isInvalid={!!erreur} aria-describedby="a-err" />
            </Form.Group>
            <div id="a-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
            <div className="d-flex gap-2 flex-wrap">
              <Button type="submit" className="btn-facette" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</Button>
              <Link className="btn btn-ligne" href="/">Retour au site</Link>
            </div>
          </>
        ) : (
          <>
            <Alert variant="warning" className="rounded-0">
              L’administration n’est pas encore configurée. Lancez <code>npm run setup</code> ou renseignez <code>ADMIN_PASSWORD</code> et <code>SESSION_SECRET</code> dans le fichier <code>.env.local</code>, puis redémarrez le serveur.
            </Alert>
            <Link className="btn btn-ligne" href="/">Retour au site</Link>
          </>
        )}
      </Form>
    </main>
  );
}

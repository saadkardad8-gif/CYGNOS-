'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { appel } from '@/lib/client';
import { emailBureauValide } from '@/lib/data';
import { verifierPolitique } from '@/lib/mdp';
import JaugeMdp from './JaugeMdp';

type Libre = Pick<Membre, 'id' | 'nom' | 'role'>;

export default function ConnexionAdmin({ configure, individuel, equipe = [], libres = [] }: { configure: boolean; individuel: boolean; equipe?: Membre[]; libres?: Libre[] }) {
  const routeur = useRouter();
  const [identifiant, setIdentifiant] = useState('');
  const [membreId, setMembreId] = useState('');
  const [email, setEmail] = useState('');
  const [mdpDemarrage, setMdpDemarrage] = useState('');
  const [mdp, setMdp] = useState('');
  const [code, setCode] = useState('');
  const [etapeCode, setEtapeCode] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [activation, setActivation] = useState(false);

  const liste: Libre[] = individuel ? libres : equipe;
  const membreChoisi = membreId || liste[0]?.id || '';
  const membre = liste.find(m => m.id === membreChoisi);
  const contexteMdp = [membre?.nom ?? '', email];

  const connecter = async (e: React.FormEvent) => {
    e.preventDefault(); setErreur('');
    if (!configure) return;
    if (individuel && !activation) {
      if (!identifiant.trim() || !mdp) return setErreur('Saisissez votre e-mail et votre mot de passe.');
      setEnvoi(true);
      const r = await appel<{ code_requis?: boolean }>('/api/admin/connexion', 'POST', { identifiant, motDePasse: mdp, ...(etapeCode ? { code } : {}) });
      setEnvoi(false);
      if (r.ok && r.data.code_requis) { setEtapeCode(true); setCode(''); return; } // mot de passe correct : on demande le code
      if (r.ok) { routeur.refresh(); return; }
      if (r.data.code_requis) { setErreur(r.data.erreur ?? 'Code incorrect.'); setCode(''); return; }
      setErreur(r.data.erreur ?? 'Connexion impossible.'); setMdp(''); setEtapeCode(false); setCode('');
      return;
    }

    // Premier compte (site neuf) ou activation du compte d'un membre : même saisie, deux routes.
    if (!membreChoisi) return setErreur(individuel ? 'Tous les membres ont déjà un compte.' : 'Ajoutez d’abord les membres du bureau dans l’onglet Équipe.');
    if (!emailBureauValide(email.trim())) return setErreur('Saisissez votre adresse e-mail de l’école (se terminant par isga.ma).');
    const probleme = verifierPolitique(mdp, contexteMdp);
    if (probleme) return setErreur(probleme);
    if (mdp !== confirmation) return setErreur('Les deux mots de passe ne sont pas identiques.');
    if (!mdpDemarrage) return setErreur(individuel ? 'Saisissez le mot de passe de démarrage que l’encadrant vous a communiqué.' : 'Saisissez le mot de passe de démarrage pour autoriser la création du premier compte.');

    setEnvoi(true);
    const r = await appel(individuel ? '/api/admin/activer' : '/api/admin/initialiser', 'POST', {
      membreId: membreChoisi, email: email.trim(), motDePasseDemarrage: mdpDemarrage, motDePasse: mdp
    });
    setEnvoi(false);
    if (r.ok) routeur.refresh();
    else { setErreur(r.data.erreur ?? 'Création du compte impossible.'); setMdpDemarrage(''); }
  };

  return (
    <main id="contenu" className="bo-log">
      <Form onSubmit={connecter} noValidate>
        <div className="logos">
          <Image className="sh" src="/images/cygnos-bouclier.png" alt="Logo CYGNOS" width={300} height={292} />
        </div>
        <h1>Espace administration</h1>
        {!configure ? (
          <>
            <Alert variant="warning" className="rounded-0">
              L’administration n’est pas encore configurée. Renseignez <code>ADMIN_PASSWORD</code> et <code>SESSION_SECRET</code> dans <code>.env.local</code>, puis redémarrez le serveur.
            </Alert>
            <Link className="btn btn-ligne" href="/">Retour au site</Link>
          </>
        ) : individuel && !activation ? (
          <>
            {etapeCode ? (
              <>
                <p>Saisissez le code à 6 chiffres affiché par votre application d’authentification, ou l’un de vos codes de secours.</p>
                <Form.Group controlId="a-code" className="mb-3">
                  <Form.Label>Code de vérification</Form.Label>
                  <Form.Control type="text" inputMode="text" autoComplete="one-time-code" maxLength={12} value={code} onChange={e => setCode(e.target.value)} autoFocus isInvalid={!!erreur} aria-describedby="a-err" />
                </Form.Group>
                <div id="a-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
                <div className="d-flex gap-2 flex-wrap">
                  <Button type="submit" className="btn-facette" disabled={envoi || !code.trim()}>{envoi ? 'Vérification…' : 'Valider'}</Button>
                  <Button type="button" variant="ligne" onClick={() => { setEtapeCode(false); setCode(''); setMdp(''); setErreur(''); }}>Retour</Button>
                </div>
              </>
            ) : (
              <>
                <p>Connectez-vous avec votre e-mail de l’école et votre mot de passe personnel.</p>
                <Form.Group controlId="a-identifiant" className="mb-3">
                  <Form.Label>E-mail de l’école</Form.Label>
                  <Form.Control type="email" autoComplete="username" placeholder="prenom.nom@edu.isga.ma" value={identifiant} onChange={e => setIdentifiant(e.target.value)} autoFocus isInvalid={!!erreur} aria-describedby="a-err" />
                </Form.Group>
                <Form.Group controlId="a-mdp" className="mb-3">
                  <Form.Label>Mot de passe personnel</Form.Label>
                  <Form.Control type="password" autoComplete="current-password" value={mdp} onChange={e => setMdp(e.target.value)} isInvalid={!!erreur} aria-describedby="a-err" />
                </Form.Group>
                <div id="a-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
                <div className="d-flex gap-2 flex-wrap">
                  <Button type="submit" className="btn-facette" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</Button>
                  <Link className="btn btn-ligne" href="/">Retour au site</Link>
                </div>
                {libres.length > 0 && (
                  <p className="mt-3 mb-0">Première connexion ? <Button type="button" variant="link" className="p-0 align-baseline" onClick={() => { setActivation(true); setErreur(''); setMdp(''); }}>Activer mon compte</Button></p>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <p>{individuel
              ? 'Activez votre compte : choisissez votre nom, saisissez votre e-mail de l’école et créez votre propre mot de passe. Il servira à vous connecter avec cet e-mail.'
              : 'Créez le premier compte, réservé à l’encadrant. Il se connectera ensuite avec son e-mail de l’école et son mot de passe.'}</p>
            <Form.Group controlId="a-membre" className="mb-3">
              <Form.Label>Votre nom dans le bureau</Form.Label>
              <Form.Select required value={membreChoisi} onChange={e => setMembreId(e.target.value)}>
                {liste.map(m => <option key={m.id} value={m.id}>{m.nom} — {m.role}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="a-email" className="mb-3">
              <Form.Label>E-mail de l’école (votre identifiant de connexion)</Form.Label>
              <Form.Control type="email" autoComplete="email" required placeholder="prenom.nom@edu.isga.ma" value={email} onChange={e => setEmail(e.target.value)} />
            </Form.Group>
            <Form.Group controlId="a-new-mdp" className="mb-3">
              <Form.Label>Mot de passe personnel</Form.Label>
              <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={mdp} onChange={e => setMdp(e.target.value)} aria-describedby="a-jauge" />
              <JaugeMdp id="a-jauge" valeur={mdp} contexte={contexteMdp} />
            </Form.Group>
            <Form.Group controlId="a-confirm-mdp" className="mb-3">
              <Form.Label>Confirmer le mot de passe</Form.Label>
              <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={confirmation} onChange={e => setConfirmation(e.target.value)} />
            </Form.Group>
            <Form.Group controlId="a-bootstrap-mdp" className="mb-3">
              <Form.Label>Mot de passe de démarrage</Form.Label>
              <Form.Control type="password" autoComplete="off" required value={mdpDemarrage} onChange={e => setMdpDemarrage(e.target.value)} />
              <Form.Text className="text-brume">{individuel ? 'Demandez-le à l’encadrant du club : il évite que n’importe qui crée un compte.' : 'Il autorise une seule fois la création du premier compte.'}</Form.Text>
            </Form.Group>
            <div id="a-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
            <div className="d-flex gap-2 flex-wrap">
              <Button type="submit" className="btn-facette" disabled={envoi || !liste.length}>{envoi ? 'Création…' : individuel ? 'Activer mon compte' : 'Créer le premier compte'}</Button>
              {individuel ? <Button type="button" variant="ligne" onClick={() => { setActivation(false); setErreur(''); setMdp(''); setConfirmation(''); }}>Retour à la connexion</Button> : <Link className="btn btn-ligne" href="/">Retour au site</Link>}
            </div>
          </>
        )}
      </Form>
    </main>
  );
}

'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { appel } from '@/lib/client';

const EMAILS_BUREAU: Record<string, string> = {
  'mehdi boutaibi': 'mehdi.boutaibi@edu.isga.ma',
  'lahcen aitibourek': 'lahcen.aitibourek@isga.ma',
  'ismail el karmani': 'ismail.elkarmani@edu.isga.ma',
  'el karmani ismail': 'ismail.elkarmani@edu.isga.ma',
  'saad kardad': 'saad.kardad@edu.isga.ma',
  'zakariyaa raoudi': 'zakariyaa.raoudi@edu.isga.ma'
};
const cleNom = (nom: string) => nom.trim().toLocaleLowerCase('fr');

export default function ConnexionAdmin({ configure, individuel, equipe = [] }: { configure: boolean; individuel: boolean; equipe?: Membre[] }) {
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

  const membreChoisi = membreId || equipe[0]?.id || '';
  const membre = equipe.find(m => m.id === membreChoisi);
  const emailPropose = membre ? EMAILS_BUREAU[cleNom(membre.nom)] ?? '' : '';

  const connecter = async (e: React.FormEvent) => {
    e.preventDefault(); setErreur('');
    if (!configure) return;
    if (individuel) {
      if (!identifiant.trim() || !mdp) return setErreur('Saisissez votre nom complet et votre mot de passe.');
      setEnvoi(true);
      const r = await appel<{ code_requis?: boolean }>('/api/admin/connexion', 'POST', { identifiant, motDePasse: mdp, ...(etapeCode ? { code } : {}) });
      setEnvoi(false);
      if (r.ok && r.data.code_requis) { setEtapeCode(true); setCode(''); return; } // mot de passe correct : on demande le code
      if (r.ok) { routeur.refresh(); return; }
      if (r.data.code_requis) { setErreur(r.data.erreur ?? 'Code incorrect.'); setCode(''); return; }
      setErreur(r.data.erreur ?? 'Connexion impossible.'); setMdp(''); setEtapeCode(false); setCode('');
      return;
    }

    if (!membreChoisi || !emailPropose && !email) return setErreur('Ajoutez d’abord les membres du bureau dans l’onglet Équipe.');
    if (mdp.length < 14) return setErreur('Le mot de passe personnel doit contenir au moins 14 caractères.');
    if (mdp !== confirmation) return setErreur('Les mots de passe personnels ne correspondent pas.');
    if (!mdpDemarrage) return setErreur('Saisissez le mot de passe de démarrage pour autoriser la création du premier compte.');

    setEnvoi(true);
    const r = await appel('/api/admin/initialiser', 'POST', {
      membreId: membreChoisi, email: email || emailPropose, motDePasseDemarrage: mdpDemarrage, motDePasse: mdp
    });
    setEnvoi(false);
    if (r.ok) routeur.refresh();
    else { setErreur(r.data.erreur ?? 'Création du compte impossible.'); setMdpDemarrage(''); }
  };

  return (
    <main id="contenu" className="ad-log">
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
        ) : individuel ? (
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
                <p>Connectez-vous avec votre nom et prénom comme identifiant, puis votre mot de passe personnel.</p>
                <Form.Group controlId="a-identifiant" className="mb-3">
                  <Form.Label>Identifiant (nom et prénom)</Form.Label>
                  <Form.Control type="text" autoComplete="username" value={identifiant} onChange={e => setIdentifiant(e.target.value)} autoFocus isInvalid={!!erreur} aria-describedby="a-err" />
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
              </>
            )}
          </>
        ) : (
          <>
            <p>Créez le premier compte personnel du bureau. Le membre choisi pourra ensuite se connecter avec son nom complet et son mot de passe.</p>
            <Form.Group controlId="a-membre" className="mb-3">
              <Form.Label>Membre du bureau</Form.Label>
              <Form.Select required value={membreChoisi} onChange={e => { setMembreId(e.target.value); setEmail(''); }}>
                {equipe.map(m => <option key={m.id} value={m.id}>{m.nom} — {m.role}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="a-premier-identifiant" className="mb-3">
              <Form.Label>Identifiant (nom et prénom)</Form.Label>
              <Form.Control type="text" readOnly value={membre?.nom ?? ''} />
            </Form.Group>
            <Form.Group controlId="a-email" className="mb-3">
              <Form.Label>E-mail associé au compte</Form.Label>
              <Form.Control type="email" autoComplete="email" required value={email || emailPropose} onChange={e => setEmail(e.target.value)} />
            </Form.Group>
            <Form.Group controlId="a-new-mdp" className="mb-3">
              <Form.Label>Mot de passe personnel (14 caractères minimum)</Form.Label>
              <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={mdp} onChange={e => setMdp(e.target.value)} />
            </Form.Group>
            <Form.Group controlId="a-confirm-mdp" className="mb-3">
              <Form.Label>Confirmer le mot de passe personnel</Form.Label>
              <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={confirmation} onChange={e => setConfirmation(e.target.value)} />
            </Form.Group>
            <Form.Group controlId="a-bootstrap-mdp" className="mb-3">
              <Form.Label>Mot de passe de démarrage</Form.Label>
              <Form.Control type="password" autoComplete="current-password" required value={mdpDemarrage} onChange={e => setMdpDemarrage(e.target.value)} />
              <Form.Text className="text-brume">Il autorise une seule fois la création du premier compte.</Form.Text>
            </Form.Group>
            <div id="a-err" role="alert" className="erreur-champ mb-3" hidden={!erreur}>{erreur}</div>
            <div className="d-flex gap-2 flex-wrap">
              <Button type="submit" className="btn-facette" disabled={envoi || !equipe.length}>{envoi ? 'Création…' : 'Créer le premier compte'}</Button>
              <Link className="btn btn-ligne" href="/">Retour au site</Link>
            </div>
          </>
        )}
      </Form>
    </main>
  );
}

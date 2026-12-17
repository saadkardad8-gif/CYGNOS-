'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import type { PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';
import { appel, dateHeureFr } from '@/lib/client';
import { PERMISSIONS, type Moi, type Permission } from '@/lib/roles';
import { useToast } from '../ToastProvider';
import JaugeMdp from './JaugeMdp';

const LIBELLES: Record<Permission, string> = {
  candidatures: 'Candidatures', messages: 'Messages de contact', comptes: 'Comptes du bureau', equipe: 'Équipe', parametres: 'Paramètres et journal',
  evenements: 'Événements', actualites: 'Actualités', ctf: 'Défis CTF et classement', ressources: 'Ressources', newsletter: 'Newsletter'
};

export default function MonCompte({ moi, rechargerMoi }: { moi: Moi; rechargerMoi: () => Promise<void> }) {
  const notifier = useToast();
  const personnel = !!moi.id;

  // Dernières connexions
  const [connexions, setConnexions] = useState<{ dernieres: string[]; echecs7j: number } | null>(null);
  useEffect(() => {
    if (!personnel) return;
    void appel<{ dernieres: string[]; echecs7j: number }>('/api/admin/mon-compte/connexions').then(r => { if (r.ok) setConnexions(r.data); });
  }, [personnel]);

  // Mot de passe
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [envoiMdp, setEnvoiMdp] = useState(false);
  const changerMdp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nouveau !== confirmation) return notifier('Les deux nouveaux mots de passe ne correspondent pas.', 'erreur');
    setEnvoiMdp(true);
    const r = await appel('/api/admin/mon-compte/mot-de-passe', 'POST', { actuel, nouveau });
    setEnvoiMdp(false);
    if (!r.ok) return notifier(r.data.erreur ?? 'Changement impossible.', 'erreur');
    setActuel(''); setNouveau(''); setConfirmation('');
    notifier('Mot de passe modifié. Vos autres appareils ont été déconnectés.');
  };

  // Double authentification
  const [preparation, setPreparation] = useState<{ qr: string; secret: string } | null>(null);
  const [codeActivation, setCodeActivation] = useState('');
  const [codesSecours, setCodesSecours] = useState<string[] | null>(null);
  const [mdp2fa, setMdp2fa] = useState('');
  const [code2fa, setCode2fa] = useState('');
  const [occupe, setOccupe] = useState(false);

  const preparer = async () => {
    setOccupe(true);
    const r = await appel<{ qr: string; secret: string }>('/api/admin/mon-compte/2fa', 'POST', { action: 'preparer' });
    setOccupe(false);
    if (!r.ok) return notifier(r.data.erreur ?? 'Impossible de préparer la double authentification.', 'erreur');
    setPreparation({ qr: r.data.qr, secret: r.data.secret });
  };
  const activer = async (e: React.FormEvent) => {
    e.preventDefault(); setOccupe(true);
    const r = await appel<{ codesSecours: string[] }>('/api/admin/mon-compte/2fa', 'POST', { action: 'activer', code: codeActivation });
    setOccupe(false);
    if (!r.ok) return notifier(r.data.erreur ?? 'Activation impossible.', 'erreur');
    setPreparation(null); setCodeActivation(''); setCodesSecours(r.data.codesSecours);
    notifier('Double authentification activée.'); await rechargerMoi();
  };
  const desactiver = async (e: React.FormEvent) => {
    e.preventDefault(); setOccupe(true);
    const r = await appel('/api/admin/mon-compte/2fa', 'POST', { action: 'desactiver', motDePasse: mdp2fa, code: code2fa });
    setOccupe(false);
    if (!r.ok) return notifier(r.data.erreur ?? 'Désactivation impossible.', 'erreur');
    setMdp2fa(''); setCode2fa(''); notifier('Double authentification désactivée.'); await rechargerMoi();
  };
  const copier = async () => { try { await navigator.clipboard.writeText((codesSecours ?? []).join('\n')); notifier('Codes copiés.'); } catch { notifier('Copie impossible : notez les codes à la main.', 'alerte'); } };
  const telecharger = () => {
    const blob = new Blob([`Codes de secours CYGNOS (${moi.identifiant})\nChaque code ne sert qu'une fois.\n\n${(codesSecours ?? []).join('\n')}\n`], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'codes-secours-cygnos.txt'; a.click(); URL.revokeObjectURL(a.href);
  };

  // Clés d'accès (passkeys)
  type Cle = { id: string; nom: string; creeLe: string; dernierUsage: string };
  const [cles, setCles] = useState<Cle[] | null>(null);
  const [cleSupportee, setCleSupportee] = useState(false);
  const [nomCle, setNomCle] = useState('');
  const [mdpCle, setMdpCle] = useState('');
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [mdpSuppr, setMdpSuppr] = useState('');
  useEffect(() => { setCleSupportee(browserSupportsWebAuthn()); }, []);
  useEffect(() => {
    if (!personnel || !moi.totpActif) return;
    void appel<{ cles: Cle[] }>('/api/admin/mon-compte/cles').then(r => { if (r.ok) setCles(r.data.cles); });
  }, [personnel, moi.totpActif]);
  const ajouterCle = async (e: React.FormEvent) => {
    e.preventDefault(); setOccupe(true);
    const debut = await appel<{ options: PublicKeyCredentialCreationOptionsJSON; defiId: string }>('/api/admin/mon-compte/cles', 'POST', { action: 'options', motDePasse: mdpCle });
    if (!debut.ok) { setOccupe(false); return notifier(debut.data.erreur ?? 'Ajout impossible.', 'erreur'); }
    let preuve;
    try { preuve = await startRegistration({ optionsJSON: debut.data.options }); }
    catch { setOccupe(false); return notifier('Ajout annulé ou refusé par l’appareil. Réessayez en confirmant avec votre empreinte, votre visage ou votre code PIN.', 'erreur'); }
    const fin = await appel<{ cles: Cle[] }>('/api/admin/mon-compte/cles', 'POST', { action: 'enregistrer', defiId: debut.data.defiId, nom: nomCle, reponse: preuve });
    setOccupe(false);
    if (!fin.ok) return notifier(fin.data.erreur ?? 'Ajout impossible.', 'erreur');
    setCles(fin.data.cles); setMdpCle(''); setNomCle(''); notifier('Clé d’accès ajoutée.');
  };
  const supprimerCle = async (e: React.FormEvent) => {
    e.preventDefault(); if (!aSupprimer) return; setOccupe(true);
    const r = await appel<{ cles: Cle[] }>('/api/admin/mon-compte/cles', 'POST', { action: 'supprimer', id: aSupprimer, motDePasse: mdpSuppr });
    setOccupe(false);
    if (!r.ok) return notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
    setCles(r.data.cles); setASupprimer(null); setMdpSuppr(''); notifier('Clé d’accès supprimée.');
  };

  // Sessions
  const fermerSessions = async () => {
    const r = await appel('/api/admin/mon-compte/sessions', 'POST');
    notifier(r.ok ? 'Tous vos autres appareils ont été déconnectés.' : r.data.erreur ?? 'Action impossible.', r.ok ? 'ok' : 'erreur');
  };

  return <>
    <h2>Mon compte</h2>
    <p className="sous">Votre profil, votre mot de passe et la protection de votre accès.</p>
    <Row className="g-4">
      <Col xl={6}>
        <div className="bloc">
          <h3>Profil et droits</h3>
          <dl className="fiche">
            <dt>Nom</dt><dd>{moi.nom}</dd>
            <dt>E-mail de connexion</dt><dd>{moi.email || moi.identifiant}</dd>
            {moi.email && <><dt>E-mail</dt><dd>{moi.email}</dd></>}
            {moi.fonction && <><dt>Fonction</dt><dd>{moi.fonction}</dd></>}
            <dt>Rôle d’accès</dt><dd><span className={`role-badge r-${moi.roleAcces}`}>{moi.roleLibelle}</span></dd>
            <dt>Ce que vous pouvez gérer</dt>
            <dd>{moi.permissions.length ? moi.permissions.map(p => LIBELLES[p]).join(', ') : 'Consultation du tableau de bord uniquement.'}</dd>
          </dl>
          <small className="text-brume d-block mt-3">Les droits dépendent du rôle : {(Object.keys(PERMISSIONS) as Permission[]).length} domaines sont contrôlés par le serveur. Seul un président ou un encadrant peut modifier un rôle.</small>
        </div>
      </Col>

      {personnel && connexions && (
        <Col xl={6}>
          <div className="bloc">
            <h3>Dernières connexions</h3>
            {connexions.dernieres.length ? <ul className="mb-3">{connexions.dernieres.map((d, i) => <li key={d + i}>{dateHeureFr(d)}{i === 0 ? ' (la plus récente)' : ''}</li>)}</ul> : <p className="text-brume">Aucune connexion enregistrée.</p>}
            <p className="mb-0" role={connexions.echecs7j > 0 ? 'alert' : undefined}>{connexions.echecs7j > 0
              ? <><b>{connexions.echecs7j} tentative(s) échouée(s)</b> sur votre compte ces 7 derniers jours. Si ce n’était pas vous, changez votre mot de passe et utilisez « Déconnecter les autres appareils ».</>
              : <span className="text-brume">Aucune tentative échouée sur votre compte ces 7 derniers jours.</span>}</p>
            <small className="text-brume d-block mt-2">Une connexion que vous ne reconnaissez pas ? Changez immédiatement votre mot de passe.</small>
          </div>
        </Col>
      )}

      <Col xl={6}>
        <div className="bloc">
          <h3>Mot de passe</h3>
          {personnel ? (
            <Form onSubmit={changerMdp}>
              <Form.Group className="mb-3" controlId="mc-actuel"><Form.Label>Mot de passe actuel</Form.Label>
                <Form.Control type="password" autoComplete="current-password" required value={actuel} onChange={e => setActuel(e.target.value)} /></Form.Group>
              <Form.Group className="mb-3" controlId="mc-nouveau"><Form.Label>Nouveau mot de passe</Form.Label>
                <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={nouveau} onChange={e => setNouveau(e.target.value)} aria-describedby="mc-aide" />
                <JaugeMdp id="mc-aide" valeur={nouveau} contexte={[moi.nom ?? '', moi.email ?? '']} /></Form.Group>
              <Form.Group className="mb-3" controlId="mc-confirm"><Form.Label>Confirmer le nouveau mot de passe</Form.Label>
                <Form.Control type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Form.Group>
              <Button type="submit" size="sm" className="btn-facette" disabled={envoiMdp}>{envoiMdp ? 'Enregistrement…' : 'Changer le mot de passe'}</Button>
            </Form>
          ) : <p className="text-brume mb-0">Cette session utilise le mot de passe de démarrage. Créez votre compte personnel pour gérer un mot de passe et la double authentification.</p>}
        </div>
      </Col>

      <Col xl={6}>
        <div className="bloc">
          <h3>Double authentification</h3>
          {!personnel ? <p className="text-brume mb-0">Disponible avec un compte personnel.</p> : codesSecours ? (
            <div role="status">
              <p><b>Notez vos codes de secours maintenant.</b> Ils ne seront plus jamais affichés. Chaque code sert une seule fois, si vous perdez votre téléphone.</p>
              <ul className="codes-secours">{codesSecours.map(c => <li key={c}>{c}</li>)}</ul>
              <div className="d-flex gap-2 flex-wrap">
                <Button variant="ligne" size="sm" onClick={copier}>Copier</Button>
                <Button variant="ligne" size="sm" onClick={telecharger}>Télécharger</Button>
                <Button size="sm" className="btn-facette" onClick={() => setCodesSecours(null)}>J’ai conservé mes codes</Button>
              </div>
            </div>
          ) : moi.totpActif ? (
            <>
              <p><span className="statut st-acceptee">Activée</span> <span className="text-brume ms-2">{moi.codesSecours} code{moi.codesSecours > 1 ? 's' : ''} de secours restant{moi.codesSecours > 1 ? 's' : ''}</span></p>
              <Form onSubmit={desactiver}>
                <p className="text-brume small">Pour la désactiver, confirmez avec votre mot de passe et un code de votre application (ou un code de secours).</p>
                <Form.Group className="mb-3" controlId="mc-2fa-mdp"><Form.Label>Mot de passe</Form.Label>
                  <Form.Control type="password" autoComplete="current-password" required value={mdp2fa} onChange={e => setMdp2fa(e.target.value)} /></Form.Group>
                <Form.Group className="mb-3" controlId="mc-2fa-code"><Form.Label>Code</Form.Label>
                  <Form.Control inputMode="numeric" autoComplete="one-time-code" required maxLength={12} value={code2fa} onChange={e => setCode2fa(e.target.value)} /></Form.Group>
                <Button type="submit" variant="ligne" size="sm" disabled={occupe}>Désactiver la double authentification</Button>
              </Form>
            </>
          ) : preparation ? (
            <Form onSubmit={activer}>
              <ol className="etapes-2fa">
                <li>Ouvrez une application d’authentification (Google Authenticator, Microsoft Authenticator, Aegis…).</li>
                <li>Scannez ce code, ou saisissez la clé à la main.</li>
              </ol>
              <div className="qr-2fa">
                <Image src={preparation.qr} alt="Code QR à scanner avec votre application d’authentification" width={220} height={220} unoptimized />
                <code aria-label="Clé de configuration" className="cle-2fa">{preparation.secret}</code>
              </div>
              <Form.Group className="my-3" controlId="mc-activation"><Form.Label>Code à 6 chiffres affiché par l’application</Form.Label>
                <Form.Control inputMode="numeric" autoComplete="one-time-code" required maxLength={7} pattern="[0-9 ]{6,7}" value={codeActivation} onChange={e => setCodeActivation(e.target.value)} /></Form.Group>
              <div className="d-flex gap-2 flex-wrap">
                <Button type="submit" size="sm" className="btn-facette" disabled={occupe}>Confirmer et activer</Button>
                <Button type="button" variant="ligne" size="sm" onClick={() => setPreparation(null)}>Annuler</Button>
              </div>
            </Form>
          ) : (
            <>
              <p><span className="statut st-refusee">Désactivée</span></p>
              <p className="text-brume">Ajoute un code temporaire à la connexion : même si votre mot de passe est volé, personne ne peut entrer sans votre téléphone.</p>
              <Button size="sm" className="btn-facette" onClick={preparer} disabled={occupe}>Activer la double authentification</Button>
            </>
          )}
        </div>
      </Col>

      <Col xl={6}>
        <div className="bloc">
          <h3>Face ID et clés d’accès</h3>
          {!personnel ? <p className="text-brume mb-0">Disponible avec un compte personnel.</p>
            : !moi.totpActif ? <p className="text-brume mb-0">Activez d’abord la double authentification : une clé d’accès se rajoute ensuite ici.</p>
            : (
              <>
                <p className="text-brume">Connectez-vous avec Face ID, l’empreinte ou le code PIN de votre appareil, sans mot de passe ni code. Votre mot de passe et vos codes restent votre solution de secours.</p>
                {cles && (cles.length ? (
                  <ul className="list-unstyled mb-3">
                    {cles.map(c => (
                      <li key={c.id} className="mb-2">
                        <b>{c.nom}</b> <span className="text-brume">· ajoutée le {dateHeureFr(c.creeLe)}{c.dernierUsage ? ` · utilisée le ${dateHeureFr(c.dernierUsage)}` : ' · jamais utilisée'}</span>{' '}
                        <Button type="button" variant="ligne" size="sm" onClick={() => { setASupprimer(aSupprimer === c.id ? null : c.id); setMdpSuppr(''); }}>Supprimer</Button>
                        {aSupprimer === c.id && (
                          <Form onSubmit={supprimerCle} className="mt-2">
                            <Form.Group className="mb-2" controlId={`mc-suppr-${c.id}`}><Form.Label>Mot de passe, pour confirmer</Form.Label>
                              <Form.Control type="password" autoComplete="current-password" required value={mdpSuppr} onChange={e => setMdpSuppr(e.target.value)} /></Form.Group>
                            <Button type="submit" variant="ligne" size="sm" disabled={occupe}>Supprimer cette clé</Button>
                          </Form>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : <p><span className="statut st-refusee">Aucune clé</span></p>)}
                {cleSupportee ? (
                  <Form onSubmit={ajouterCle}>
                    <Form.Group className="mb-3" controlId="mc-cle-nom"><Form.Label>Nom de la clé (par exemple « Téléphone »)</Form.Label>
                      <Form.Control maxLength={40} autoComplete="off" name="nom-cle-acces" value={nomCle} onChange={e => setNomCle(e.target.value)} /></Form.Group>
                    <Form.Group className="mb-3" controlId="mc-cle-mdp"><Form.Label>Mot de passe, pour confirmer</Form.Label>
                      <Form.Control type="password" autoComplete="current-password" required value={mdpCle} onChange={e => setMdpCle(e.target.value)} /></Form.Group>
                    <Button type="submit" size="sm" className="btn-facette" disabled={occupe}>Ajouter une clé d’accès</Button>
                  </Form>
                ) : <p className="text-brume mb-0">Ce navigateur ne gère pas les clés d’accès.</p>}
                <small className="text-brume d-block mt-3">Une clé d’accès ne fonctionne que sur l’adresse actuelle du site : si le site change de nom de domaine, il faudra la recréer.</small>
              </>
            )}
        </div>
      </Col>

      <Col xl={6}>
        <div className="bloc">
          <h3>Sessions</h3>
          <p className="text-brume">Une session dure 8 heures (14 jours si vous avez coché « Rester connecté »). Si vous avez oublié de vous déconnecter sur un autre ordinateur, fermez toutes les autres sessions de votre compte.</p>
          <Button variant="ligne" size="sm" onClick={fermerSessions} disabled={!personnel}>Déconnecter mes autres appareils</Button>
        </div>
      </Col>
    </Row>
  </>;
}

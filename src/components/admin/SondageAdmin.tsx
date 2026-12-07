'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { appel } from '@/lib/client';
import type { OptionSondage } from '@/lib/db';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

type Donnees = { options: OptionSondage[]; bulletins: number; suggestions: { texte: string; n: number }[] };

/** Résultats du sondage « Quel atelier voulez-vous ? » et gestion des thèmes proposés. */
export default function SondageAdmin() {
  const notifier = useToast();
  const [d, setD] = useState<Donnees | null>(null);
  const [nouveau, setNouveau] = useState('');
  const [err, setErr] = useState('');
  const [edition, setEdition] = useState<{ id: string; libelle: string } | null>(null);
  const [aSupprimer, setASupprimer] = useState<OptionSondage | null>(null);
  const [raz, setRaz] = useState(false);

  const charger = useCallback(async () => {
    const r = await appel<Donnees>('/api/admin/sondage');
    if (r.ok) setD(r.data); else notifier(r.status === 401 || r.status === 403 ? 'Session expirée : reconnectez-vous.' : (r.data.erreur ?? 'Chargement impossible.'), 'erreur');
  }, [notifier]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <p className="text-brume" role="status">Chargement…</p>;

  const action = async (corps: object, ok: string) => {
    const r = await appel('/api/admin/sondage', 'POST', corps);
    if (r.ok) { notifier(ok); await charger(); return true; }
    notifier(r.data.erreurs ? Object.values(r.data.erreurs)[0] : (r.data.erreur ?? 'Action impossible.'), 'erreur'); return false;
  };
  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (nouveau.trim().length < 3) { setErr('Saisissez un thème d’au moins 3 caractères.'); return; }
    if (await action({ action: 'ajouter', libelle: nouveau.trim() }, 'Thème ajouté.')) setNouveau('');
  };
  const sauver = async () => {
    if (!edition) return;
    const o = d.options.find(x => x.id === edition.id); if (!o) return;
    const r = await appel(`/api/admin/sondage/${edition.id}`, 'PUT', { libelle: edition.libelle, actif: o.actif });
    if (r.ok) { notifier('Thème modifié.'); setEdition(null); await charger(); } else notifier(r.data.erreurs ? Object.values(r.data.erreurs)[0] : (r.data.erreur ?? 'Modification impossible.'), 'erreur');
  };
  const basculerActif = async (o: OptionSondage) => {
    const r = await appel(`/api/admin/sondage/${o.id}`, 'PUT', { libelle: o.libelle, actif: !o.actif });
    if (r.ok) await charger(); else notifier(r.data.erreur ?? 'Modification impossible.', 'erreur');
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/sondage/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Thème supprimé.'); await charger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  const classement = [...d.options].sort((a, b) => b.votes - a.votes);
  const max = Math.max(1, ...classement.map(o => o.votes));

  return (
    <>
      <h2>Sondage « Quel atelier voulez-vous ? »</h2>
      <p className="sous">Les visiteurs choisissent jusqu’à 3 thèmes. Seul le bureau voit les résultats. Un vote par navigateur ; un nouveau vote remplace le précédent.</p>
      <div className="bloc h-auto mb-3" style={{ maxWidth: 760 }}>
        <h3>{d.bulletins} participant{d.bulletins > 1 ? 's' : ''}</h3>
        {d.bulletins === 0 ? <p className="text-brume">Aucun vote pour l’instant. Les thèmes les plus demandés apparaîtront ici.</p> : (
          <ol className="sondage-classement">
            {classement.map(o => (
              <li key={o.id} className={o.actif ? '' : 'inactif'}>
                <span className="sondage-nom">{o.libelle}{!o.actif && <small> (masqué)</small>}</span>
                <span className="sondage-barre" aria-hidden="true"><i style={{ width: `${(o.votes / max) * 100}%` }} /></span>
                <b>{o.votes}</b>
              </li>
            ))}
          </ol>
        )}
        {d.bulletins > 0 && <Button variant="ligne" size="sm" className="mt-2" onClick={() => setRaz(true)}>Remettre les votes à zéro</Button>}
      </div>

      {d.suggestions.length > 0 && (
        <div className="bloc h-auto mb-3" style={{ maxWidth: 760 }}>
          <h3>Idées proposées par les visiteurs</h3>
          <ul className="liste-gest">
            {d.suggestions.map(s => (
              <li key={s.texte}>
                <div><b>{s.texte}</b>{s.n > 1 && <small>Proposée par {s.n} personnes</small>}</div>
                <div className="act">
                  <Button variant="ligne" size="sm" onClick={() => void action({ action: 'adopter', texte: s.texte }, 'Idée ajoutée aux thèmes du sondage.')}>Ajouter aux thèmes</Button>
                  <Button variant="ligne" size="sm" onClick={() => void action({ action: 'ecarter', texte: s.texte }, 'Idée écartée.')}>Écarter</Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3>Thèmes proposés</h3>
      <Form onSubmit={ajouter} noValidate style={{ maxWidth: 760 }} className="mb-2">
        <Form.Label htmlFor="so-nouveau">Ajouter un thème</Form.Label>
        <div className="d-flex gap-2 flex-wrap">
          <Form.Control id="so-nouveau" style={{ flex: '1 1 240px' }} value={nouveau} maxLength={80} isInvalid={!!err} onChange={e => setNouveau(e.target.value)} />
          <Button type="submit" size="sm" className="btn-facette">Ajouter</Button>
        </div>
        {err && <div className="erreur-champ">{err}</div>}
      </Form>
      <ul className="liste-gest">
        {d.options.map(o => (
          <li key={o.id}>
            {edition?.id === o.id ? (
              <div className="d-flex gap-2 flex-wrap w-100">
                <Form.Control aria-label="Nom du thème" style={{ flex: '1 1 240px' }} value={edition.libelle} maxLength={80} onChange={e => setEdition({ id: o.id, libelle: e.target.value })} />
                <Button size="sm" className="btn-facette" onClick={() => void sauver()}>Enregistrer</Button>
                <Button variant="ligne" size="sm" onClick={() => setEdition(null)}>Annuler</Button>
              </div>
            ) : (<>
              <div><b>{o.libelle}</b><small>{o.actif ? 'Visible dans le sondage' : 'Masqué : plus proposé aux visiteurs, votes conservés'}</small></div>
              <div className="act">
                <Button variant="ligne" size="sm" onClick={() => setEdition({ id: o.id, libelle: o.libelle })}>Modifier</Button>
                <Button variant="ligne" size="sm" onClick={() => void basculerActif(o)}>{o.actif ? 'Masquer' : 'Afficher'}</Button>
                <Button variant="ligne" size="sm" onClick={() => setASupprimer(o)}>Supprimer</Button>
              </div>
            </>)}
          </li>
        ))}
        {!d.options.length && <li><small>Aucun thème : le sondage est caché sur le site tant que vous n’en ajoutez pas.</small></li>}
      </ul>
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce thème ?" libelle="Supprimer" message="Les votes déjà reçus pour ce thème seront perdus. Pour le retirer du sondage sans perdre les votes, utilisez « Masquer »."
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
      <ConfirmationModal ouvert={raz} titre="Remettre les votes à zéro ?" libelle="Remettre à zéro" message="Tous les votes et idées proposées seront effacés. Les thèmes restent. Cette action est définitive."
        onConfirmer={async () => { setRaz(false); await action({ action: 'raz', confirmer: true }, 'Votes remis à zéro.'); }} onAnnuler={() => setRaz(false)} />
    </>
  );
}

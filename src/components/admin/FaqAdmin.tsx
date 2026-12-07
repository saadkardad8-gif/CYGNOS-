'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { appel, dateHeureFr } from '@/lib/client';
import type { ReponseFaq } from '@/lib/db';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

/** Question posée aux visiteurs dans la FAQ du site et réponses reçues (anonymes). */
export default function FaqAdmin() {
  const notifier = useToast();
  const [reponses, setReponses] = useState<ReponseFaq[] | null>(null);
  const [question, setQuestion] = useState('');
  const [err, setErr] = useState('');
  const [aSupprimer, setASupprimer] = useState<ReponseFaq | null>(null);

  const charger = useCallback(async () => {
    const r = await appel<{ question: string; reponses: ReponseFaq[] }>('/api/admin/faq');
    if (r.ok) { setReponses(r.data.reponses); setQuestion(q => q || r.data.question); }
    else notifier(r.status === 401 || r.status === 403 ? 'Session expirée : reconnectez-vous.' : (r.data.erreur ?? 'Chargement impossible.'), 'erreur');
  }, [notifier]);
  useEffect(() => { void charger(); }, [charger]);
  if (!reponses) return <p className="text-brume" role="status">Chargement…</p>;

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const r = await appel('/api/admin/faq', 'PUT', { question });
    if (r.ok) notifier(question.trim() ? 'Question enregistrée.' : 'Question retirée du site.'); else setErr(r.data.erreurs?.question ?? r.data.erreur ?? 'Enregistrement impossible.');
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/faq/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Réponse supprimée.'); await charger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return (
    <>
      <h2>Question du club</h2>
      <p className="sous">Cette question s’affiche en haut de la FAQ du site. Les visiteurs y répondent anonymement ; leurs réponses apparaissent ci-dessous et sont effacées au bout de 6 mois.</p>
      <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
        <Form.Label htmlFor="fq-admin">Question posée aux visiteurs</Form.Label>
        <div className="d-flex gap-2 flex-wrap">
          <Form.Control id="fq-admin" style={{ flex: '1 1 300px' }} value={question} maxLength={200} isInvalid={!!err} onChange={e => setQuestion(e.target.value)} aria-describedby="fq-admin-aide" />
          <Button type="submit" size="sm" className="btn-facette">Enregistrer</Button>
        </div>
        {err && <div className="erreur-champ">{err}</div>}
        <Form.Text id="fq-admin-aide" className="text-brume">Laissez le champ vide pour cacher la question sur le site.</Form.Text>
      </Form>
      <h3 className="mt-4">{reponses.length} réponse{reponses.length > 1 ? 's' : ''}</h3>
      <ul className="liste-gest mt-2">
        {reponses.length ? reponses.map(r => (
          <li key={r.id}>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}><span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{r.texte}</span><small>{dateHeureFr(r.creeLe)}</small></div>
            <div className="act"><Button variant="ligne" size="sm" onClick={() => setASupprimer(r)}>Supprimer</Button></div>
          </li>
        )) : <li><small>Aucune réponse pour l’instant.</small></li>}
      </ul>
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cette réponse ?" libelle="Supprimer" message="Elle sera effacée définitivement."
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

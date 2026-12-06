'use client';
import { useEffect, useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';

export default function ReboursAdmin() {
  const notifier = useToast();
  const [date, setDate] = useState('');
  const [titre, setTitre] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [pret, setPret] = useState(false);
  useEffect(() => {
    void appel('/api/admin/rebours').then(r => { if (r.ok) { const d = r.data.rebours as { date?: string; titre?: string } | undefined; setDate(d?.date ?? ''); setTitre(d?.titre ?? ''); } setPret(true); });
  }, []);
  const enregistrer = async (d: string, t: string, message: string) => {
    const r = await appel('/api/admin/rebours', 'PUT', { date: d, titre: t });
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    setErr({}); setDate(d); setTitre(t); notifier(message);
  };
  const vider = () => { void enregistrer('', '', 'Compte à rebours vidé : la carte affiche « Date bientôt annoncée ».'); };
  if (!pret) return null;
  return (
    <div className="bloc h-auto mb-4" style={{ maxWidth: 760 }}>
      <h3>Compte à rebours de l’accueil</h3>
      <p className="text-brume">Tant que la date est vide, la carte de l’accueil affiche « Date bientôt annoncée ». Renseignez une date pour lancer le décompte en jours ; il s’arrête de lui-même une fois la date passée.</p>
      <Form noValidate onSubmit={e => { e.preventDefault(); void enregistrer(date, titre, date ? 'Compte à rebours enregistré.' : 'Compte à rebours vidé.'); }}>
        <Row className="g-3">
          <Col sm={5}><Form.Label htmlFor="rb-date">Date de la prochaine rencontre</Form.Label><Form.Control id="rb-date" type="date" value={date} isInvalid={!!err.date} onChange={e => setDate(e.target.value)} /><Form.Control.Feedback type="invalid">{err.date}</Form.Control.Feedback></Col>
          <Col sm={7}><Form.Label htmlFor="rb-titre">Libellé <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="rb-titre" value={titre} maxLength={80} placeholder="Prochaine rencontre" isInvalid={!!err.titre} onChange={e => setTitre(e.target.value)} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
          <Col xs={12} className="d-flex gap-2 flex-wrap">
            <Button type="submit" size="sm" className="btn-facette">Enregistrer</Button>
            <Button variant="ligne" size="sm" onClick={vider} disabled={!date && !titre}>Vider le compte à rebours</Button>
          </Col>
        </Row>
      </Form>
    </div>
  );
}

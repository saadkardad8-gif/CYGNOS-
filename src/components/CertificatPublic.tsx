import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { verifierCertificat } from '@/lib/certificats';
import { ipDeEntetes } from '@/lib/limite';
import BoutonImprimer from './BoutonImprimer';

const dateFr = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/** Page publique de vérification : formulaire (sans JavaScript) et résultat. Rendue côté serveur, jamais indexée. */
export default async function CertificatPublic({ code }: { code?: string }) {
  const saisi = (code ?? '').slice(0, 40);
  const r = saisi.trim() ? verifierCertificat(saisi, ipDeEntetes(await headers())) : null;
  return (
    <main id="contenu" className="cert-page">
      <div className="cert-contenu">
        <Link className="cert-retour no-print" href="/">← Retour au site</Link>
        <h1 className="cert-titre no-print">Vérifier un certificat</h1>
        <p className="chapo no-print">Saisissez le code inscrit sur le certificat CYGNOS pour confirmer qu’il est authentique.</p>
        <form className="cert-form no-print" action="/certificat" method="get">
          <label htmlFor="cert-code">Code du certificat</label>
          <div>
            <input id="cert-code" name="code" defaultValue={saisi} placeholder="CYG-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} />
            <button type="submit" className="btn btn-primary btn-facette">Vérifier</button>
          </div>
        </form>

        {r?.etat === 'valide' && (
          <section className="cert-carte valide" role="status" aria-label="Certificat authentique">
            <header>
              <Image src="/images/cygnos-loup-logo.webp" alt="" width={300} height={292} />
              <div><b>CYGNOS</b><span>Club de cybersécurité de l’ISGA</span></div>
            </header>
            <p className="cert-etat">Certificat authentique</p>
            <p className="cert-qui">Ce certificat atteste que</p>
            <p className="cert-nom">{r.nom}</p>
            <p className="cert-qui">a suivi la formation</p>
            <p className="cert-formation">{r.formation}</p>
            {r.details && <p className="cert-details">{r.details}</p>}
            <dl>
              <div><dt>Délivré le</dt><dd>{dateFr(r.dateDelivrance)}</dd></div>
              <div><dt>Code</dt><dd className="cert-codetxt">{r.code}</dd></div>
            </dl>
            <BoutonImprimer />
          </section>
        )}
        {r?.etat === 'revoque' && (
          <section className="cert-carte revoque" role="status">
            <p className="cert-etat">Certificat révoqué</p>
            <p>Le code <b className="cert-codetxt">{r.code}</b> existe, mais le club a retiré ce certificat. Il n’est plus valable. Pour en savoir plus, écrivez au bureau de CYGNOS.</p>
          </section>
        )}
        {r?.etat === 'inconnu' && (
          <section className="cert-carte inconnu" role="status">
            <p className="cert-etat">Aucun certificat trouvé</p>
            <p>Ce code ne correspond à aucun certificat. Vérifiez qu’il est recopié en entier (12 caractères après « CYG ») et sans erreur, puis réessayez.</p>
          </section>
        )}
        {r?.etat === 'limite' && (
          <section className="cert-carte inconnu" role="status">
            <p className="cert-etat">Trop de vérifications</p>
            <p>Réessayez dans {Math.max(1, Math.ceil(r.secondes / 60))} minute(s).</p>
          </section>
        )}
      </div>
    </main>
  );
}

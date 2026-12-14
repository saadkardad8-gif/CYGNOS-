'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DOMAINES } from '@/lib/data';
import { aujourdhuiMaroc } from '@/lib/dates';

export type DonneesTerminal = {
  equipe: { nom: string; role: string }[];
  evenements: { titre: string; type: string; date: string; lieu: string }[];
  nbRessources: number;
};
type Ligne = { t: 'cmd' | 'out'; texte: string; c?: 'ok' | 'mut' | 'ambre' | 'err' };

const dateFr = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return isNaN(d.getTime()) ? 'date à venir' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};
const SECTIONS: Record<string, [string, string]> = {
  accueil: ['accueil', 'l’accueil'], apropos: ['apropos', 'À propos'], domaines: ['domaines', 'les domaines'], actualites: ['actualites', 'les actualités'],
  evenements: ['evenements', 'les événements'], arene: ['arene', 'la Cyber Arena'], arena: ['arene', 'la Cyber Arena'], quiz: ['quiz', 'le quiz'],
  ressources: ['ressources', 'les ressources'], lab: ['cyberlab', 'le Cyber Lab'], cyberlab: ['cyberlab', 'le Cyber Lab'], equipe: ['equipe', 'l’équipe'],
  join: ['rejoindre', 'le formulaire de candidature'], rejoindre: ['rejoindre', 'le formulaire de candidature']
};
const COMMANDES = ['help', 'about', 'team', 'events', 'domains', 'resources', 'join', 'open', 'certificat', 'whoami', 'date', 'clear'];
const PUCES = ['help', 'team', 'events', 'join'];

const aller = (id: string) => {
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' }), 450);
};

export default function TerminalAccueil({ equipe, evenements, nbRessources }: DonneesTerminal) {
  const accueil: Ligne[] = [
    { t: 'out', texte: 'CYGNOS — club de cybersécurité de l’ISGA', c: 'ok' },
    { t: 'out', texte: 'Tapez « help » pour voir les commandes, ou touchez une suggestion ci-dessous.', c: 'mut' }
  ];
  const [lignes, setLignes] = useState<Ligne[]>(accueil);
  const [saisie, setSaisie] = useState('');
  const [occupe, setOccupe] = useState(false);
  const historique = useRef<string[]>([]);
  const position = useRef(-1);
  const corps = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const routeur = useRouter();

  useEffect(() => { const el = corps.current; if (el) el.scrollTop = el.scrollHeight; }, [lignes, occupe]);

  const sortie = (...l: (string | [string, Ligne['c']])[]): Ligne[] => l.map(x => typeof x === 'string' ? { t: 'out', texte: x } : { t: 'out', texte: x[0], c: x[1] });

  const executer = useCallback(async (brut: string) => {
    const texte = brut.trim().replace(/\s+/g, ' ');
    const eco: Ligne = { t: 'cmd', texte: brut.trim().slice(0, 120) };
    if (!texte) { setLignes(l => [...l, { t: 'cmd', texte: '' }]); return; }
    historique.current = [texte, ...historique.current.filter(h => h !== texte)].slice(0, 30);
    position.current = -1;
    const [mot, ...args] = texte.split(' ');
    const cmd = mot.toLowerCase();
    const ajouter = (...l: Ligne[]) => setLignes(p => [...p, eco, ...l].slice(-150));

    switch (cmd) {
      case 'help': case 'aide': case '?':
        return ajouter(...sortie(
          ['Commandes disponibles :', 'ok'],
          '  about          qui sommes-nous',
          '  team           le bureau du club',
          '  events         les prochains événements',
          '  domains        les domaines que l’on explore',
          '  resources      ressources pour apprendre',
          '  join           rejoindre le club',
          '  open <section> aller à une section (ex. open arene)',
          '  certificat <code>  vérifier un certificat',
          '  clear          vider l’écran'
        ));
      case 'about':
        return ajouter(...sortie(
          'CYGNOS est le club de cybersécurité de l’ISGA (Institut supérieur d’ingénierie et des affaires).',
          'Au programme : ateliers, défis CTF, conférences et un laboratoire isolé pour s’entraîner.',
          ['Ouvert à tous les niveaux. Tapez « join » pour candidater.', 'mut']
        ));
      case 'team': case 'equipe': case 'équipe':
        return ajouter(...(equipe.length ? [...sortie(['Le bureau :', 'ok']), ...equipe.map<Ligne>(m => ({ t: 'out', texte: `  ${m.nom.padEnd(24)} ${m.role}` }))] : sortie('Le bureau sera présenté bientôt.')));
      case 'events': case 'evenements': case 'événements': {
        const aVenir = evenements.filter(e => !e.date || e.date >= aujourdhuiMaroc()).slice(0, 5);
        return ajouter(...(aVenir.length
          ? [...sortie(['Prochains événements :', 'ok']), ...aVenir.flatMap<Ligne>(e => [{ t: 'out', texte: `  ${e.titre}` }, { t: 'out', texte: `    ${e.type} · ${e.date ? dateFr(e.date) : 'date à venir'} · ${e.lieu || 'lieu à préciser'}`, c: 'mut' }])]
          : sortie('Aucun événement annoncé pour le moment. Revenez bientôt.')));
      }
      case 'domains': case 'domaines':
        return ajouter(...sortie(['Domaines explorés :', 'ok'], ...DOMAINES.map(d => `  • ${d.titre}`)));
      case 'resources': case 'ressources':
        aller('ressources');
        return ajouter(...sortie(nbRessources ? `${nbRessources} ressource(s) sélectionnées par le bureau : cours, outils, plateformes.` : 'Les ressources arrivent bientôt.', ['Ouverture de la section Ressources…', 'mut']));
      case 'join': case 'rejoindre':
        aller('rejoindre');
        return ajouter(...sortie(
          ['Rejoindre CYGNOS :', 'ok'],
          '  1. Remplissez le formulaire de candidature (2 minutes).',
          '  2. Téléchargez le fichier récapitulatif.',
          '  3. Le bureau vous répond.',
          ['Ouverture du formulaire…', 'mut']
        ));
      case 'open': case 'goto': case 'cd': {
        const cle = (args[0] ?? '').toLowerCase().replace(/^\//, '');
        const s = SECTIONS[cle];
        if (!s) return ajouter(...sortie([`Section inconnue. Essayez : ${['accueil', 'apropos', 'domaines', 'evenements', 'arene', 'ressources', 'lab', 'equipe', 'join'].join(', ')}.`, 'err']));
        aller(s[0]);
        return ajouter(...sortie([`Ouverture de ${s[1]}…`, 'mut']));
      }
      case 'certificat': case 'certificate': case 'verify': case 'verifier': case 'vérifier': {
        const code = args.join('').slice(0, 40);
        if (!code) return ajouter(...sortie(['Usage : certificat CYG-XXXX-XXXX-XXXX', 'ambre']));
        setLignes(p => [...p, eco]); setOccupe(true);
        try {
          const r = await fetch(`/api/certificats/${encodeURIComponent(code)}`, { cache: 'no-store' });
          const d = await r.json().catch(() => ({})) as { valide?: boolean; revoque?: boolean; erreur?: string; nom?: string; formation?: string; date?: string; code?: string };
          if (r.status === 429) setLignes(p => [...p, ...sortie([d.erreur ?? 'Trop de vérifications. Réessayez plus tard.', 'ambre'])]);
          else if (d.valide) setLignes(p => [...p, ...sortie(['✔ Certificat authentique', 'ok'], `  Membre     ${d.nom}`, `  Formation  ${d.formation}`, `  Délivré le ${d.date ? dateFr(d.date) : ''}`, `  Code       ${d.code}`)]);
          else if (d.revoque) setLignes(p => [...p, ...sortie(['✖ Ce certificat a été révoqué par le club.', 'ambre'])]);
          else setLignes(p => [...p, ...sortie(['✖ Aucun certificat ne correspond à ce code.', 'err'])]);
        } catch { setLignes(p => [...p, ...sortie(['Connexion impossible. Réessayez.', 'err'])]); }
        setOccupe(false);
        return;
      }
      case 'whoami': return ajouter(...sortie('visiteur — futur membre de CYGNOS ?'));
      case 'date': return ajouter(...sortie(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Casablanca' })));
      case 'ls': return ajouter(...sortie('about.txt  equipe.txt  evenements.txt  flag.txt'));
      case 'cat': return ajouter(...sortie(/flag/i.test(args[0] ?? '') ? ['Permission refusée. Le vrai défi t’attend dans la Cyber Arena : tape « open arene ».', 'ambre'] : ['Fichier introuvable.', 'err']));
      case 'sudo': return ajouter(...sortie(['Bien tenté. Ici, on apprend à défendre, pas à devenir root. 😉', 'ambre']));
      case 'clear': case 'cls': setLignes([]); return;
      default: {
        const proche = COMMANDES.find(c => c.startsWith(cmd.slice(0, 2)));
        return ajouter(...sortie([`${cmd.slice(0, 30)} : commande introuvable.${proche ? ` Vouliez-vous dire « ${proche} » ?` : ''} Tapez « help ».`, 'err']));
      }
    }
  }, [equipe, evenements, nbRessources]);

  /** Bouton « Actualiser » : efface l'écran et l'historique, remet le message d'accueil et recharge les données publiques (équipe, événements). */
  const actualiser = () => {
    setLignes(accueil); setSaisie(''); setOccupe(false); historique.current = []; position.current = -1;
    routeur.refresh();
    champ.current?.focus({ preventScroll: true });
  };

  const envoyer = (e: React.FormEvent) => { e.preventDefault(); if (occupe) return; const v = saisie; setSaisie(''); void executer(v); };
  const touche = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); const h = historique.current; if (!h.length) return; position.current = Math.min(position.current + 1, h.length - 1); setSaisie(h[position.current]); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); position.current = Math.max(position.current - 1, -1); setSaisie(position.current < 0 ? '' : historique.current[position.current]); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const v = saisie.trim().toLowerCase(); if (!v || v.includes(' ')) return;
      const c = COMMANDES.filter(x => x.startsWith(v)); if (c.length === 1) setSaisie(c[0] + ' ');
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLignes([]); }
  };

  return (
    <div className="console term" onClick={() => { if (!getSelection()?.toString()) champ.current?.focus({ preventScroll: true }); }}>
      <div className="console-bar"><i /><i /><i /><span>cygnos@club — terminal interactif</span>
        <button type="button" className="term-refresh" onClick={e => { e.stopPropagation(); actualiser(); }} aria-label="Actualiser le terminal : vider l’écran et recharger les données" title="Actualiser le terminal">↻ Actualiser</button>
      </div>
      <div className="term-corps" ref={corps} role="log" aria-live="polite" aria-label="Sortie du terminal">
        {lignes.map((l, i) => l.t === 'cmd'
          ? <div key={i}><span className="c-ok">visiteur@cygnos:~$ </span>{l.texte}</div>
          : <div key={i} className={l.c ? `c-${l.c}` : undefined}>{l.texte}</div>)}
        {occupe && <div className="c-mut">Vérification en cours…</div>}
      </div>
      <form className="term-saisie" onSubmit={envoyer}>
        <label htmlFor="term-entree" className="c-ok">visiteur@cygnos:~$</label>
        <input id="term-entree" ref={champ} value={saisie} onChange={e => setSaisie(e.target.value)} onKeyDown={touche} maxLength={120}
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send" placeholder="tapez help" aria-describedby="term-aide" />
      </form>
      <div className="term-puces" id="term-aide">
        <span className="sr-only-cy">Suggestions de commandes :</span>
        {PUCES.map(p => <button key={p} type="button" className="tag" disabled={occupe} onClick={e => { e.stopPropagation(); void executer(p); }}>{p}</button>)}
      </div>
    </div>
  );
}

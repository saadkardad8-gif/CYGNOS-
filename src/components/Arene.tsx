'use client';
import { useState } from 'react';
import { Button, Col, Container, Form, Row } from 'react-bootstrap';
import { DEFI_B64, DEFI_FLAG } from '@/lib/data';
import { useToast } from './ToastProvider';

const CATEGORIES = ['Web', 'Cryptographie', 'Forensique', 'Rétro-ingénierie', 'OSINT', 'Réseau', 'Autres'];

type Defi = { cmd: string; sortie: string; mission: string; flag: string; indice: string };

/** Un petit défi d'initiation par catégorie : on lit la sortie du terminal, on trouve, on valide. */
const DEFIS: Record<string, Defi> = {
  Cryptographie: { cmd: 'cat message_intercepte.txt', sortie: DEFI_B64, mission: 'un message a été intercepté. Retrouvez le drapeau qu’il contient.', flag: DEFI_FLAG,
    indice: 'Indice : ce texte se termine par des signes « = ». C’est un encodage très courant, qui n’est pas un chiffrement.' },
  Web: { cmd: 'curl -s cygnos.lab/connexion',
    sortie: '<form action="/login" method="post">\n  <input name="email"> <input name="mdp" type="password">\n</form>\n<!-- TODO : retirer avant la mise en ligne\n     test interne : CYGNOS{commentaire_oublie} -->',
    mission: 'un développeur a laissé une note dans le code de la page. Retrouvez le drapeau.', flag: 'CYGNOS{commentaire_oublie}',
    indice: 'Indice : les commentaires HTML ne s’affichent pas à l’écran, mais ils restent lisibles dans le code source.' },
  Forensique: { cmd: 'grep sshd auth.log | tail -4',
    sortie: '02:14:07 sshd[812]: Failed password for root from 198.51.100.7\n02:14:19 sshd[812]: Failed password for admin from 203.0.113.45\n02:14:26 sshd[812]: Failed password for admin from 203.0.113.45\n02:14:31 sshd[812]: Accepted password for admin from 203.0.113.45',
    mission: 'quelle adresse IP a fini par entrer ? Le drapeau est CYGNOS{ip} avec des tirets à la place des points.', flag: 'CYGNOS{203-0-113-45}',
    indice: 'Indice : cherchez la ligne « Accepted », puis écrivez l’adresse en remplaçant chaque point par un tiret.' },
  'Rétro-ingénierie': { cmd: 'cat verifier.py',
    sortie: 'def verifier(saisie):\n    secret = "DZHOPT|sfwfstf`gbdjmf~"\n    return saisie == "".join(chr(ord(c) - 1) for c in secret)',
    mission: 'le programme compare votre saisie à un texte transformé. Retrouvez la saisie attendue.', flag: 'CYGNOS{reverse_facile}',
    indice: 'Indice : le programme enlève 1 au code de chaque lettre. Refaites l’opération dans l’autre sens : « D » devient « C ».' },
  OSINT: { cmd: 'osint profil --public lina_secu',
    sortie: 'Nom d’utilisateur : lina_secu\nBio : étudiante à l’ISGA, passionnée de CTF\nNée en 2004 · Casablanca\n(profil fictif)',
    mission: 'ce profil public en dit déjà beaucoup. Le drapeau est CYGNOS{identifiant_année}.', flag: 'CYGNOS{lina_secu_2004}',
    indice: 'Indice : tout est dans la bio publique : le nom d’utilisateur, puis l’année de naissance, reliés par un tiret bas.' },
  Réseau: { cmd: 'nmap -sV 192.168.1.10',
    sortie: 'PORT      ÉTAT   SERVICE\n22/tcp    open   ssh      (chiffré)\n23/tcp    open   telnet   (en clair)\n80/tcp    open   http\n3306/tcp  open   mysql',
    mission: 'quel service transmet tout en clair et ne devrait plus être exposé ? Le drapeau est CYGNOS{service-port}.', flag: 'CYGNOS{telnet-23}',
    indice: 'Indice : ce service envoie identifiants et commandes sans chiffrement. Son remplaçant moderne s’appelle SSH.' }
};

/** Écran « face à face » de la catégorie Autres : le domaine à gauche, son lien avec la cybersécurité à droite. */
const LIENS_CYBER = [
  { domaine: 'Web', role: 'Protéger les sites et les applications, la première cible des attaquants.', defense: 'Corriger les failles (injection SQL, XSS, accès non contrôlés) avant qu’elles soient exploitées.', outils: ['Burp Suite', 'OWASP Top 10'] },
  { domaine: 'Forensique', role: 'Enquêter après un incident pour comprendre ce qui s’est passé.', defense: 'Conserver les preuves, reconstituer la chronologie et trouver comment l’attaquant est entré.', outils: ['Autopsy', 'Volatility'] },
  { domaine: 'Rétro-ingénierie', role: 'Analyser un programme sans son code source pour savoir ce qu’il fait.', defense: 'Décortiquer un logiciel malveillant pour le détecter et le neutraliser.', outils: ['Ghidra'] },
  { domaine: 'OSINT', role: 'Collecter des informations publiques, comme le ferait un attaquant avant de passer à l’action.', defense: 'Mesurer ce que l’organisation expose (e-mails, fuites, réseaux sociaux) et le réduire.', outils: ['Recherche en sources ouvertes'] },
  { domaine: 'Réseau', role: 'Surveiller et sécuriser les échanges entre les machines.', defense: 'Repérer le trafic suspect, configurer les pare-feux et fermer les ports inutiles.', outils: ['Wireshark', 'Nmap'] }
] as const;

export default function Arene() {
  const notifier = useToast();
  const [flag, setFlag] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const [indice, setIndice] = useState(false);
  const [categorie, setCategorie] = useState('Cryptographie');
  const [lien, setLien] = useState(0);
  const choisi = LIENS_CYBER[lien];

  const defi = DEFIS[categorie];
  const changer = (c: string) => { setCategorie(c); setFlag(''); setMsg(null); setIndice(false); };
  const valider = (e: React.FormEvent) => {
    e.preventDefault();
    const v = flag.trim();
    if (!defi) return;
    if (!v) return setMsg({ ok: false, texte: 'Saisissez un drapeau avant de valider.' });
    const net = (t: string) => t.toLowerCase().replace(/[^a-z0-9{}]/g, ''); // majuscules, espaces, tirets et points ignorés
    if (net(v) === net(defi.flag)) { setMsg({ ok: true, texte: 'Bravo ! Drapeau valide. Rejoignez le club pour les défis suivants.' }); notifier('Défi réussi : drapeau valide.'); }
    else setMsg({ ok: false, texte: 'Ce n’est pas le bon drapeau. Vérifiez le format CYGNOS{…} et réessayez.' });
  };

  return (
    <section className="sec fond" id="arene" data-section="evenements" aria-labelledby="t-arene">
      <Container>
        <Row className="gx-lg-5 gy-5 align-items-center">
          <Col lg={6}>
            <h2 className="h2 arene-titre" id="t-arene">ENTREZ DANS L'ARÈNE CYBER</h2>
            <p className="chapo">La Cyber Arena, ce sont nos défis de type CTF (Capture The Flag) : on cherche une faille, un secret ou un indice caché, et on valide sa trouvaille avec un drapeau.</p>
            <div className="cats" role="group" aria-label="Catégories de défis">
              {CATEGORIES.map(c => <button className={`tag${categorie === c ? ' actif' : ''}`} type="button" key={c} aria-pressed={categorie === c} onClick={() => changer(c)}>{c}</button>)}
            </div>
            <ul className="regles">
              <li>Jouez seul ou en équipe.</li>
              <li>Les drapeaux ont toujours la forme CYGNOS{'{…}'}.</li>
              <li>Aucune attaque hors du périmètre fourni.</li>
            </ul>
          </Col>
          <Col lg={6} aria-live="polite">
            {defi ? <>
            <div className="console">
              <div className="console-bar"><i /><i /><i /><span>{categorie === 'Cryptographie' ? 'cyber-arena — défi d’initiation' : `cyber-arena — ${categorie.toLowerCase()} · exemple`}</span></div>
              <div className="console-corps">
                <span className="c-ok">cyber-arena@defi:~$</span> {defi.cmd}{'\n'}
                <span className="c-ambre">{defi.sortie}</span>{'\n\n'}
                <span className="c-mut">Mission : {defi.mission}{'\n'}Niveau : initiation.</span>
              </div>
              <Form className="defi" onSubmit={valider} noValidate>
                <Form.Label htmlFor="defi-flag" className="text-brume small">Votre drapeau</Form.Label>
                <div className="d-flex gap-2 flex-wrap">
                  <Form.Control id="defi-flag" className="flex-grow-1" style={{ flexBasis: 220 }} value={flag} onChange={e => setFlag(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="CYGNOS{...}" />
                  <Button type="submit" size="sm" className="btn-facette">Valider</Button>
                </div>
                <button type="button" className="lien-btn mt-2" onClick={() => { setIndice(true); setMsg({ ok: false, texte: defi.indice }); }}>
                  {indice ? 'Indice affiché' : 'Afficher un indice'}
                </button>
                <p className={`res${msg ? (msg.ok ? ' ok' : ' ko') : ''}`} role="status">{msg?.texte}</p>
              </Form>
            </div>
            </> : categorie === 'Autres' ? <div className="console face-a-face">
              <div className="console-bar"><i /><i /><i /><span>cyber-arena — autres domaines</span></div>
              <div className="faf-corps">
                <div className="faf-gauche" role="group" aria-label="Domaines">
                  <p className="faf-titre">Domaine</p>
                  {LIENS_CYBER.map((l, i) => <button type="button" key={l.domaine} className={`faf-item${lien === i ? ' actif' : ''}`} aria-pressed={lien === i} onClick={() => setLien(i)}>{l.domaine}</button>)}
                </div>
                <div className="faf-droite">
                  <p className="faf-titre">Lien avec la cybersécurité</p>
                  <h3>{choisi.domaine}</h3>
                  <p>{choisi.role}</p>
                  <p className="faf-def"><b>Côté défense</b>{choisi.defense}</p>
                  <div className="faf-outils">{choisi.outils.map(o => <span key={o}>{o}</span>)}</div>
                </div>
              </div>
            </div> : <div className="console defi-indisponible">
              <div className="console-bar"><i /><i /><i /><span>cyber-arena — {categorie}</span></div>
              <div className="console-corps"><p>Aucun défi n’est encore disponible dans cette catégorie. Choisissez la cryptographie pour essayer le défi d’initiation.</p></div>
            </div>}
          </Col>
        </Row>
      </Container>
    </section>
  );
}

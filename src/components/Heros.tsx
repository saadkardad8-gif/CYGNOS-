'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import Bouclier3D from './Bouclier3D';
import TitreFrappe from './TitreFrappe';
import { appareilLeger } from '@/lib/perf';

/** Maillage en facettes : écho au loup du logo, réagit au pointeur. Une seule séquence d’apparition au chargement.
 *  Allégé : 30 images/s, moins de points (encore moins sur un appareil modeste), distances au carré, traits regroupés par niveau d’opacité. */
function Maillage({ cible }: { cible: React.RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, hero = cible.current; if (!cv || !hero) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches, leger = appareilLeger();
    let W = 0, H = 0, actif = true, raf = 0, dernier = 0, souris = { x: -999, y: -999 }, centre = { x: 0, y: 0 };
    let pts: { x: number; y: number; vx: number; vy: number }[] = [];
    const t0 = performance.now(), L = 150, L2 = L * L, NIV = 5;

    const taille = () => {
      const r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5); // traits fins sur fond sombre : inutile de dessiner en 2x
      W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      const b = hero.querySelector('.bouclier')?.getBoundingClientRect();
      centre = b ? { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2 } : { x: W / 2, y: H / 2 };
      const n = Math.round(Math.min(leger ? 38 : 75, (W * H) / (leger ? 20000 : 15000)));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3 }));
    };
    const dessiner = (now: number) => {
      const reveal = reduit ? 9999 : ((now - t0) / 1900) * Math.hypot(W, H), reveal2 = reveal * reveal, S = 170, S2 = S * S;
      ctx.clearRect(0, 0, W, H);
      const traits: number[][] = Array.from({ length: NIV }, () => []);
      const prox = pts.map(p => Math.max(0, 1 - Math.sqrt((p.x - souris.x) ** 2 + (p.y - souris.y) ** 2) / S));
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        if (!reduit) { a.x += a.vx; a.y += a.vy; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1; }
        if ((a.x - centre.x) ** 2 + (a.y - centre.y) ** 2 > reveal2) continue;
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > L2 || (b.x - centre.x) ** 2 + (b.y - centre.y) ** 2 > reveal2) continue;
          const alpha = (1 - Math.sqrt(d2) / L) * (0.2 + Math.max(prox[i], prox[j]) * 0.65);
          traits[Math.min(NIV - 1, Math.floor(alpha * NIV / 0.85))].push(a.x, a.y, b.x, b.y);
        }
      }
      ctx.lineWidth = 0.8;
      for (let k = 0; k < NIV; k++) {
        const t = traits[k]; if (!t.length) continue;
        ctx.strokeStyle = `rgba(148,224,76,${(((k + 0.5) / NIV) * 0.85).toFixed(2)})`; ctx.beginPath();
        for (let m = 0; m < t.length; m += 4) { ctx.moveTo(t[m], t[m + 1]); ctx.lineTo(t[m + 2], t[m + 3]); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(185,255,112,0.55)';
      for (let i = 0; i < pts.length; i++) { const a = pts[i]; if ((a.x - centre.x) ** 2 + (a.y - centre.y) ** 2 <= reveal2) ctx.fillRect(a.x - 1.2, a.y - 1.2, 2.4, 2.4); }
    };
    const boucle = (now: number) => { raf = requestAnimationFrame(boucle); if (!actif || document.hidden || now - dernier < 33) return; dernier = now; dessiner(now); };
    const bouge = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); souris = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const quitte = () => { souris = { x: -999, y: -999 }; };
    const redim = () => { taille(); if (reduit) dessiner(0); };

    taille(); addEventListener('resize', redim);
    if (!leger) { hero.addEventListener('pointermove', bouge, { passive: true }); hero.addEventListener('pointerleave', quitte); }
    const obs = new IntersectionObserver(es => { actif = es[0].isIntersecting; }); obs.observe(hero);
    if (reduit) dessiner(0); else raf = requestAnimationFrame(boucle);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', redim); hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerleave', quitte); obs.disconnect(); };
  }, [cible]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** Effet « 4D » : lumière verte qui suit le pointeur, étincelles qui sortent des yeux du loup, profondeur au défilement.
 *  Allégé : la lumière est un calque déplacé par le processeur graphique (aucun repaint), les étincelles utilisent un sprite pré-dessiné
 *  (pas d’ombre portée canvas), 30 images/s, mesures mises en cache. Sur un appareil modeste : seule la profondeur au défilement reste. */
function Effet4D({ cible }: { cible: React.RefObject<HTMLElement | null> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const lueur = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = cible.current, canvas = cv.current, halo = lueur.current; if (!hero || !canvas || !halo) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches, leger = appareilLeger();
    if (reduit) return;
    let W = 0, H = 0, raf = 0, dernier = 0, visible = true, actif = false, yeux = { x: 0, y: 0, w: 0, h: 0 };
    let ptr = { x: -1, y: -1 }, cur = { x: -1, y: -1 }, attente = 0;
    const defile = () => {
      attente = 0;
      const r = hero.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / Math.max(1, innerHeight)));
      hero.style.setProperty('--pf', p.toFixed(3));
      const b = hero.querySelector('.bouclier')?.getBoundingClientRect(); // une seule lecture de mise en page par défilement, pas par image
      if (b) yeux = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    };
    const surDefile = () => { if (!attente) attente = requestAnimationFrame(defile); };
    addEventListener('scroll', surDefile, { passive: true }); addEventListener('resize', surDefile);
    defile();
    if (leger) { halo.style.display = 'none'; return () => { removeEventListener('scroll', surDefile); removeEventListener('resize', surDefile); cancelAnimationFrame(attente); hero.style.removeProperty('--pf'); }; }

    const ctx = canvas.getContext('2d'); if (!ctx) return;
    // Sprite d'étincelle dessiné une fois : drawImage coûte beaucoup moins qu'un cercle avec ombre portée.
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    const sg = sprite.getContext('2d')!, gr = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(230,255,200,1)'); gr.addColorStop(0.25, 'rgba(148,224,76,0.9)'); gr.addColorStop(1, 'rgba(148,224,76,0)');
    sg.fillStyle = gr; sg.fillRect(0, 0, 32, 32);
    const ps: { x: number; y: number; vx: number; vy: number; vie: number; d: number; r: number }[] = [];
    const taille = () => { const r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5); W = r.width; H = r.height; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const emettre = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 1.8; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7, vie: 1, d: 0.02 + Math.random() * 0.03, r: 5 + Math.random() * 7 }); }
      if (ps.length > 90) ps.splice(0, ps.length - 90);
    };
    const lire = (x: number, y: number) => { const r = hero.getBoundingClientRect(); ptr = { x: x - r.left, y: y - r.top }; actif = true; return ptr; };
    const bouge = (e: PointerEvent) => { const p = lire(e.clientX, e.clientY); emettre(p.x, p.y, 1); };
    const appuie = (e: PointerEvent) => { const p = lire(e.clientX, e.clientY); emettre(p.x, p.y, 10); };
    const touche = (e: TouchEvent) => { const t = e.touches[0]; if (t) { const p = lire(t.clientX, t.clientY); emettre(p.x, p.y, 2); } };
    const quitte = () => { actif = false; };
    const boucle = (t: number) => {
      raf = requestAnimationFrame(boucle);
      if (!visible || document.hidden || t - dernier < 33) return; dernier = t;
      const s = t / 1000;
      // Sans doigt ni souris, la lumière tourne doucement autour du loup : l'effet se voit tout seul.
      if (!actif && yeux.w) ptr = { x: yeux.x + yeux.w * (0.5 + Math.cos(s * 0.7) * 0.7), y: yeux.y + yeux.h * (0.5 + Math.sin(s * 0.9) * 0.55) };
      if (cur.x < 0) cur = { ...ptr };
      cur.x += (ptr.x - cur.x) * 0.18; cur.y += (ptr.y - cur.y) * 0.18;
      halo.style.transform = `translate3d(${cur.x.toFixed(1)}px,${cur.y.toFixed(1)}px,0)`;
      if (!actif && yeux.w && Math.random() < 0.3) emettre(yeux.x + yeux.w * (0.5 + (Math.random() < 0.5 ? -1 : 1) * 0.075), yeux.y + yeux.h * 0.4, 1);
      if (!ps.length) { if (W) ctx.clearRect(0, 0, W, H); return; }
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.x += p.vx; p.y += p.vy; p.vy -= 0.02; p.vie -= p.d;
        if (p.vie <= 0) { ps.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.vie * 1.2); const d = p.r * (0.4 + p.vie * 0.6); ctx.drawImage(sprite, p.x - d, p.y - d, d * 2, d * 2);
      }
      ctx.globalAlpha = 1;
    };
    taille(); addEventListener('resize', taille);
    hero.addEventListener('pointermove', bouge, { passive: true }); hero.addEventListener('pointerdown', appuie); hero.addEventListener('pointerleave', quitte);
    hero.addEventListener('touchstart', touche, { passive: true }); hero.addEventListener('touchmove', touche, { passive: true }); hero.addEventListener('touchend', quitte);
    const obs = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); obs.observe(hero);
    raf = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(attente);
      removeEventListener('scroll', surDefile); removeEventListener('resize', surDefile); removeEventListener('resize', taille);
      hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerdown', appuie); hero.removeEventListener('pointerleave', quitte);
      hero.removeEventListener('touchstart', touche); hero.removeEventListener('touchmove', touche); hero.removeEventListener('touchend', quitte);
      obs.disconnect(); hero.style.removeProperty('--pf');
    };
  }, [cible]);
  return <><div className="lueur4d" ref={lueur} aria-hidden="true" /><canvas className="effet4d" ref={cv} aria-hidden="true" /></>;
}

export default function Heros() {
  const section = useRef<HTMLElement>(null);
  const [en3d, setEn3d] = useState(false);
  const pret = useCallback(() => setEn3d(true), []);
  const abandon = useCallback(() => setEn3d(false), []);
  // Yeux du loup : un clic (ou Entrée / Espace) sur le logo les éteint ou les rallume ; le choix est gardé pour la prochaine visite.
  const [yeux, setYeux] = useState(true);
  useEffect(() => { try { if (localStorage.getItem('cygnos-yeux') === 'off') setYeux(false); } catch { /* stockage indisponible */ } }, []);
  const basculerYeux = () => {
    const suite = !yeux;
    setYeux(suite);
    try { localStorage.setItem('cygnos-yeux', suite ? 'on' : 'off'); } catch { /* stockage indisponible */ }
  };
  return (
    <section className="heros" id="accueil" data-section="accueil" aria-labelledby="titre-heros" ref={section}>
      <Maillage cible={section} />
      <Effet4D cible={section} />
      <Container>
        <Row className="align-items-center gx-lg-5 gy-4">
          <Col lg={8}>
            <h1 id="titre-heros" className="entree"><TitreFrappe texte="Le monde numérique a besoin de défenseurs." /><span className="curseur" aria-hidden="true" /></h1>
            <p className="sous-titre entree e2">Explorez la cybersécurité. Maîtrisez la technologie. Protégez l’avenir.</p>
            <div className="actions entree e3">
              <a className="btn btn-primary btn-facette" href="#apropos">Découvrir CYGNOS</a>
              <a className="btn btn-ligne" href="#rejoindre">Rejoindre le club</a>
            </div>
          </Col>
          <Col lg={4} className="order-first order-lg-last col-loup">
            <div
              className={`bouclier entree e4${en3d ? ' en-3d' : ''}${yeux ? '' : ' yeux-eteints'}`}
              role="button" tabIndex={0} aria-pressed={yeux}
              aria-label={yeux ? 'Yeux du loup allumés. Appuyer pour les éteindre.' : 'Yeux du loup éteints. Appuyer pour les allumer.'}
              title={yeux ? 'Cliquer pour éteindre les yeux du loup' : 'Cliquer pour allumer les yeux du loup'}
              onClick={basculerYeux}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculerYeux(); } }}
            >
              {/* Le loup est en calques identiques en tout point : le dessin (yeux éteints), puis les yeux seuls (braise verte et éclat), qui s'éteignent et se rallument doucement. */}
              <Image src="/images/cygnos-loup-base.webp" alt="Emblème du club CYGNOS : un loup en facettes vertes" width={300} height={292} priority />
              <Image className="yeux-loup braise" src="/images/cygnos-loup-yeux-braise.webp" alt="" aria-hidden="true" width={300} height={292} />
              <Image className="yeux-loup eclat" src="/images/cygnos-loup-yeux.webp" alt="" aria-hidden="true" width={300} height={292} />
              <Bouclier3D cible={section} onPret={pret} onAbandon={abandon} yeux={yeux} />
            </div>
          </Col>
        </Row>
      </Container>
      <a className="defiler" href="#apropos">défiler</a>
    </section>
  );
}

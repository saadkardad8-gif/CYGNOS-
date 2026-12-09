'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import Bouclier3D from './Bouclier3D';

/** Maillage en facettes : écho au loup du logo, réagit au pointeur. Une seule séquence d’apparition au chargement. */
function Maillage({ cible }: { cible: React.RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, hero = cible.current; if (!cv || !hero) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, actif = true, raf = 0, souris = { x: -999, y: -999 }, centre = { x: 0, y: 0 };
    let pts: { x: number; y: number; vx: number; vy: number }[] = [];
    const t0 = performance.now();

    const taille = () => {
      const r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      const b = hero.querySelector('.bouclier')?.getBoundingClientRect();
      centre = b ? { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2 } : { x: W / 2, y: H / 2 };
      const n = Math.round(Math.min(110, (W * H) / 12000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.16, vy: (Math.random() - 0.5) * 0.16 }));
    };
    const dessiner = (now: number) => {
      const reveal = reduit ? 9999 : ((now - t0) / 1900) * Math.hypot(W, H), L = 150;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        if (!reduit) { a.x += a.vx; a.y += a.vy; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1; }
        if (Math.hypot(a.x - centre.x, a.y - centre.y) > reveal) continue;
        const sa = Math.hypot(a.x - souris.x, a.y - souris.y);
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d > L || Math.hypot(b.x - centre.x, b.y - centre.y) > reveal) continue;
          const prox = Math.max(0, 1 - Math.min(sa, Math.hypot(b.x - souris.x, b.y - souris.y)) / 170);
          ctx.strokeStyle = `rgba(148,224,76,${(1 - d / L) * (0.2 + prox * 0.65)})`; ctx.lineWidth = 0.6 + prox;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        ctx.fillStyle = `rgba(185,255,112,${0.35 + Math.max(0, 1 - sa / 170) * 0.6})`; ctx.fillRect(a.x - 1.2, a.y - 1.2, 2.4, 2.4);
      }
    };
    const boucle = (now: number) => { if (actif && !document.hidden) dessiner(now); if (!reduit) raf = requestAnimationFrame(boucle); };
    const bouge = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); souris = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const quitte = () => { souris = { x: -999, y: -999 }; };
    const redim = () => { taille(); if (reduit) dessiner(0); };

    taille(); addEventListener('resize', redim);
    hero.addEventListener('pointermove', bouge); hero.addEventListener('pointerleave', quitte);
    const obs = new IntersectionObserver(es => { actif = es[0].isIntersecting; }); obs.observe(hero);
    if (reduit) dessiner(0); else raf = requestAnimationFrame(boucle);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', redim); hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerleave', quitte); obs.disconnect(); };
  }, [cible]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** Effet « 4D » : lumière verte qui suit le pointeur, étincelles qui sortent des yeux du loup, profondeur au défilement (le loup avance, le fond reste en retrait). */
function Effet4D({ cible }: { cible: React.RefObject<HTMLElement | null> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const lueur = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = cible.current, canvas = cv.current, halo = lueur.current; if (!hero || !canvas || !halo) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, raf = 0, visible = true, ptr = { x: 0.78, y: 0.45 }, cur = { x: 0.78, y: 0.45 }, actif = false;
    const ps: { x: number; y: number; vx: number; vy: number; vie: number; d: number; r: number }[] = [];
    const taille = () => { const r = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const emettre = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.4 + Math.random() * 1.6; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, vie: 1, d: 0.012 + Math.random() * 0.02, r: 1.4 + Math.random() * 2.4 }); }
      if (ps.length > 220) ps.splice(0, ps.length - 220);
    };
    const lire = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; actif = true; return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const bouge = (e: PointerEvent) => { const p = lire(e); if (!reduit) emettre(p.x, p.y, 2); };
    const appuie = (e: PointerEvent) => { const p = lire(e); if (!reduit) emettre(p.x, p.y, 16); };
    const quitte = () => { actif = false; };
    const touche = (e: TouchEvent) => { const t = e.touches[0]; if (!t) return; const r = hero.getBoundingClientRect(); ptr = { x: (t.clientX - r.left) / r.width, y: (t.clientY - r.top) / r.height }; actif = true; if (!reduit) emettre(t.clientX - r.left, t.clientY - r.top, 3); };
    const defile = () => {
      if (reduit) return;
      const r = hero.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / Math.max(1, innerHeight)));
      hero.style.setProperty('--pf', p.toFixed(3));
    };
    const boucle = () => {
      raf = requestAnimationFrame(boucle);
      if (!visible || document.hidden) return;
      const b = hero.querySelector('.bouclier')?.getBoundingClientRect(), r = hero.getBoundingClientRect(), t = performance.now() / 1000;
      // Sans doigt ni souris, la lumière tourne doucement autour du loup : l'effet se voit tout seul.
      if (!actif && b && b.width > 0) ptr = { x: (b.left - r.left + b.width * (0.5 + Math.cos(t * 0.7) * 0.7)) / r.width, y: (b.top - r.top + b.height * (0.5 + Math.sin(t * 0.9) * 0.55)) / r.height };
      cur.x += (ptr.x - cur.x) * 0.12; cur.y += (ptr.y - cur.y) * 0.12;
      halo.style.setProperty('--lx', (cur.x * 100).toFixed(1) + '%'); halo.style.setProperty('--ly', (cur.y * 100).toFixed(1) + '%');
      if (!actif && b && b.width > 0 && Math.random() < 0.5) {
        const cote = Math.random() < 0.5 ? -1 : 1;
        emettre(b.left - r.left + b.width * (0.5 + cote * 0.075), b.top - r.top + b.height * 0.4, 2);
      }
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.x += p.vx; p.y += p.vy; p.vy -= 0.012; p.vie -= p.d;
        if (p.vie <= 0) { ps.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(148,224,76,${Math.min(1, p.vie * 1.2).toFixed(3)})`; ctx.shadowColor = '#94e04c'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.vie + 0.3, 0, 6.283); ctx.fill();
      }
      ctx.shadowBlur = 0;
    };
    taille(); defile();
    addEventListener('resize', taille); addEventListener('scroll', defile, { passive: true });
    hero.addEventListener('pointermove', bouge); hero.addEventListener('pointerdown', appuie); hero.addEventListener('pointerleave', quitte);
    hero.addEventListener('touchstart', touche, { passive: true }); hero.addEventListener('touchmove', touche, { passive: true }); hero.addEventListener('touchend', quitte);
    const obs = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); obs.observe(hero);
    if (!reduit) raf = requestAnimationFrame(boucle);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', taille); removeEventListener('scroll', defile); hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerdown', appuie); hero.removeEventListener('pointerleave', quitte); hero.removeEventListener('touchstart', touche); hero.removeEventListener('touchmove', touche); hero.removeEventListener('touchend', quitte); obs.disconnect(); hero.style.removeProperty('--pf'); };
  }, [cible]);
  return <><div className="lueur4d" ref={lueur} aria-hidden="true" /><canvas className="effet4d" ref={cv} aria-hidden="true" /></>;
}

export default function Heros() {
  const section = useRef<HTMLElement>(null);
  const [en3d, setEn3d] = useState(false);
  const pret = useCallback(() => setEn3d(true), []);
  return (
    <section className="heros" id="accueil" data-section="accueil" aria-labelledby="titre-heros" ref={section}>
      <Maillage cible={section} />
      <Effet4D cible={section} />
      <Container>
        <Row className="align-items-center gx-lg-5 gy-4">
          <Col lg={8}>
            <h1 id="titre-heros" className="entree">Le monde numérique a besoin de défenseurs.<span className="curseur" aria-hidden="true" /></h1>
            <p className="sous-titre entree e2">Explorez la cybersécurité. Maîtrisez la technologie. Protégez l’avenir.</p>
            <div className="actions entree e3">
              <a className="btn btn-primary btn-facette" href="#apropos">Découvrir CYGNOS</a>
              <a className="btn btn-ligne" href="#rejoindre">Rejoindre le club</a>
            </div>
          </Col>
          <Col lg={4} className="order-first order-lg-last col-loup">
            <div className={`bouclier entree e4${en3d ? ' en-3d' : ''}`}>
              {/* Le loup est en calques identiques en tout point : le dessin (yeux éteints), puis les yeux seuls (braise verte et éclat), qui s'éteignent et se rallument doucement. */}
              <Image src="/images/cygnos-loup-base.png" alt="Emblème du club CYGNOS : un loup en facettes vertes" width={300} height={292} priority />
              <Image className="yeux-loup braise" src="/images/cygnos-loup-yeux-braise.png" alt="" aria-hidden="true" width={300} height={292} priority />
              <Image className="yeux-loup eclat" src="/images/cygnos-loup-yeux.png" alt="" aria-hidden="true" width={300} height={292} priority />
              <Bouclier3D cible={section} onPret={pret} />
            </div>
          </Col>
        </Row>
      </Container>
      <a className="defiler" href="#apropos">défiler</a>
    </section>
  );
}

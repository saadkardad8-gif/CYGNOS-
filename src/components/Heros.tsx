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

export default function Heros() {
  const section = useRef<HTMLElement>(null);
  const [en3d, setEn3d] = useState(false);
  const pret = useCallback(() => setEn3d(true), []);
  return (
    <section className="heros" id="accueil" data-section="accueil" aria-labelledby="titre-heros" ref={section}>
      <Maillage cible={section} />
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
          <Col lg={4} className="order-first order-lg-last">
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

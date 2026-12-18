'use client';
import { useEffect, useRef } from 'react';
import { appareilLeger, auRepos } from '@/lib/perf';

/**
 * Emblème CYGNOS en 3D (Three.js) : le loup, sans fond, au centre d'anneaux et d'un réseau de points en orbite.
 * Il suit le pointeur. Three.js n'est chargé qu'à la demande ; si le 3D n'est pas possible
 * (téléphone, WebGL absent), on garde simplement l'image plate du hero.
 */
export default function Bouclier3D({ cible, onPret, onAbandon, yeux }: { cible: React.RefObject<HTMLElement | null>; onPret: () => void; onAbandon: () => void; yeux: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const yeuxRef = useRef(yeux);   // l'état des yeux (clic sur le logo) est lu à chaque image sans relancer la scène
  const majRef = useRef<() => void>(() => {});
  useEffect(() => { yeuxRef.current = yeux; majRef.current(); }, [yeux]);

  useEffect(() => {
    const cv = ref.current, hero = cible.current;
    if (!cv || !hero) return;
    if (matchMedia('(max-width: 991.98px)').matches || appareilLeger()) return; // petits écrans et appareils modestes : image plate, bien plus légère
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let annule = false;
    let nettoyer = () => {};

    // Three.js (≈180 Ko) n'est téléchargé qu'une fois la page affichée et le navigateur au repos : le texte et les boutons passent d'abord.
    const annulerAttente = auRepos(() => { (async () => {
      // Import par noms : le navigateur ne télécharge que les classes de Three.js réellement utilisées.
      const { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, Scene, Texture, TextureLoader, TorusGeometry, WebGLRenderer } = await import('three');
      const THREE = { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, Scene, Texture, TextureLoader, TorusGeometry, WebGLRenderer };
      if (annule) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer> | null = null;
      try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: (devicePixelRatio || 1) < 1.5, powerPreference: 'low-power' }); } catch { renderer = null; }
      if (!renderer) { try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false }); } catch { renderer = null; } } // deuxième essai, plus simple
      if (!renderer) { console.info('[CYGNOS 3D] WebGL indisponible : image plate'); return; } // pas de WebGL : image plate
      const rd = renderer;
      rd.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
      camera.position.set(0, 0, 7.5);
      const groupe = new THREE.Group();
      scene.add(groupe);

      // Pas de lumières : tous les matériaux sont « basiques » (ils ignorent l'éclairage), les ajouter ne ferait que charger le processeur graphique.

      // Le logo n'a plus de fond : seul le loup flotte au centre du décor (anneaux et réseau de points).
      const k = 2.4 / 263;

      // Façade : l'image du loup, légèrement en avant du corps
      const facadeGeo = new THREE.PlaneGeometry(300 * k, 292 * k);
      const matFacade = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, toneMapped: false, side: THREE.DoubleSide });
      const facade = new THREE.Mesh(facadeGeo, matFacade);
      facade.position.set(0, -(146 - 143.5) * k, 0);
      groupe.add(facade);

      // Yeux : deux calques transparents posés juste devant le loup (mêmes dimensions) : la braise verte et, au-dessus, l'éclat blanc-vert.
      // Seule leur opacité change : le dessin du loup ne bouge pas.
      const matBraise = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const matEclat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const braise = new THREE.Mesh(facadeGeo, matBraise), eclat = new THREE.Mesh(facadeGeo, matEclat);
      braise.position.set(0, -(146 - 143.5) * k, 0.003); eclat.position.set(0, -(146 - 143.5) * k, 0.004);
      groupe.add(braise, eclat);

      // Anneaux en orbite
      const anneaux: InstanceType<typeof THREE.Mesh>[] = [];
      const anneauGeo = new THREE.TorusGeometry(1.85, 0.007, 8, 160);
      const anneauMat = new THREE.MeshBasicMaterial({ color: 0x94e04c, transparent: true, opacity: 0.55 });
      const anneau2Geo = new THREE.TorusGeometry(2.15, 0.005, 8, 160);
      const anneau2Mat = new THREE.MeshBasicMaterial({ color: 0xb9ff70, transparent: true, opacity: 0.3 });
      const a1 = new THREE.Mesh(anneauGeo, anneauMat); a1.rotation.x = Math.PI / 2.3;
      const a2 = new THREE.Mesh(anneau2Geo, anneau2Mat); a2.rotation.x = Math.PI / 1.8; a2.rotation.y = 0.5;
      anneaux.push(a1, a2); anneaux.forEach(a => groupe.add(a));

      // Réseau de points en 3D (écho du maillage du site)
      const N = 150, pos = new Float32Array(N * 3), pts: [number, number, number][] = [];
      for (let i = 0; i < N; i++) {
        const r = 1.7 + Math.random() * 1.0, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
        const p: [number, number, number] = [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.85, r * Math.sin(ph) * Math.sin(th) * 0.6];
        pts.push(p); pos.set(p, i * 3);
      }
      const reseau = new THREE.Group(); groupe.add(reseau);
      const ptsGeo = new THREE.BufferGeometry(); ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const ptsMat = new THREE.PointsMaterial({ color: 0xb9ff70, size: 0.04, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
      reseau.add(new THREE.Points(ptsGeo, ptsMat));
      const seg: number[] = [];
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
        if (d < 0.85) seg.push(...pts[i], ...pts[j]);
      }
      const lienGeo = new THREE.BufferGeometry(); lienGeo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
      const lienMat = new THREE.LineBasicMaterial({ color: 0x94e04c, transparent: true, opacity: 0.16, depthWrite: false });
      reseau.add(new THREE.LineSegments(lienGeo, lienMat));

      let ratio = Math.min(devicePixelRatio || 1, 1.25); // définition du dessin ; baissée automatiquement si l'ordinateur peine
      // Taille du canvas
      const redim = () => {
        const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
        rd.setPixelRatio(ratio); // le canvas est grand (200 % du loup) : au-delà, on dessine des pixels que personne ne distingue
        rd.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        if (reduit) rd.render(scene, camera);
      };
      redim();
      addEventListener('resize', redim);

      // Pointeur : le bouclier se tourne vers la souris
      const but = { x: 0, y: 0 }, rot = { x: 0, y: 0 };
      const bouge = (e: PointerEvent) => {
        const r = hero.getBoundingClientRect();
        but.y = ((e.clientX - r.left) / r.width - 0.5) * 0.9;
        but.x = ((e.clientY - r.top) / r.height - 0.5) * 0.5;
      };
      const quitte = () => { but.x = 0; but.y = 0; };
      // Au doigt : le navigateur reprend la main dès qu'on fait défiler, mais touchmove continue d'arriver.
      const touche = (e: TouchEvent) => { const t = e.touches[0]; if (t) bouge({ clientX: t.clientX, clientY: t.clientY } as PointerEvent); };
      let visible = true, raf = 0;
      const obs = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
      obs.observe(hero);

      // Rythme des yeux : allumés, puis extinction lente (2,2 s), pause (1 s), rallumage lent (2,4 s). La durée allumée varie de 7 à 9,5 s,
      // donc une extinction revient toutes les 10 à 15 s environ. Courbes adoucies (smoothstep) : aucun clignement brusque.
      // En s'éteignant, l'éclat blanc-vert cède la place à une braise verte, qui s'éteint à son tour (comme un néon), au lieu de passer par du gris.
      const doux = (x: number) => { const y = Math.min(1, Math.max(0, x)); return y * y * (3 - 2 * y); };
      let debutCycle = -1, alluMs = 8400;
      const SORTIE = 2200, PAUSE = 1000, ENTREE = 2400;
      const regler = (x: number) => { // x : 0 = allumé, 1 = éteint
        matEclat.opacity = 1 - doux(x / 0.65);
        matBraise.opacity = doux(x / 0.3) * (1 - doux((x - 0.3) / 0.7));
      };
      const yeuxAnimes = (t: number) => {
        if (debutCycle < 0) debutCycle = t;
        let e = t - debutCycle;
        if (e >= alluMs + SORTIE + PAUSE + ENTREE) { debutCycle = t; alluMs = 7000 + Math.random() * 2500; e = 0; }
        if (e < alluMs) regler(0);
        else if (e < alluMs + SORTIE) regler((e - alluMs) / SORTIE);
        else if (e < alluMs + SORTIE + PAUSE) regler(1);
        else regler(1 - (e - alluMs - SORTIE - PAUSE) / ENTREE);
      };

      let niv = yeuxRef.current ? 1 : 0;   // 1 = yeux allumés, 0 = éteints ; rejoint sa cible en douceur
      const image = (t: number) => {
        yeuxAnimes(t);
        niv += ((yeuxRef.current ? 1 : 0) - niv) * 0.08;
        matEclat.opacity *= niv; matBraise.opacity *= niv;
        const s = t / 1000;
        rot.x += (but.x - rot.x) * 0.1; rot.y += (but.y - rot.y) * 0.1;
        groupe.rotation.y = rot.y + Math.sin(s * 0.6) * 0.12;
        groupe.rotation.x = rot.x + Math.cos(s * 0.5) * 0.05;
        groupe.position.y = Math.sin(s * 0.9) * 0.06;
        a1.rotation.z = s * 0.3; a2.rotation.z = -s * 0.2;
        reseau.rotation.y = s * 0.08; reseau.rotation.x = Math.sin(s * 0.1) * 0.2;
        rd.render(scene, camera);
      };
      let dernier = 0, precedent = 0, couts: number[] = [], rythme: number[] = [], niveau = 0;
      // Adaptation automatique : si le dessin coûte trop cher au processeur, ou si le navigateur n'arrive plus à tenir le rythme (processeur graphique faible),
      // on baisse la définition ; si ce n'est toujours pas fluide, on rend la main à l'image plate du loup. Le site reste fluide partout.
      const mediane = (v: number[]) => v.sort((x, y) => x - y)[Math.floor(v.length / 2)];
      const verifier = () => {
        if (couts.length < 40 || rythme.length < 90) return;
        const lent = mediane(couts) > 18 || mediane(rythme) > 70; couts = []; rythme = [];
        if (!lent) return;
        if (niveau === 0) { niveau = 1; ratio = 0.7; rd.setPixelRatio(ratio); rd.setSize(cv.clientWidth, cv.clientHeight, false); return; }
        cancelAnimationFrame(raf); raf = 0; hero.removeEventListener('pointermove', bouge); onAbandon();
        nettoyer(); nettoyer = () => {};
      };
      // 30 images par seconde suffisent pour ce mouvement lent : deux fois moins de travail pour le processeur et la batterie.
      const boucle = (t: number) => {
        raf = requestAnimationFrame(boucle);
        const dt = t - precedent; precedent = t;
        if (!visible || document.hidden) { precedent = 0; return; }
        if (dt > 0 && dt < 400 && precedent) rythme.push(dt);
        if (t - dernier < 33) return; dernier = t;
        const d0 = performance.now(); image(t); couts.push(performance.now() - d0); verifier();
      };

      // Les calques (loup, braise, éclat) sont chargés ensemble : on n'affiche rien tant qu'ils ne sont pas tous prêts.
      const chargeur = new THREE.TextureLoader();
      let textures: InstanceType<typeof THREE.Texture>[] = [];
      Promise.all(['loup-base', 'loup-yeux-braise', 'loup-yeux'].map(n => chargeur.loadAsync(`/images/cygnos-${n}.webp`))).then(tex => {
        textures = tex;
        if (annule) return;
        for (const t of tex) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
        matFacade.map = tex[0]; matBraise.map = tex[1]; matEclat.map = tex[2];
        [matFacade, matBraise, matEclat].forEach(m => { m.needsUpdate = true; });
        // Mouvement réduit : pas d'animation, mais le clic sur le logo doit quand même allumer ou éteindre les yeux.
        majRef.current = () => { if (reduit) { matEclat.opacity = yeuxRef.current ? 1 : 0; matBraise.opacity = 0; rd.render(scene, camera); } };
        if (reduit) { groupe.rotation.y = -0.25; groupe.rotation.x = 0.06; majRef.current(); }
        else { hero.addEventListener('pointermove', bouge); hero.addEventListener('pointerleave', quitte); hero.addEventListener('touchmove', touche, { passive: true }); hero.addEventListener('touchend', quitte); raf = requestAnimationFrame(boucle); }
        onPret();
      }).catch(() => { /* chargement impossible : l'image plate du hero reste affichée */ });

      nettoyer = () => {
        cancelAnimationFrame(raf); removeEventListener('resize', redim);
        hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerleave', quitte); hero.removeEventListener('touchmove', touche); hero.removeEventListener('touchend', quitte); obs.disconnect();
        [facadeGeo, anneauGeo, anneau2Geo, ptsGeo, lienGeo].forEach(g => g.dispose());
        [matFacade, matBraise, matEclat, anneauMat, anneau2Mat, ptsMat, lienMat].forEach(m => m.dispose());
        textures.forEach(t => t.dispose()); rd.dispose(); rd.forceContextLoss();
      };
    })(); });

    return () => { annule = true; annulerAttente(); nettoyer(); };
  }, [cible, onPret]);

  return <canvas ref={ref} className="scene-3d" aria-hidden="true" />;
}

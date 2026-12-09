'use client';
import { useEffect, useRef } from 'react';

/**
 * Bouclier CYGNOS en 3D (Three.js) : corps en relief et loup en façade, sans décor autour.
 * Il suit le pointeur. Three.js n'est chargé qu'à la demande ; si le 3D n'est pas possible
 * (téléphone, WebGL absent), on garde simplement l'image plate du hero.
 */
export default function Bouclier3D({ cible, onPret }: { cible: React.RefObject<HTMLElement | null>; onPret: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current, hero = cible.current;
    if (!cv || !hero) return;
    if (matchMedia('(max-width: 991.98px)').matches) return; // petits écrans : image plate, plus légère
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let annule = false;
    let nettoyer = () => {};

    (async () => {
      const THREE = await import('three');
      if (annule) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer> | null = null;
      try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { renderer = null; }
      if (!renderer) return; // pas de WebGL : image plate
      const rd = renderer;
      rd.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
      camera.position.set(0, 0, 7.5);
      const groupe = new THREE.Group();
      scene.add(groupe);

      // Lumières
      scene.add(new THREE.AmbientLight(0xffffff, 0.7));
      const lime = new THREE.PointLight(0x94e04c, 40, 20); lime.position.set(2.5, 2, 4); scene.add(lime);
      const froid = new THREE.PointLight(0x4f8cff, 22, 20); froid.position.set(-3.5, -1.5, 3); scene.add(froid);

      // Corps du bouclier : contour calqué sur l'image (300 x 292 px), extrudé pour donner de l'épaisseur
      const k = 2.4 / 263;
      const contour: [number, number][] = [[35, 36], [150, 12], [265, 36], [268, 122], [150, 275], [32, 122]];
      const forme = new THREE.Shape();
      contour.forEach(([x, y], i) => {
        const X = (x - 150) * k * 0.97, Y = -(y - 143.5) * k * 0.97;
        if (i) forme.lineTo(X, Y); else forme.moveTo(X, Y);
      });
      forme.closePath();
      const corps = new THREE.ExtrudeGeometry(forme, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
      corps.translate(0, 0, -0.22);
      const matCorps = new THREE.MeshStandardMaterial({ color: 0x0a1224, metalness: 0.65, roughness: 0.32 });
      groupe.add(new THREE.Mesh(corps, matCorps));
      const aretesGeo = new THREE.EdgesGeometry(corps, 25);
      const matAretes = new THREE.LineBasicMaterial({ color: 0x94e04c, transparent: true, opacity: 0.95 });
      groupe.add(new THREE.LineSegments(aretesGeo, matAretes));

      // Façade : l'image du loup, légèrement en avant du corps
      const facadeGeo = new THREE.PlaneGeometry(300 * k, 292 * k);
      const matFacade = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, toneMapped: false });
      const facade = new THREE.Mesh(facadeGeo, matFacade);
      facade.position.set(0, -(146 - 143.5) * k, 0.055);
      groupe.add(facade);

      // Taille du canvas
      const redim = () => {
        const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
        rd.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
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
      let visible = true, raf = 0;
      const obs = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
      obs.observe(hero);

      const image = (t: number) => {
        const s = t / 1000;
        rot.x += (but.x - rot.x) * 0.06; rot.y += (but.y - rot.y) * 0.06;
        groupe.rotation.y = rot.y + Math.sin(s * 0.6) * 0.12;
        groupe.rotation.x = rot.x + Math.cos(s * 0.5) * 0.05;
        groupe.position.y = Math.sin(s * 0.9) * 0.06;
        rd.render(scene, camera);
      };
      const boucle = (t: number) => { if (visible && !document.hidden) image(t); raf = requestAnimationFrame(boucle); };

      const texture = new THREE.TextureLoader().load('/images/cygnos-bouclier.png', tex => {
        if (annule) return;
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        matFacade.map = tex; matFacade.needsUpdate = true;
        if (reduit) { groupe.rotation.y = -0.25; groupe.rotation.x = 0.06; rd.render(scene, camera); }
        else { hero.addEventListener('pointermove', bouge); hero.addEventListener('pointerleave', quitte); raf = requestAnimationFrame(boucle); }
        onPret();
      });

      nettoyer = () => {
        cancelAnimationFrame(raf); removeEventListener('resize', redim);
        hero.removeEventListener('pointermove', bouge); hero.removeEventListener('pointerleave', quitte); obs.disconnect();
        [corps, aretesGeo, facadeGeo].forEach(g => g.dispose());
        [matCorps, matAretes, matFacade].forEach(m => m.dispose());
        texture.dispose(); rd.dispose(); rd.forceContextLoss();
      };
    })();

    return () => { annule = true; nettoyer(); };
  }, [cible, onPret]);

  return <canvas ref={ref} className="scene-3d" aria-hidden="true" />;
}

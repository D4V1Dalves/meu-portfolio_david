import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { criarLuz } from './luz.js';
import { Coroa } from './coroa.js';
import { Chuva, geoGota, geoFerradura, geoCartao, faceCartao } from './objetos.js';

const B = import.meta.env.BASE_URL, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const sai = (v) => 1 - (1 - clamp(v, 0, 1)) ** 3;

const LUZ = {
  inicio: [0.30, 0.36, 0.42, 0.30, 0, 1.5], energia: [0.34, 0.38, 0.42, 1.0, 0, 0.8], sobre: [0.16, 0.24, 0.30, 0.22, -0.3, 1.2],
  irriga: [0.0, 0.62, 0.55, 0.32, 0.22, 1.5], nogueira: [0.85, 0.36, 0.07, 0.34, -0.22, 1.5], fuel: [0.06, 0.24, 1.0, 0.34, 0.2, 1.4],
  ferramentas: [0.26, 0.42, 0.50, 0.2, 0, 1.8], contato: [0.13, 0.16, 0.19, 0.08, 0, 1.6],
};

function estudio(renderer) {
  const s = new THREE.Scene();
  const painel = (w, h, x, y, z, f) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(f, f, f), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#0b0d10', side: THREE.BackSide })));
  painel(8, 5, 0, 9, 1, 9); painel(1.6, 11, -7, 1, 3, 8); painel(1, 11, 7.5, 1, 1, 7); painel(4, 2, 1, 2, 10, 1.4); painel(3, 8, 5, 0, -8, 3);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}

export async function criarCena(cv, cvLuz, { reduzir }) {
  const luz = criarLuz(cvLuz), el = Object.fromEntries(Object.keys(LUZ).map((k) => [k, document.getElementById(k)]));
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); cam.position.z = 14;
  cena.environment = estudio(r);
  const chave = new THREE.DirectionalLight('#fff', 2.6); chave.position.set(-3, 7, 6); cena.add(chave);
  const cor = new THREE.DirectionalLight('#fff', 2); cor.position.set(6, -2, 3); cena.add(cor);

  const pouco = innerWidth < 760, N = (n) => Math.round(n * (pouco ? 0.55 : 1));
  const metal = (c, ro) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: ro });
  const chuvas = {
    irriga: new Chuva(cena, geoGota(), new THREE.MeshPhysicalMaterial({ roughness: 0.02, metalness: 0.25, clearcoat: 1, transparent: true, opacity: 0.72, envMapIntensity: 2.2 }), { n: N(22), queda: 1.5, tam: [0.08, 0.36], semente: 11, reto: true, cores: ['#1fb9a6', '#0b6f68', '#58d8cb'] }),
    nogueira: new Chuva(cena, geoFerradura(), metal('#ffffff', 0.32), { n: N(10), queda: 0.42, tam: [0.22, 0.55], semente: 5, cores: ['#d08a3c', '#8a4a1c', '#e8c08a'] }),
    fuel: new Chuva(cena, geoCartao(), new THREE.MeshPhysicalMaterial({ map: faceCartao(), roughness: 0.35, clearcoat: 0.6 }), { n: N(9), queda: 0.35, tam: [0.3, 0.55], semente: 9, cores: ['#ffffff', '#4d7dff', '#a9c4ff', '#ffffff', '#1d49e0'] }),
  };

  const lata = new THREE.Group(), giro = new THREE.Group(); lata.add(giro); cena.add(lata); lata.visible = false;
  const tl = new THREE.TextureLoader();
  const [g, rot, topo] = await Promise.all([new GLTFLoader().loadAsync(B + 'lata.glb'), tl.loadAsync(B + 'lata.jpg'), tl.loadAsync(B + 'tampa.jpg')]);
  for (const t of [rot, topo]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = r.capabilities.getMaxAnisotropy(); }

  const tela = document.createElement('canvas'), im = rot.image; tela.width = im.width * 2; tela.height = im.height * 2;
  const x2 = tela.getContext('2d'); x2.imageSmoothingQuality = 'high'; x2.drawImage(im, 0, 0, tela.width, tela.height); x2.fillStyle = '#fff'; x2.fillRect(338, 1136, 84, 280); rot.image = tela; rot.needsUpdate = true;
  const mats = [metal('#d5dbe0', 0.24), new THREE.MeshPhysicalMaterial({ map: rot, metalness: 0.45, roughness: 0.33, clearcoat: 0.7, clearcoatRoughness: 0.18 }), new THREE.MeshStandardMaterial({ map: topo, metalness: 0.7, roughness: 0.3 })];
  g.scene.traverse((m) => { if (m.isMesh) m.material = mats[+m.name.slice(-1)]; }); giro.add(g.scene);

  const meia = { w: 5, h: 3.75 }, coroa = new Coroa(cena), secao = el.contato, chamada = secao.querySelector('.chamada'), ndc = new THREE.Vector3();
  const medir = () => { r.setPixelRatio(Math.min(devicePixelRatio, pouco ? 1.5 : 1.75)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); meia.h = Math.tan(THREE.MathUtils.degToRad(15)) * 14; meia.w = meia.h * cam.aspect;
    const estr = meia.w < 3; const quadrada = !estr && cam.aspect < 1.25; coroa.montar(estr ? meia.w * 0.8 : Math.min(meia.w * 0.7, 4.3), estr ? 1.75 : quadrada ? 2.3 : 2.95, estr ? 0.56 : quadrada ? 0.72 : 1); };
  medir(); addEventListener('resize', medir);

  const mouse = new THREE.Vector2(9, 9), sv = new THREE.Vector2(), alvo = new THREE.Vector3(99, 99, 0), raio = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  addEventListener('pointermove', (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), { passive: true });
  document.addEventListener('pointerleave', () => mouse.set(9, 9));

  const est = { r: 0, g: 0, b: 0, feixe: 0, x: 0, larg: 1 }, ks = Object.keys(LUZ), cv3 = new THREE.Color();
  let antes = performance.now(), t = 0, lento = 0, dpr = 0;
  function quadro() {
    const ag = performance.now(), dt = Math.min((ag - antes) / 1000, 0.05); if (!reduzir) t += dt;

    lento = lerp(lento, ag - antes, 0.03); antes = ag;
    if (lento > 24 && t > 4 && (dpr || r.getPixelRatio()) > 0.9) { dpr = (dpr || r.getPixelRatio()) * 0.82; r.setPixelRatio(dpr); lento = 14; }
    const vh = innerHeight, info = {}; let soma = 0; const mix = [0, 0, 0, 0, 0, 0];
    for (const k of ks) {
      const b = el[k].getBoundingClientRect(), v = clamp((Math.min(b.bottom, vh) - Math.max(b.top, 0)) / vh, 0, 1);
      info[k] = { v, d: b.top > 0 ? b.top : b.bottom < vh ? b.bottom - vh : 0, p: clamp(-b.top / Math.max(1, b.height - vh), 0, 1) };
      soma += v; LUZ[k].forEach((n, i) => { mix[i] += n * v; });
    }
    if (soma) mix.forEach((n, i) => { mix[i] = n / soma; });
    const pe = info.energia.p; mix[3] *= info.energia.v > 0.5 ? 0.35 + 0.65 * sai(pe / 0.3) + 0.45 * sai((pe - 0.52) / 0.2) : 1;
    if (meia.w < 3) mix[3] *= 0.55;
    const s = reduzir ? 1 : 1 - Math.pow(0.02, dt);
    ['r', 'g', 'b', 'feixe', 'x', 'larg'].forEach((k, i) => { est[k] = lerp(est[k], mix[i], s); });
    cor.color.copy(cv3.setRGB(est.r, est.g, est.b)); cor.intensity = 5;
    const fora = Math.abs(mouse.x) > 1; sv.x = lerp(sv.x, fora ? 0 : mouse.x, 0.05); sv.y = lerp(sv.y, fora ? 0 : mouse.y, 0.05);
    if (!reduzir) { cam.position.x = sv.x * 0.45; cam.position.y = sv.y * 0.25; } cam.lookAt(0, 0, 0);
    raio.setFromCamera(mouse, cam); raio.ray.intersectPlane(plano, alvo);
    const ct = info.contato;
    chave.intensity = lerp(2.6, 0.12, ct.v); cor.intensity = lerp(5, 0.5, ct.v);
    coroa.passo(t, dt, { v: ct.v, y: (-ct.d / vh) * meia.h * 2, cresce: reduzir ? 1 : ct.v, alvo, fora, meia });
    ndc.copy(coroa.luz.position).setZ(0).project(cam);
    if (ct.v > 0) { const q = chamada.getBoundingClientRect(); secao.style.setProperty('--lx', `${(ndc.x + 1) * innerWidth / 2 - q.left}px`); secao.style.setProperty('--ly', `${(1 - ndc.y) * vh / 2 - q.top}px`); }
    luz(t, est, sv.x, sv.y, (ndc.x + 1) / 2, (ndc.y + 1) / 2, ct.v);
    for (const k in chuvas) { const c = chuvas[k], i = info[k]; c.forca = Math.min(1, i.v * 1.8); c.escala = meia.w < 3 ? 0.68 : 1; c.dy = (-i.d / vh) * meia.h * 2 * 0.75; c.passo(t, dt, alvo, meia, 14); }

    lata.visible = info.energia.v > 0;
    if (lata.visible) {
      const sobe = sai(pe / 0.3);
      lata.position.set(0, lerp(-meia.h * 2.1, -0.05, sobe) - (Math.min(0, info.energia.d) / vh) * meia.h * 2, 0);
      lata.scale.setScalar(meia.w < 3 ? 1.75 : lerp(2.35, 2.75, pe)); lata.rotation.set(0.16 - pe * 0.1, 0, lerp(-0.34, 0.2, sai(pe * 1.1)));
      giro.rotation.y = (pe - 0.4) * Math.PI * 5;
      if (!fora && !reduzir) { lata.rotation.x -= sv.y * 0.12; giro.rotation.y += sv.x * 0.25; }
    }
    r.render(cena, cam);
  }
  r.setAnimationLoop(quadro);
}

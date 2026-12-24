import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BASE, faixa, mistura, prende, reduzir, sai, suave, trilha } from './base.js';
import { estado, tela } from './secoes.js';
import { palco } from './palco.js';
import { Coroa } from './coroa.js';
import { Lata, Espirro } from './lata.js';
import { desenharRotulo, desenharCodigo } from './rotulo.js';
import { Chuva, geoAlma, geoCartao, geoCursor, geoFerradura, faceCartao } from './objetos.js';

const PI = Math.PI, CAM = 14;

// Cor da fumaça, força, posição e largura do feixe em cada seção.
const LUZ = {
  inicio: [0.30, 0.36, 0.42, 0.30, 0, 1.5], energia: [0.34, 0.38, 0.42, 1.0, 0, 0.8], sobre: [0.16, 0.24, 0.30, 0.22, -0.3, 1.2],
  projetos: [0.95, 0.10, 0.05, 0.02, 0, 1.6],
  irriga: [0.0, 0.62, 0.55, 0.32, 0.22, 1.5], nogueira: [0.85, 0.36, 0.07, 0.34, -0.22, 1.5], fuel: [0.06, 0.24, 1.0, 0.34, 0.2, 1.4], quadro: [0.04, 0.15, 0.62, 0.12, 0, 1.8],
  laboratorio: [0.22, 0.26, 0.34, 0.12, 0.2, 1.6], ferramentas: [0.26, 0.42, 0.50, 0.2, 0, 1.8], contato: [0.13, 0.16, 0.19, 0.08, 0, 1.6], bomdia: [0.13, 0.16, 0.19, 0, 0, 1.6],
};
const LUZ_EXP = { neurocam: [0.03, 0.55, 0.16], corredor: [0.55, 0.05, 0.07] };
const IDS = Object.keys(LUZ);

// A lata na seção do energético: [avanço, giro, x, y, escala, deita, inclina]. x e y em frações da meia tela.
const LARGA = [
  [0, -2 * PI, 0, 0, 2.35, -0.3, 0.16], [0.13, -0.45, 0, 0, 2.42, -0.1, 0.14], [0.29, 0.4, 0, 0, 2.5, 0.05, 0.12],
  [0.38, 1.3 * PI, 0, 0, 2.62, 0.16, 0.1], [0.53, 2.12 * PI, 0, 0, 2.72, 0.2, 0.08],
  [0.65, 4 * PI - 0.36, 0.34, 0, 2.72, 0.07, 0.08], [0.78, 4 * PI + 0.2, 0.34, 0, 2.78, 0.04, 0.08],
  [0.87, 5 * PI - 0.25, -0.36, 0, 2.86, -0.07, 0.06], [1, 5 * PI + 0.25, -0.36, 0, 2.9, -0.04, 0.06],
];
const ESTREITA = LARGA.map(([p, g, , , e, d, i]) => [p, g, 0, p > 0.6 ? 0.27 : -0.02, p > 0.6 ? e * 0.54 : e * 0.7, d, i]);

function estudio(renderer) {
  const s = new THREE.Scene();
  const painel = (w, h, x, y, z, f) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(f, f, f), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#0b0d10', side: THREE.BackSide })));
  painel(8, 5, 0, 9, 1, 9); painel(1.6, 11, -7, 1, 3, 8); painel(1, 11, 7.5, 1, 1, 7); painel(4, 2, 1, 2, 10, 1.4); painel(3, 8, 5, 0, -8, 3);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture;
  g.dispose(); return t;
}

export async function criarCena(cv, luz) {
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60); cam.position.z = CAM;
  const ambiente = estudio(r); cena.environment = ambiente;
  const chave = new THREE.DirectionalLight('#fff', 2.6); chave.position.set(-3, 7, 6);
  const cor = new THREE.DirectionalLight('#fff', 2); cor.position.set(6, -2, 3);
  const contra = new THREE.DirectionalLight('#ff9a4d', 0); contra.position.set(0, 1.4, -6);
  const ceu = new THREE.HemisphereLight('#cfe4ff', '#ffb27a', 0);
  cena.add(chave, cor, contra, ceu);

  const pouco = tela.w < 760, N = (n) => Math.round(n * (pouco ? 0.55 : 1));
  const metal = (c, ro) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: ro });
  const chuvas = {
    nogueira: new Chuva(cena, geoFerradura(), metal('#ffffff', 0.32), { n: N(5), queda: 0.42, tam: [0.22, 0.55], semente: 5, cores: ['#d08a3c', '#8a4a1c', '#e8c08a'] }),
    fuel: new Chuva(cena, geoCartao(), new THREE.MeshPhysicalMaterial({ map: faceCartao(), roughness: 0.35, clearcoat: 0.6 }), { n: N(5), queda: 0.35, tam: [0.3, 0.55], semente: 9, cores: ['#ffffff', '#4d7dff', '#a9c4ff', '#ffffff', '#1d49e0'] }),
    neurocam: new Chuva(cena, geoCursor(), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2, emissive: '#0c7a2c', emissiveIntensity: 0.9 }), { n: N(7), queda: 0.5, tam: [0.16, 0.42], semente: 13, cores: ['#33ff66', '#1fae45'] }),
    corredor: new Chuva(cena, geoAlma(), new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: '#8a0010', emissiveIntensity: 0.7 }), { n: N(6), queda: 0.3, tam: [0.2, 0.6], semente: 33, cores: ['#ff1f2f'] }),
  };

  const tl = new THREE.TextureLoader();
  const [g, rotulo, tampa] = await Promise.all([new GLTFLoader().loadAsync(BASE + 'lata.glb'), tl.loadAsync(BASE + 'lata.jpg'), tl.loadAsync(BASE + 'tampa.jpg')]);
  const im = rotulo.image, folha = Object.assign(document.createElement('canvas'), { width: im.width * 2, height: im.height * 2 }), x2 = folha.getContext('2d');
  x2.imageSmoothingQuality = 'high'; x2.drawImage(im, 0, 0, folha.width, folha.height); x2.fillStyle = '#fff'; x2.fillRect(338, 1136, 84, 280); rotulo.image = folha; rotulo.needsUpdate = true;
  const meu = new THREE.CanvasTexture(desenharRotulo(pouco ? 0.6 : 1)), codigo = new THREE.CanvasTexture(desenharCodigo());
  for (const t of [rotulo, tampa, meu, codigo]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = r.capabilities.getMaxAnisotropy(); }
  for (const t of [rotulo, tampa, meu]) t.colorSpace = THREE.SRGBColorSpace;

  const lata = new Lata(cena, g.scene, { rotulo, meu, tampa, codigo, ambiente }), espirro = new Espirro(cena);
  const coroa = new Coroa(cena), prata = new THREE.Color('#dde4ea'), ouro = new THREE.Color('#f3bf5b');
  coroa.mat.envMap = ambiente;

  const meia = { w: 5, h: 3.75 };
  let estreita = false, larguraMedida = 0;
  const medir = () => {
    // No celular a barra do navegador muda a altura a toda hora: só refaz quando a largura muda.
    if (pouco && cv.clientWidth === larguraMedida) return;
    larguraMedida = cv.clientWidth;
    r.setPixelRatio(Math.min(devicePixelRatio, pouco ? 1.5 : 1.75)); r.setSize(cv.clientWidth, cv.clientHeight, false);
    cam.aspect = cv.clientWidth / cv.clientHeight; cam.updateProjectionMatrix();
    meia.h = Math.tan(THREE.MathUtils.degToRad(15)) * CAM; meia.w = meia.h * cam.aspect;
    estreita = meia.w < 3;
    const quadrada = !estreita && cam.aspect < 1.25;
    coroa.montar(estreita ? meia.w * 0.8 : Math.min(meia.w * 0.7, 4.3), estreita ? 1.75 : quadrada ? 2.3 : 2.95, estreita ? 0.56 : quadrada ? 0.72 : 1);
    luz?.medir();
  };
  medir(); addEventListener('resize', medir);

  const mouse = new THREE.Vector2(9, 9), sv = new THREE.Vector2(), alvo = new THREE.Vector3(99, 99, 0), raio = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector3();
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => mouse.set(9, 9));

  let aberta = 0, tranco = 0;
  palco.abrir = () => {
    aberta = 1; tranco = 1; lata.furo.visible = true;
    espirro.soltar(new THREE.Vector3(0, 0.96 * lata.grupo.scale.x, 0.12).applyEuler(lata.grupo.rotation).add(lata.grupo.position));
  };

  // Cada função devolve a pose da lata na sua seção, ou nada se ela não está em cena.
  const naEnergia = (en, ini) => {
    if (!en.v && (!ini.v || ini.p < 0.35)) return null;
    const p = en.p, [giro, x, y, escala, deita, inclina] = trilha(estreita ? ESTREITA : LARGA, p), sobe = sai(faixa(ini.p, 0.35, 1));
    return {
      x: x * meia.w, y: mistura(-2.3, y, sobe) * meia.h - (Math.min(0, en.d) / tela.h) * meia.h * 2, escala, giro: giro + (1 - sobe) * 1.5, deita, inclina,
      troca: faixa(p, 0.54, 0.66), abre: suave(faixa(p, 0.79, 0.9)),
    };
  };
  const noRolo = () => {
    const o = palco.rolo; if (!o) return null;
    const u = (meia.h * 2) / cv.clientHeight, escala = (o.alt * u) / 1.86;
    return { x: (o.x - cv.clientWidth / 2) * u, y: (cv.clientHeight / 2 - o.y) * u, z: 0, escala, giro: o.giro, deita: o.deita ?? 0, inclina: 0 };
  };
  const noContato = (ct, t) => {
    if (!ct.v) return null;
    const sobe = sai(faixa(ct.e, 0.55, 1)), escala = estreita ? 1.02 : 1.72;
    return {
      y: (estreita ? 0.34 : 0.02) * meia.h - (1 - sobe) * meia.h * 0.6 - (ct.d / tela.h) * meia.h * 2 + Math.sin(tranco * 30) * tranco * 0.05,
      escala: escala * (0.6 + 0.4 * sobe), giro: -0.35 + Math.sin(t * 0.35) * 0.35 + (1 - sobe) * 3, deita: 0.06 + Math.sin(tranco * 40) * tranco * 0.07, inclina: 0.2,
      reflexo: mistura(0.28, 1.15, palco.manha),
    };
  };

  const est = { r: 0, g: 0, b: 0, feixe: 0, x: 0, larg: 1 }, tinta = new THREE.Color();
  let antes = performance.now(), t = 0, lento = 0, dpr = 0;

  return function quadro() {
    const ag = performance.now(), dt = Math.min((ag - antes) / 1000, 0.05);
    lento = mistura(lento, ag - antes, 0.03); antes = ag;
    if (!reduzir) t += dt;
    if (lento > 24 && t > 4 && (dpr || r.getPixelRatio()) > 0.8) { dpr = (dpr || r.getPixelRatio()) * 0.82; r.setPixelRatio(dpr); luz?.aliviar(); lento = 14; }

    const info = {}, mix = [0, 0, 0, 0, 0, 0]; let soma = 0;
    for (const id of IDS) {
      const i = info[id] = estado(id); if (!i.v) continue;
      const base = id === 'laboratorio' && LUZ_EXP[palco.experimento] ? [...LUZ_EXP[palco.experimento], ...LUZ.laboratorio.slice(3)] : LUZ[id], força = id === 'projetos' ? 0.12 + 0.88 * palco.neon : 1;
      soma += i.v; base.forEach((n, k) => { mix[k] += n * i.v * (k < 3 ? força : 1); });
    }
    if (soma) mix.forEach((n, k) => { mix[k] = n / soma; });
    const en = info.energia, ct = info.contato, manha = palco.manha;
    if (en.v > 0.5) mix[3] *= 0.45 + 0.55 * sai(en.p / 0.14) + 0.4 * faixa(en.p, 0.34, 0.42) * (1 - faixa(en.p, 0.54, 0.62));
    if (estreita) mix[3] *= 0.55;

    const pose = noRolo() || naEnergia(en, info.inicio) || noContato(ct, t);
    if (en.v > 0.5 && pose) mix[4] = pose.x / (meia.w * 2);
    const s = reduzir ? 1 : 1 - Math.pow(0.02, dt);
    ['r', 'g', 'b', 'feixe', 'x', 'larg'].forEach((k, i) => { est[k] = mistura(est[k], mix[i], s); });

    const fora = Math.abs(mouse.x) > 1;
    sv.x = mistura(sv.x, fora ? 0 : mouse.x, 0.05); sv.y = mistura(sv.y, fora ? 0 : mouse.y, 0.05);
    const parado = reduzir || palco.rolo;
    cam.position.x = mistura(cam.position.x, parado ? 0 : sv.x * 0.45, 0.2); cam.position.y = mistura(cam.position.y, parado ? 0 : sv.y * 0.25, 0.2); cam.lookAt(0, 0, 0);
    raio.setFromCamera(mouse, cam); raio.ray.intersectPlane(plano, alvo);

    // A luz da cena acompanha a hora: palco à noite, sol por trás no amanhecer.
    const noite = ct.v * (1 - manha);
    chave.intensity = mistura(2.6, 0.12, noite) - manha * ct.v * 0.9; chave.color.set('#ffffff').lerp(tinta.set('#ffd2a0'), manha * ct.v);
    cor.color.setRGB(est.r, est.g, est.b); cor.intensity = 5 * (1 - ct.v * 0.9);
    contra.intensity = manha * ct.v * 7; ceu.intensity = manha * ct.v * 1.5;
    tranco = Math.max(0, tranco - dt * 1.6);

    if (pose) { if (!fora && !reduzir && !palco.rolo) { pose.inclina -= sv.y * 0.12; pose.giro += sv.x * 0.25; } lata.pose(pose, t); } else lata.grupo.visible = false;
    coroa.mat.envMapIntensity = mistura(0.42, 1.1, manha); coroa.mat.color.copy(prata).lerp(ouro, suave(manha * 1.3)); coroa.mat.metalness = mistura(0.62, 0.9, manha);
    coroa.passo(t, dt, { v: ct.v, y: (-ct.d / tela.h) * meia.h * 2 + (estreita ? 0.86 : 0), cresce: reduzir ? 1 : suave(ct.e) , alvo, fora, meia, noite: 1 - manha });
    espirro.passo(dt, r.getPixelRatio());

    let algo = lata.grupo.visible || ct.v > 0 || espirro.pontos.visible;
    for (const k in chuvas) {
      const c = chuvas[k], i = info[k] ?? info.laboratorio, ativo = info[k] ? 1 : +(palco.experimento === k);
      c.forca = info[k] ? Math.min(1, i.v * 1.8) : mistura(c.forca, ativo * Math.min(1, i.v * 1.6), 0.07);
      c.escala = estreita ? 0.68 : 1; c.dy = (info[k] ? -i.d / tela.h : 0) * meia.h * 1.5; c.passo(t, dt, alvo, meia, CAM);
      algo ||= c.malha.visible;
    }

    ndc.copy(coroa.luz.position).setZ(0).project(cam);
    palco.luz.x = ((ndc.x + 1) * cv.clientWidth) / 2; palco.luz.y = ((1 - ndc.y) * cv.clientHeight) / 2;
    luz?.desenhar(t, { cor: est, feixe: est.feixe * (1 - manha), x: est.x, larg: est.larg, mouse: sv, foco: { x: (ndc.x + 1) / 2, y: (ndc.y + 1) / 2 }, brilho: noite, manha, sol: palco.sol, estrelas: prende(ct.v * 1.4 - 0.2) * (1 - faixa(manha, 0, 0.35)) });
    cv.style.visibility = algo ? '' : 'hidden';
    if (algo) r.render(cena, cam);
  };
}

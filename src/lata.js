import * as THREE from 'three';
import { sorte } from './base.js';

// O rótulo muda em tiras que correm em volta da lata (uTroca) e se abre nas costas (uAbre).
const MAPA = `#ifdef USE_MAP
  float tira = floor(vMapUv.y * 11.), lado = mod(tira, 2.) * 2. - 1.;
  float atraso = fract(sin(tira * 12.9898 + 4.1) * 43758.5453) * .45;
  float arco = abs(fract(vMapUv.x - .46) - .5) * 2.;
  float vao = smoothstep(atraso, atraso + .55, uAbre) * (.16 + .58 * fract(atraso * 7.3));
  if (arco < vao) discard;
  fio = smoothstep(.04, .0, arco - vao) * smoothstep(.0, .2, uAbre) * 1.8;
  float q = smoothstep(atraso, atraso + .55, uTroca);
  vec4 velho = texture2D(map, vMapUv + vec2(lado * q * .8, 0.));
  vec4 novo = texture2D(uMeu, vMapUv - vec2(lado * (1. - q) * .8, 0.));
  diffuseColor *= mix(velho, novo, step(fract((vMapUv.x - .46) * lado + .5), q * 1.02 - .01));
#endif`;

const MIOLO = {
  vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main() { vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform sampler2D mapa; uniform float t, brilho; varying vec2 vU; varying vec3 vN, vV;
    void main() {
      float f = max(dot(normalize(vN), normalize(vV)), 0.);
      vec2 u = vec2(vU.x * 2., vU.y * 1.5 - t * .045);
      float cod = texture2D(mapa, u).r, longe = texture2D(mapa, u * .55 + vec2(.3, t * .015)).r * .22;
      vec3 gelo = vec3(.21, .67, .91), cor = mix(vec3(.002, .02, .045), vec3(.01, .11, .2), f * f);
      cor += gelo * (cod * 2.1 + longe) * (.15 + .85 * f * f) + gelo * pow(1. - f, 4.) * .35;
      gl_FragColor = vec4(cor * brilho, 1.);
      #include <colorspace_fragment>
    }`,
};

export class Lata {
  constructor(cena, modelo, { rotulo, meu, tampa, codigo, ambiente }) {
    this.grupo = new THREE.Group(); this.giro = new THREE.Group();
    this.grupo.add(this.giro); this.grupo.visible = false; cena.add(this.grupo);
    this.u = { uMeu: { value: meu }, uTroca: { value: 0 }, uAbre: { value: 0 } };

    const papel = new THREE.MeshPhysicalMaterial({ map: rotulo, metalness: 0.45, roughness: 0.33, clearcoat: 0.7, clearcoatRoughness: 0.18 });
    papel.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uMeu; uniform float uTroca, uAbre; float fio;')
        .replace('#include <map_fragment>', MAPA)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.21, .67, .91) * fio;');
    };
    this.mats = [
      new THREE.MeshStandardMaterial({ color: '#d5dbe0', metalness: 1, roughness: 0.24 }),
      papel,
      new THREE.MeshStandardMaterial({ map: tampa, metalness: 0.7, roughness: 0.3 }),
    ];
    this.mats.forEach((m) => { m.envMap = ambiente; });
    modelo.traverse((m) => { if (m.isMesh) m.material = this.mats[+m.name.slice(-1)]; });
    this.giro.add(modelo);

    this.miolo = new THREE.Mesh(new THREE.CylinderGeometry(0.332, 0.332, 1.66, 56, 1, true), new THREE.ShaderMaterial({ ...MIOLO, uniforms: { mapa: { value: codigo }, t: { value: 0 }, brilho: { value: 0 } } }));
    this.miolo.position.y = 0.02; this.giro.add(this.miolo);

    this.furo = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), new THREE.MeshBasicMaterial({ color: '#04070a' }));
    this.furo.scale.set(1.25, 1, 1); this.furo.rotation.x = -Math.PI / 2; this.furo.position.set(0, 0.9595, 0.135); this.furo.visible = false;
    this.giro.add(this.furo);
  }

  // Tudo o que uma cena precisa dizer sobre a lata, numa chamada só.
  pose({ x = 0, y = 0, z = 0, escala = 1, giro = 0, deita = 0, inclina = 0, troca = 1, abre = 0, reflexo = 1 }, t) {
    this.grupo.visible = true;
    this.grupo.position.set(x, y, z);
    this.grupo.scale.setScalar(escala);
    this.grupo.rotation.set(inclina, 0, deita);
    this.giro.rotation.y = giro;
    this.u.uTroca.value = troca; this.u.uAbre.value = abre;
    this.miolo.visible = abre > 0.005;
    this.miolo.material.uniforms.t.value = t; this.miolo.material.uniforms.brilho.value = Math.min(1, abre * 1.6);
    this.mats.forEach((m) => { m.envMapIntensity = reflexo; });
  }
}

// O "tssss": gotas balísticas calculadas no vértice, sem custo de CPU.
export class Espirro {
  constructor(cena, n = 420) {
    const r = sorte(77), dir = new Float32Array(n * 3), dado = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, abre = 0.08 + r() ** 2 * 0.62, f = 3.4 + r() * 5.4;
      dir.set([Math.cos(a) * abre * f, f * (0.75 + r() * 0.4), Math.sin(a) * abre * f], i * 3);
      dado.set([r() * 0.42, 0.55 + r() * 1.1, 5 + r() ** 3 * 26], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('dado', new THREE.BufferAttribute(dado, 3));
    this.u = { t: { value: 99 }, px: { value: 1 }, cor: { value: new THREE.Color('#ffffff') } };
    this.pontos = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 dado; uniform float t, px; varying float vA; void main() { float q = t - dado.x, k = clamp(q / dado.y, 0., 1.); vec3 p = position * (1. - exp(-q * 1.7)) / 1.7 + vec3(0., -2.6 * q * q, 0.); vA = q > 0. ? (1. - k) * smoothstep(0., .06, q) : 0.; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = dado.z * px * (1. - k * .5) * (14. / -m.z); }',
      fragmentShader: 'uniform vec3 cor; varying float vA; void main() { vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5 || vA < .01) discard; float luz = smoothstep(.5, .1, d) * .55 + smoothstep(.16, .0, length(q + vec2(.14, .14))) * .6; gl_FragColor = vec4(cor, vA * luz); }',
    }));
    this.pontos.frustumCulled = false; this.pontos.visible = false; cena.add(this.pontos);
  }
  soltar(pos) { this.u.t.value = 0; this.pontos.position.copy(pos); this.pontos.visible = true; }
  passo(dt, px) {
    if (!this.pontos.visible) return;
    this.u.t.value += dt; this.u.px.value = px;
    if (this.u.t.value > 2.4) this.pontos.visible = false;
  }
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sorte } from './base.js';

const extr = (forma, p = 0.1, b = 0.04) => {
  const g = new THREE.ExtrudeGeometry(forma, { depth: p, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 28 });
  g.center(); return g;
};
const elipse = (x, y, a, b) => { const p = new THREE.Path(); p.absellipse(x, y, a, b, 0, Math.PI * 2); return p; };

export function geoFerradura() {
  const s = new THREE.Shape(), a0 = -1.05, a1 = Math.PI + 1.05;
  s.absellipse(0, 0, 0.92, 1.05, a0, a1, false); s.absellipse(0, 0, 0.56, 0.72, a1, a0, true); s.closePath();
  for (const a of [-0.45, 0.1, 0.65, Math.PI - 0.65, Math.PI - 0.1, Math.PI + 0.45]) s.holes.push(elipse(Math.cos(a) * 0.74, Math.sin(a) * 0.885, 0.05, 0.05));
  return extr(s, 0.12, 0.045);
}

export function faceCartao() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 324; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 324); x.fillStyle = 'rgba(8,16,50,.82)'; x.fillRect(44, 48, 250, 30);
  x.fillStyle = 'rgba(8,16,50,.28)'; x.fillRect(44, 110, 400, 17); x.fillRect(44, 146, 330, 17);
  x.fillStyle = 'rgba(8,16,50,.55)'; x.beginPath(); x.arc(70, 252, 27, 0, 7); x.fill(); x.fillRect(360, 238, 100, 28);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const geoCartao = () => new RoundedBoxGeometry(1.5, 0.95, 0.09, 4, 0.07);

// Um objeto para cada experimento: o cursor do terminal e a alma em pixels.
export function geoCursor() {
  const pontos = [[-0.5, 0.7], [-0.12, 0.7], [0.5, 0], [-0.12, -0.7], [-0.5, -0.7], [0.12, 0]];
  return extr(new THREE.Shape(pontos.map(([x, y]) => new THREE.Vector2(x, y))), 0.16, 0.03);
}

export function geoAlma() {
  const linhas = ['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'], L = 0.17;
  const cubo = new THREE.BoxGeometry(L, L, L * 1.4), c = cubo.attributes.position, m = cubo.attributes.normal, pos = [], nor = [], idx = [];
  linhas.forEach((linha, y) => [...linha].forEach((marca, x) => {
    if (marca !== 'X') return;
    const n = pos.length / 3;
    for (let i = 0; i < c.count; i++) {
      pos.push(c.getX(i) + (x - 3.5) * L, c.getY(i) - (y - 3) * L, c.getZ(i));
      nor.push(m.getX(i), m.getY(i), m.getZ(i));
    }
    cubo.index.array.forEach((k) => idx.push(k + n));
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export class Chuva {
  constructor(cena, geo, mat, { n, queda = 0.4, tam = [0.25, 0.6], prof = [-5, 2], cores = ['#fff'], semente = 7 }) {
    Object.assign(this, { n, queda, forca: 0, dy: 0 });
    this.malha = new THREE.InstancedMesh(geo, mat, n); this.malha.frustumCulled = false; cena.add(this.malha);
    const r = sorte(semente), cs = cores.map((c) => new THREE.Color(c));
    this.itens = Array.from({ length: n }, (_, i) => {
      this.malha.setColorAt(i, cs[i % cs.length]);
      return { ux: r() * 2 - 1, uy: r() * 2 - 1, z: prof[0] + r() * (prof[1] - prof[0]), s: tam[0] + r() * (tam[1] - tam[0]), f: r() * 6.28, v: 0.6 + r() * 0.8, vg: 0.2 + r() * 0.6,
        eixo: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3)),
        e: new THREE.Vector3(), w: new THREE.Vector3(), ex: new THREE.Quaternion() };
    });
  }
  passo(t, dt, alvo, meia, camZ) {
    this.malha.visible = this.forca > 0.004; if (!this.malha.visible) return;
    const { p, q, qr, s, m, tmp } = V;
    this.itens.forEach((it, i) => {
      const k = (camZ - it.z) / camZ, H = meia.h * k + 1;
      let y = it.uy * H - t * this.queda * it.v; y = ((((y + H) % (2 * H)) + 2 * H) % (2 * H)) - H;
      p.set(it.ux * meia.w * k + Math.sin(t * 0.4 + it.f) * 0.25, y, it.z);
      q.setFromAxisAngle(it.eixo, t * it.vg + it.f); q.multiply(it.q0);
      const esc = it.s * (this.escala || 1);
      tmp.copy(p).sub(alvo); tmp.z = 0; tmp.y += this.dy; const d = tmp.length();
      if (d < 2.2 && it.z > -3) { it.e.lerp(tmp.normalize().multiplyScalar((1 - d / 2.2) * 1.7), 0.13); it.w.add(tmp.set(-it.e.y, it.e.x, 0).multiplyScalar(dt * 9)); }
      else it.e.multiplyScalar(0.94);
      it.w.multiplyScalar(Math.pow(0.1, dt)); const an = it.w.length() * dt;
      if (an > 1e-5) it.ex.premultiply(qr.setFromAxisAngle(tmp.copy(it.w).normalize(), an));
      p.add(it.e); p.y += this.dy; q.premultiply(it.ex);
      m.compose(p, q, s.setScalar(esc * this.forca)); this.malha.setMatrixAt(i, m);
    });
    this.malha.instanceMatrix.needsUpdate = true;
  }
}
const V = { p: new THREE.Vector3(), tmp: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), qr: new THREE.Quaternion(), m: new THREE.Matrix4() };

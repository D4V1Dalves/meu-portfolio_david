import * as THREE from 'three';

const suave = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
const sorte = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

function geoFolha() {
  const nu = 36, nv = 12, pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = (j / nv) * 2 - 1, a = Math.abs(v);
    const larg = 0.215 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.85) + 0.012 * (1 - u);
    const nervura = 0.022 * Math.exp(-a * a * 90) * (1 - u * 0.7), veias = 0.0045 * Math.sin((u - a * 0.13) * 62) * Math.sin(a * Math.PI);
    pos.push(v * larg, u, 0.075 * a * a * Math.sin(Math.PI * u) + 0.2 * u * u - 0.07 * u + nervura + veias);
    if (i < nu && j < nv) { const k = i * (nv + 1) + j; idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class Coroa {
  constructor(cena) {
    this.grupo = new THREE.Group(); this.grupo.visible = false; cena.add(this.grupo);
    this.mat = new THREE.MeshStandardMaterial({ color: '#dde4ea', metalness: 0.62, roughness: 0.36, side: THREE.DoubleSide, envMapIntensity: 0.12 });
    this.luz = new THREE.PointLight('#ffffff', 0, 0, 2.1); this.luz.position.set(0, 3, 1.6); cena.add(this.luz);
    this.folha = geoFolha(); this.baga = new THREE.SphereGeometry(1, 24, 18); this.t = new THREE.Vector3(0, 3, 1.6);
  }

  montar(rx, ry, k) {
    this.grupo.children.forEach((c) => { if (c.geometry.type === 'TubeGeometry') c.geometry.dispose(); }); this.grupo.clear();
    const r = sorte(42), nos = 19, folhas = [], bagas = [];
    for (const lado of [1, -1]) {
      const ang = (s) => THREE.MathUtils.degToRad(-97 + s * 166), ponto = (s) => new THREE.Vector3(Math.cos(ang(s)) * rx * lado, Math.sin(ang(s)) * ry, lado * 0.05 * (1 - s));
      const tan = (s) => ponto(s + 0.01).sub(ponto(s - 0.01)).normalize();
      const curva = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => ponto(i / 39)));
      this.grupo.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 120, 0.034 * k, 8), this.mat));
      const por = (s, desvio, tam, prof, incl) => {
        const y = tan(s).applyAxisAngle(new THREE.Vector3(0, 0, 1), desvio); y.z = incl; y.normalize();
        const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
        folhas.push({ p: ponto(s).add(new THREE.Vector3(0, 0, prof * k)), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), tam: tam * k, s, f: r() * 6.28 });
      };
      for (let i = 0; i < nos; i++) {
        const s = 0.035 + (i / nos) * 0.935, tam = (1.02 - 0.38 * s) * (0.9 + r() * 0.2);
        por(s, 0.62 + r() * 0.2, tam, -0.03, 0.05); por(s + 0.012, -0.62 - r() * 0.2, tam, -0.03, 0.05); por(s + 0.024, (r() - 0.5) * 0.35, tam * 0.92, 0.08, 0.2);
        if (i % 3 === 1) for (const d of [1, -1]) { const n = tan(s).applyAxisAngle(new THREE.Vector3(0, 0, 1), d * 1.2); bagas.push({ p: ponto(s).addScaledVector(n, 0.2 * k).add(new THREE.Vector3(0, 0, 0.17 * k)), r: (0.065 + r() * 0.02) * k, s }); }
      }
      por(0.985, 0, 0.66, 0.02, 0.1);
    }
    this.folhas = folhas; this.bagas = bagas;
    this.mf = new THREE.InstancedMesh(this.folha, this.mat, folhas.length); this.mb = new THREE.InstancedMesh(this.baga, this.mat, bagas.length);
    this.mf.frustumCulled = this.mb.frustumCulled = false; this.grupo.add(this.mf, this.mb);
  }

  passo(t, dt, { v, y, cresce, alvo, fora, meia }) {
    this.grupo.visible = v > 0; this.luz.intensity = v * (meia.w < 3 ? 14 : 30); if (!v) return;
    this.grupo.position.y = y;
    if (fora) this.t.set(Math.cos(t * 0.55 + 1.2) * meia.w * 0.62, Math.sin(t * 0.55 + 1.2) * meia.h * 0.62, 1.5); else this.t.set(alvo.x, alvo.y, 1.5);
    this.luz.position.lerp(this.t, 1 - Math.pow(0.0015, dt));
    const { m, q, e, d, s } = V, L = this.luz.position;
    this.folhas.forEach((f, i) => {
      d.set(L.x - f.p.x, L.y - f.p.y - y, 0); const perto = Math.exp(-d.lengthSq() / 2.2); d.normalize();
      e.set(-d.y * perto * 0.55, d.x * perto * 0.55, Math.sin(t * 0.9 + f.f) * 0.035);
      q.setFromEuler(V.eu.setFromVector3(e)).multiply(f.q);
      this.mf.setMatrixAt(i, m.compose(f.p, q, s.setScalar(Math.max(0.0001, f.tam * suave(cresce * 2.2 - f.s * 1.2)))));
    });
    this.bagas.forEach((b, i) => this.mb.setMatrixAt(i, m.compose(b.p, V.id, s.setScalar(Math.max(0.0001, b.r * suave(cresce * 2.2 - b.s * 1.2))))));
    this.mf.instanceMatrix.needsUpdate = this.mb.instanceMatrix.needsUpdate = true;
  }
}
const V = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), id: new THREE.Quaternion(), e: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), eu: new THREE.Euler() };

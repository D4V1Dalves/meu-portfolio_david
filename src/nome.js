import gsap from 'gsap';
import { $, $$, FONTES, faixa, prende, reduzir } from './base.js';
import { estado } from './secoes.js';

// DAVID em seis faixas da largura da tela. Cada letra veste uma tipografia,
// e cada faixa é um bloco próprio, que a placa de vídeo move sem repintar.
const FL = 6, PESOS = { D: 1, A: 1.08, V: 1.08, I: 0.5 }, TOTAL = 4.66, ORDEM = [0, 3, 1, 4, 2];
const ctx = document.createElement('canvas').getContext('2d');

export function criarNome(aoTrocar) {
  const nome = $('.nome'), titulo = $('.sr', nome);
  const molas = Array.from({ length: FL }, () => ({ x: 0, v: 0 }));
  let linhas = [], letras = [], largura = 0, pronto = reduzir, sobre = null, vez = 0;

  function vestir(L, f, i = null) {
    ctx.font = FONTES[f];
    const m = ctx.measureText(L.ch), e = m.actualBoundingBoxLeft, c = m.actualBoundingBoxAscent;
    const sx = L.w / (e + m.actualBoundingBoxRight), sy = L.alt / (c + m.actualBoundingBoxDescent);
    (i === null ? L.tx : [L.tx[i]]).forEach((t) => {
      t.style.font = FONTES[f];
      t.setAttribute('transform', `translate(${L.x + e * sx} ${c * sy}) scale(${sx} ${sy})`);
    });
  }

  function montar() {
    const alt = nome.clientHeight, vao = parseFloat(getComputedStyle(nome).columnGap) || 0, vozes = letras.map((L) => L.f);
    largura = nome.clientWidth;
    let x = 0;
    const caixas = [...'DAVID'].map((ch) => {
      const w = ((largura - vao * 4) * PESOS[ch]) / TOTAL, c = { ch, x, w, alt };
      x += w + vao;
      return c;
    });
    linhas = Array.from({ length: FL }, (_, i) => {
      const y = (i * alt) / FL, h = alt / FL + 0.7, div = document.createElement('div');
      div.className = 'nome__faixa';
      div.setAttribute('aria-hidden', 'true');
      div.style.cssText = `top:${y}px;height:${h}px`;
      const pecas = caixas.map((c, n) => `<clipPath id="n${n}-${i}"><rect x="${c.x}" y="${y}" width="${c.w}" height="${h}"/></clipPath><g clip-path="url(#n${n}-${i})"><g class="m"><text fill="#f3f6f8">${c.ch}</text></g></g>`);
      div.innerHTML = `<svg viewBox="0 ${y} ${largura} ${h}" width="${largura}" height="${h}">${pecas.join('')}</svg>`;
      return div;
    });
    nome.replaceChildren(titulo, ...linhas);
    letras = caixas.map((c, n) => ({ ...c, f: vozes[n] ?? n % 3, m: linhas.map((l) => $$('.m', l)[n]), tx: linhas.map((l) => $$('text', l)[n]) }));
    letras.forEach((L) => vestir(L, L.f));
  }

  function trocar(L) {
    if (!L || L.ocupada || reduzir) return;
    const f = (L.f + 1 + Math.floor(Math.random() * (FONTES.length - 1))) % FONTES.length;
    const tl = gsap.timeline({ onComplete: () => { L.ocupada = false; } });
    L.ocupada = true;
    L.f = f;
    aoTrocar?.();
    L.m.forEach((g, i) => {
      const d = i % 2 ? 1 : -1;
      tl.to(g, { x: d * L.w * 1.05, duration: 0.32, ease: 'power3.in', onComplete: () => vestir(L, f, i) }, i * 0.035)
        .fromTo(g, { x: -d * L.w * 1.05 }, { x: 0, duration: 0.7, ease: 'expo.out', immediateRender: false }, i * 0.035 + 0.33);
    });
  }

  // O ponteiro empurra as faixas como quem passa a mão numa persiana.
  nome.addEventListener('pointermove', (e) => {
    const r = nome.getBoundingClientRect(), px = e.clientX - r.left, py = ((e.clientY - r.top) / r.height) * FL - 0.5;
    const L = letras.find((l) => px >= l.x && px <= l.x + l.w);
    if (L && L !== sobre) trocar(L);
    sobre = L;
    if (!reduzir) molas.forEach((m, i) => { m.v += prende(e.movementX, -60, 60) * 9 * Math.exp(-((py - i) ** 2) / 0.9); });
  });
  nome.addEventListener('pointerleave', () => { sobre = null; });
  nome.addEventListener('click', () => trocar(sobre));

  // Digitar D, A, V ou I troca a letra correspondente.
  addEventListener('keydown', (e) => {
    if (estado('inicio').p > 0.5 || !e.altKey || e.ctrlKey || e.metaKey) return;
    letras.filter((L) => L.ch.toLowerCase() === e.key.toLowerCase()).forEach(trocar);
  });

  if (!reduzir) setInterval(() => { if (pronto && estado('inicio').p < 0.3 && !document.hidden) trocar(letras[ORDEM[vez++ % 5]]); }, 1100);

  let larg = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== larg || innerWidth > 760) { larg = innerWidth; montar(); } });

  return {
    montar,
    entrar() {
      if (reduzir) return;
      letras.forEach((L, n) => gsap.from(L.m, { x: (i) => (i % 2 ? 1 : -1) * L.w * 1.05, duration: 1.3, ease: 'expo.out', delay: n * 0.08, stagger: 0.05, onComplete: () => { pronto = true; } }));
    },
    quadro(dt) {
      if (reduzir || !linhas.length) return;
      const { p, v } = estado('inicio');
      const vis = v && p < 0.97 ? '' : 'hidden';
      linhas.forEach((l) => { l.style.visibility = vis; });
      if (!v) return;
      linhas.forEach((l, i) => {
        const m = molas[i], q = faixa(p, 0.05 + i * 0.05, 0.62 + i * 0.06);
        m.v += (-150 * m.x - 13 * m.v) * dt;
        m.x = prende(m.x + m.v * dt, -largura * 0.12, largura * 0.12);
        const x = m.x + (i % 2 ? 1 : -1) * q ** 2.4 * largura * 1.12, css = Math.abs(x) < 0.05 ? '' : `translate3d(${x.toFixed(2)}px,0,0)`;
        if (l._css !== css) { l._css = css; l.style.transform = css; }
      });
    },
  };
}

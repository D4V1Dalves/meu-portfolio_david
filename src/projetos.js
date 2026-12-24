import gsap from 'gsap';
import { $, $$, faixa, mistura, prende, reduzir, suave, trilha } from './base.js';
import { aoMedir, estado, tela } from './secoes.js';
import { tocar } from './faixas.js';
import { palco } from './palco.js';

// Cada projeto é uma visita guiada: a tela da loja chega voando, a página se abre
// ao lado e a câmera passa por três pontos dela, cada um com a sua nota.
const N = 7, ABRE = 0.41, TOPO = 78;
const NOTAS = [[0.27, 0.45], [0.49, 0.64], [0.68, 0.86]];

function criarProjeto(sec) {
  const inv = sec.classList.contains('projeto--inv'), s = inv ? -1 : 1;
  const quadro = $('.palco', sec), telaEl = $('.tela', sec), img = $('img', telaEl), marca = $$('.marca [data-faixas]', sec);
  const notas = $$('.notas li', sec).map((el) => {
    const [x, y, z, x2] = el.dataset.foco.split(' ').map(Number);
    return { el, tiras: $$('[data-faixas]', el), x, y, z, x2: x2 ?? x };
  });
  // Sem movimento, a visita vira leitura: título, imagem e as três notas em sequência.
  if (reduzir) { [...marca, ...notas.flatMap((n) => n.tiras)].forEach((t) => tocar(t, true)); return () => {}; }
  let chaves = [], estreita = false, ultima = -2, corteAntes = '';

  function medir() {
    estreita = tela.w < 761;
    const W = telaEl.offsetWidth, H = telaEl.offsetHeight, L = telaEl.offsetLeft, T = telaEl.offsetTop, vh = quadro.offsetHeight, vw = quadro.offsetWidth;
    const x0 = estreita || inv ? 0 : ABRE * vw, x1 = estreita || !inv ? vw : (1 - ABRE) * vw, y1 = estreita ? vh * 0.5 : vh, topo = estreita ? 58 : TOPO;
    // Põe o ponto (fx, fy) da imagem no meio da janela, sem deixar sobrar vazio nas bordas.
    const foco = (fx, fy, z) => {
      const zz = estreita ? z * 1.15 : z, meioX = L + W / 2, meioY = T + H / 2, mw = (W * zz) / 2, mh = (H * zz) / 2;
      let x = (x0 + x1) / 2 - (fx - 0.5) * W * zz, y = (topo + y1) / 2 - (fy - 0.5) * H * zz;
      x = mw * 2 > x1 - x0 ? prende(x, x1 - mw, x0 + mw) : (x0 + x1) / 2;
      y = mh * 2 > y1 - topo ? prende(y, y1 - mh, topo + mh) : (topo + y1) / 2;
      return [x - meioX, y - meioY, zz];
    };
    const [a, b, c] = notas, k = estreita ? 0.5 : 1;
    // [avanço, x, y, escala, rotY, rotX, rotZ]
    chaves = [
      [0, 0, 0, 1, s * -20 * k, 6 * k, s * 2 * k], [0.19, 0, -0.015 * vh, 1, s * -8 * k, 3 * k, s * 0.8 * k],
      [NOTAS[0][0] + 0.05, ...foco(a.x, a.y, a.z), s * -3 * k, 1.5 * k, 0], [NOTAS[0][1], ...foco(a.x2, a.y, a.z * 1.04), s * 1.5 * k, 1 * k, 0],
      [NOTAS[1][0] + 0.03, ...foco(b.x, b.y, b.z), s * -2 * k, 1.5 * k, 0], [NOTAS[1][1], ...foco(b.x2, b.y, b.z * 1.04), s * 1.5 * k, 0.5 * k, 0],
      [NOTAS[2][0] + 0.03, ...foco(c.x, c.y, c.z), s * -2 * k, 1 * k, 0], [NOTAS[2][1], ...foco(c.x2, c.y, c.z * 1.04), s * 1.5 * k, 0, 0],
      [1, 0, -0.03 * vh, 1, s * 9 * k, -1 * k, s * -1 * k],
    ];
  }

  // A borda da janela é cortada em faixas que se encaixam uma de cada vez.
  function corte(p) {
    const c = faixa(p, 0.2, 0.33) * (1 - faixa(p, 0.87, 0.97));
    if (c <= 0) return 'none';
    if (estreita) return `inset(0 0 ${(suave(c) * 48).toFixed(2)}% 0)`;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const q = suave(faixa(c * 1.5, (i % 2 ? i : N - i) / N / 2, 1 + (i % 2 ? i : N - i) / N / 2)), x = mistura(-3, ABRE * 100, q), px = `${(inv ? 100 - x : x).toFixed(2)}%`;
      pts.push(`${px} ${((i / N) * 100).toFixed(2)}%`, `${px} ${(((i + 1) / N) * 100).toFixed(2)}%`);
    }
    return `polygon(${inv ? '0 0' : '100% 0'},${pts.join(',')},${inv ? '0 100%' : '100% 100%'})`;
  }

  aoMedir(medir);
  const p0 = { x: 0, y: 0 };
  sec.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { p0.x = (e.clientX / innerWidth) * 2 - 1; p0.y = (e.clientY / innerHeight) * 2 - 1; } });
  const mira = { x: 0, y: 0 };

  return function quadroProjeto() {
    const { v, e, p } = estado(sec.id);
    if (!v) { if (ultima !== -2) { ultima = -2; marca.forEach((m) => tocar(m, false)); } return; }
    const nota = NOTAS.findIndex(([a, b]) => p > a && p < b), noTitulo = e > 0.55 && (p < 0.23 || p > 0.9);
    marca.forEach((m, i) => { if (!noTitulo || p > 0 || e > 0.6 + i * 0.12) tocar(m, noTitulo); });
    if (nota !== ultima) {
      ultima = nota;
      notas.forEach((n, i) => { n.el.classList.toggle('ligada', i === nota); n.tiras.forEach((t) => tocar(t, i === nota)); });
    }
    if (!chaves.length) return;

    mira.x = mistura(mira.x, p0.x, 0.06); mira.y = mistura(mira.y, p0.y, 0.06);
    const [x, y, z, ry, rx, rz] = trilha(chaves, p), f = 1 - e, k = estreita ? 0.6 : 1;
    telaEl.style.transform = `translate3d(${x + s * f * 0.22 * tela.w}px,${y + f * 0.3 * tela.h}px,0) rotateY(${ry - s * f * 14 * k + mira.x * 2.4}deg) rotateX(${rx + f * 8 * k - mira.y * 1.8}deg) rotateZ(${rz + s * f * 3}deg) scale(${z})`;
    const c = corte(p);
    if (c !== corteAntes) { corteAntes = c; quadro.style.clipPath = c; }
  };
}

// A placa "no ar" acende como neon velho: falha, falha, pega.
export function criarNeon(aoSoar) {
  const placa = $('.neon'), letras = $$('i', placa), sec = $('#projetos');
  if (reduzir) { placa.style.setProperty('--luz', 1); palco.neon = 1; return; }
  const luz = letras.map(() => ({ v: 0 })), pintar = () => {
    letras.forEach((l, i) => l.style.setProperty('--luz', luz[i].v.toFixed(3)));
    palco.neon = luz.reduce((a, l) => a + l.v, 0) / luz.length;
  };
  let tl;
  new IntersectionObserver(([{ isIntersecting: visto }]) => {
    tl?.kill();
    if (!visto) { luz.forEach((l) => { l.v = 0; }); pintar(); return; }
    aoSoar?.();
    tl = gsap.timeline({ onUpdate: pintar });
    luz.forEach((l, i) => {
      const t = [0.1, 0.32, 0.22, 0.62][i];
      tl.to(l, { v: 0.7, duration: 0.04 }, t).to(l, { v: 0.08, duration: 0.07 }, t + 0.06).to(l, { v: 0.9, duration: 0.03 }, t + 0.2).to(l, { v: 0.25, duration: 0.09 }, t + 0.24).to(l, { v: 1, duration: 0.05 }, t + 0.42);
    });
    // Uma letra continua com mau contato.
    tl.add(gsap.timeline({ repeat: -1, repeatDelay: 2.6 }).to(luz[3], { v: 0.3, duration: 0.04 }).to(luz[3], { v: 1, duration: 0.05 }).to(luz[3], { v: 0.5, duration: 0.03 }, '+=.08').to(luz[3], { v: 1, duration: 0.06 }), 2);
  }, { threshold: 0.45 }).observe(sec);
}

export function criarProjetos() {
  const quadros = $$('.projeto').map(criarProjeto);
  return () => quadros.forEach((q) => q());
}

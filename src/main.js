import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/grenze-gotisch/index.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource/rye/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/monoton/400.css';
import '@fontsource/abril-fatface/400.css';
import '@fontsource/bagel-fat-one/400.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { criarChuva } from './chuva.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const faixa = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

let lenis = null;
if (!reduzir) { lenis = new Lenis({ lerp: 0.09 }); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { if (!lenis) return; e.preventDefault(); lenis.scrollTo(a.hash, { duration: 1.6 }); history.replaceState(null, '', a.hash); }));

const NF = 7;
$$('[data-faixas]').forEach((el) => {
  const txt = el.textContent, alt = 100 / NF;
  el.innerHTML = `<span class="sr">${txt}</span><span class="fx" aria-hidden="true">${Array.from({ length: NF }, (_, i) =>
    `<span class="fatia" style="clip-path:inset(${i ? i * alt : -30}% -5% ${i < NF - 1 ? 100 - (i + 1) * alt - 0.6 : -30}% -5%)">${txt}</span>`).join('')}</span>`;
  el._f = $$('.fatia', el); el._on = null;
  if (!reduzir) gsap.set(el._f, { xPercent: (i) => (i % 2 ? 108 : -108) });
});
function tocar(el, on) {
  if (el._on === on) return; el._on = on;
  if (reduzir) { el.style.visibility = on ? '' : 'hidden'; return; }
  el.classList.remove('inteiro');
  gsap.to(el._f, { onComplete: () => el.classList.toggle('inteiro', on), xPercent: on ? 0 : (i) => (i % 2 ? -108 : 108), duration: on ? 1.15 : 0.6, ease: on ? 'expo.out' : 'power3.in', stagger: { each: 0.055, from: on ? 'start' : 'end' }, overwrite: true });
}
function abrir(el) {
  if (el._on || reduzir) return; el._on = true;
  gsap.timeline().fromTo(el.firstElementChild, { '--a': 0, '--b': 1 }, { '--a': 100, duration: 0.5, ease: 'power3.inOut' }).to(el.firstElementChild, { '--b': 0, duration: 0.6, ease: 'power3.inOut' });
}
const olho = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.target.hasAttribute('data-barra')) { if (e.isIntersecting) abrir(e.target); }
  else if (e.isIntersecting) tocar(e.target, true); else if (!reduzir && e.target._on) { e.target._on = false; e.target.classList.remove('inteiro'); gsap.set(e.target._f, { xPercent: (i) => (i % 2 ? 108 : -108), overwrite: true }); }
}), { threshold: 0.35 });
$$('[data-faixas]:not([data-faixas=manual]),section:not(.inicio) [data-barra]').forEach((e) => olho.observe(e));

const FONTES = ['900 200px "Anybody Variable"', '800 200px "Grenze Gotisch Variable"', '400 200px Rye', '700 200px Silkscreen', '400 200px "Abril Fatface"', '400 200px Monoton', '400 200px "Bagel Fat One"'];
const ctx = document.createElement('canvas').getContext('2d'), NS = 'http://www.w3.org/2000/svg', FL = 6;
const nome = $('.nome'), letras = [];
function montarNome() {
  const alt = nome.clientHeight, larg = nome.clientWidth, pesos = { D: 1, A: 1.08, V: 1.08, I: 0.5 }, total = 4.66, gap = parseFloat(getComputedStyle(nome).columnGap) || 0;
  nome.innerHTML = ''; letras.length = 0;
  [...'DAVID'].forEach((ch, n) => {
    const w = ((larg - gap * 4) * pesos[ch]) / total, svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${alt}`); svg.setAttribute('width', w); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = Array.from({ length: FL }, (_, i) => `<clipPath id="c${n}${i}"><rect x="0" y="${(i * alt) / FL}" width="${w}" height="${alt / FL + 1.5}"/></clipPath><g clip-path="url(#c${n}${i})"><g class="m"><text fill="#f3f6f8">${ch}</text></g></g>`).join('');
    nome.append(svg); const L = { ch, w, alt, m: $$('.m', svg), tx: $$('text', svg), f: n % 3 }; letras.push(L); vestir(L, L.f);
    svg.addEventListener('pointerenter', () => trocar(L));
  });
}
function vestir(L, f, i = null) {
  ctx.font = FONTES[f]; const m = ctx.measureText(L.ch), x = m.actualBoundingBoxLeft, y = m.actualBoundingBoxAscent, sx = L.w / (x + m.actualBoundingBoxRight), sy = L.alt / (y + m.actualBoundingBoxDescent);
  (i === null ? L.tx : [L.tx[i]]).forEach((t) => { t.style.font = FONTES[f]; t.setAttribute('transform', `translate(${x * sx} ${y * sy}) scale(${sx} ${sy})`); });
}
function trocar(L) {
  if (L.ocupada || reduzir) return; L.ocupada = true;
  const f = (L.f + 1 + Math.floor(Math.random() * (FONTES.length - 1))) % FONTES.length; L.f = f;
  const tl = gsap.timeline({ onComplete: () => { L.ocupada = false; } });
  L.m.forEach((g, i) => { const d = i % 2 ? 1 : -1; tl.to(g, { x: d * L.w * 1.05, duration: 0.32, ease: 'power3.in', onComplete: () => vestir(L, f, i) }, i * 0.035).fromTo(g, { x: -d * L.w * 1.05 }, { x: 0, duration: 0.7, ease: 'expo.out', immediateRender: false }, i * 0.035 + 0.33); });
}

const GRUPOS = [['Laravel', 'MySQL', 'Redis', 'Docker', 'Nginx', 'Linux'], ['Git', 'GitHub Actions', 'Sentry', 'Postman', 'Wireshark', 'Power BI']];
const VISUAL = ['font:850 1em var(--ener);font-stretch:140%', 'font:700 1.12em/1 var(--gotica)', 'font:400 .9em Rye', 'font:700 .86em Silkscreen', 'font:400 .98em "Abril Fatface"', 'font:400 1em "Bagel Fat One"'];
const fitas = $$('.fita').map((f, k) => { const h = GRUPOS[k].map((n, i) => `<span style='${VISUAL[(i + k * 2) % 6]}'>${n}</span>`).join(''); f.innerHTML = `<div>${h}</div>`.repeat(4); return { p: $$('div', f), x: 0, d: k ? 1 : -1 }; });

if (!reduzir) criarChuva($('#irriga'));

const ac = $('.acende'); ac.innerHTML = ac.textContent.split(' ').map((p) => `<span>${p}</span>`).join(' '); const palavras = $$('span', ac);

const energia = $('#energia'), fa = $$('.fase--a [data-faixas]'), fb = $$('.fase--b [data-faixas]'), pars = $$('[data-par]'), telas = $$('.tela').map((el) => ({ el, sec: el.closest('section'), inv: !!el.closest('.projeto--inv') }));
gsap.ticker.add((_, dt) => {
  const vh = innerHeight, b = energia.getBoundingClientRect(), p = -b.top / (b.height - vh);
  fa.forEach((e, i) => tocar(e, p > 0.1 + i * 0.05 && p < 0.53)); fb.forEach((e, i) => tocar(e, p > 0.6 + i * 0.06));
  const a = ac.getBoundingClientRect(), q = faixa(vh * 0.88 - a.top, 0, a.height + vh * 0.3); palavras.forEach((s, i) => { s.style.opacity = 0.16 + 0.84 * faixa(q * palavras.length * 1.1, i, i + 2.5); });
  if (reduzir) return;
  pars.forEach((e) => { const r = e.parentElement.getBoundingClientRect(); e.style.transform = `translateX(${(r.top + r.height / 2 - vh / 2) * e.dataset.par}px)`; });
  telas.forEach(({ el, sec, inv }) => { const r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; const e = 1 - faixa(r.top, 0, vh), k = faixa(-r.top, 0, r.height - vh), s = inv ? -1 : 1;
    el.style.transform = `translate3d(${s * (1 - e) * 22}vw,${(1 - e) * 30 - k * 9}vh,${-k * 120}px) rotateY(${s * (-34 + e * 14 + k * 26)}deg) rotateX(${14 - e * 8 - k * 6}deg) rotateZ(${s * (5 - e * 3)}deg)`; });
  const vel = lenis ? Math.abs(lenis.velocity) : 0;
  fitas.forEach((f) => { const w = f.p[0].offsetWidth; f.x = (f.x + (0.09 + vel * 0.02) * dt) % w; f.p.forEach((e) => { e.style.transform = `translateX(${f.d < 0 ? -f.x : f.x - w}px)`; }); });
});

await Promise.race([Promise.all(FONTES.map((f) => document.fonts.load(f, 'DAVI'))), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
montarNome();
let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw || innerWidth > 760) { lw = innerWidth; montarNome(); } });
if (!reduzir) {
  letras.forEach((L, n) => gsap.from(L.m, { x: (i) => (i % 2 ? 1 : -1) * L.w * 1.05, duration: 1.3, ease: 'expo.out', delay: 0.1 + n * 0.09, stagger: 0.05 }));
  gsap.delayedCall(0.9, () => $$('.inicio [data-barra]').forEach(abrir));
  let v = 0; setInterval(() => { if (scrollY < innerHeight && !document.hidden) trocar(letras[[0, 3, 1, 4, 2][v++ % 5]]); }, 1100);
}
import('./cena.js').then(({ criarCena }) => criarCena($('#cena'), $('#luz'), { reduzir })).catch((e) => console.warn('3D indisponível', e));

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
import { $, $$, FONTES, faixa, reduzir } from './base.js';
import { aoMedir, caixa, estado, tela, vigiar } from './secoes.js';
import { abrir, iniciarFaixas, tocar } from './faixas.js';
import { criarAbertura } from './abertura.js';
import { criarNome } from './nome.js';
import { criarNoite } from './noite.js';
import { criarLuz } from './luz.js';
import { criarChuva } from './chuva.js';
import { criarNeon, criarProjetos } from './projetos.js';
import { criarLaboratorio } from './laboratorio.js';
import { criarFitas, criarRotulo } from './ferramentas.js';
import { criarContato } from './contato.js';

// ---------- Som: só existe depois do primeiro clique no botão ----------
let som = null;
const soar = (nome, op) => som?.efeito(nome, op);
const botaoSom = $('.topo__som');
botaoSom.addEventListener('click', async () => {
  som ??= (await import('./som.js')).criarSom();
  if (som.ligado) som.desligar(); else await som.ligar();
  botaoSom.setAttribute('aria-pressed', som.ligado);
});

// ---------- Rolagem ----------
let lenis = null;
if (!reduzir) {
  lenis = new Lenis({ lerp: 0.09 });
  if (import.meta.env.DEV) window.__lenis = lenis;
}
gsap.ticker.lagSmoothing(0);
function rolar(y) {
  const longe = Math.abs(y - scrollY) / tela.h;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(3.2, 1 + longe * 0.12), easing: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2), lock: true });
  else scrollTo(0, y);
}
function ir(hash) {
  // No contato, o destino é o fim da cena: o sol já nasceu e o e-mail está legível.
  const c = caixa(hash.slice(1)), y = hash === '#contato' && c ? c.topo + c.alt - tela.h : c?.topo ?? 0;
  rolar(y);
  history.replaceState(null, '', hash);
  const alvo = $(hash);
  alvo.setAttribute('tabindex', '-1');
  alvo.focus({ preventScroll: true });
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); menu.open && fecharMenu(); ir(a.hash); }));

// ---------- Menu do celular ----------
const menu = $('.menu');
function fecharMenu() { menu.close(); lenis?.start(); }
$('.topo__menu').addEventListener('click', () => { menu.showModal(); lenis?.stop(); soar('faixa'); });
$('.menu__fecha').addEventListener('click', fecharMenu);
menu.addEventListener('cancel', () => lenis?.start());

// ---------- Seções ----------
const abertura = criarAbertura();
iniciarFaixas(() => soar('faixa'));
const nome = criarNome(() => soar('letra', { forca: 0.5 })), noite = criarNoite(), projetos = criarProjetos(), fitas = criarFitas(), rotulo = criarRotulo(), contato = criarContato(soar);
criarLaboratorio(soar);
noite.aoIr((y) => { soar('relogio'); rolar(y); });
criarNeon(() => soar('clique'));
if (!reduzir) criarChuva($('#irriga'));

const pe = $('.inicio__pe'), acende = $('.acende');
acende.innerHTML = acende.textContent.split(' ').map((p) => `<span>${p}</span>`).join(' ');
const palavras = $$('span', acende);
let caixaAcende = { topo: 0, alt: 1 };

const fases = [['.fase--a', 0.05, 0.3], ['.fase--b', 0.35, 0.53], ['.metade--frente', 0.64, 0.785], ['.metade--dentro', 0.845, 1.1]].map(([s, a, b]) => ({ el: $(s), tiras: $$(`${s} [data-faixas]`), a, b }));
const pars = $$('[data-par]').map((el) => ({ el, k: +el.dataset.par, meio: 0 }));

// "E fica bom quando": a linha do meio da tela se alarga até preencher a largura.
const linhas = $$('.bom__lista li').map((el) => ({ el, meio: 0, k: -1 })), LARGO = innerWidth < 761 ? 100 : 138;
function medirLinhas() {
  const larg = $('.bom__lista').clientWidth;
  linhas.forEach((l) => { l.el.style.cssText = `font-size:100px;font-stretch:${LARGO}%;font-weight:850;width:max-content`; });
  const medidas = linhas.map((l) => l.el.offsetWidth);
  linhas.forEach((l, i) => { l.el.style.cssText = `font-size:${Math.min(170, (larg / medidas[i]) * 99).toFixed(1)}px`; l.k = -1; });
  linhas.forEach((l) => { const r = l.el.getBoundingClientRect(); l.meio = r.top + scrollY + r.height / 2; });
}

aoMedir(() => {
  const r = acende.getBoundingClientRect();
  caixaAcende = { topo: r.top + scrollY, alt: r.height };
  pars.forEach((p) => { const q = p.el.parentElement.getBoundingClientRect(); p.meio = q.top + scrollY + q.height / 2; });
  medirLinhas();
});

function textos() {
  const en = estado('energia'), ini = estado('inicio');
  if (!reduzir) { const o = (1 - faixa(ini.p, 0.08, 0.34)).toFixed(3); if (pe._o !== o) { pe._o = o; pe.style.opacity = o; } }
  fases.forEach(({ el, tiras, a, b }) => {
    const on = en.v > 0.5 && en.p > a && en.p < b;
    tiras.forEach((t, i) => tocar(t, on && en.p > a + i * 0.012));
    el.classList.toggle('ligada', on);
  });
  if (!estado('sobre').v && !estado('laboratorio').v) return;
  const q = faixa(tela.h * 0.88 - (caixaAcende.topo - tela.y), 0, caixaAcende.alt + tela.h * 0.3) * palavras.length * 1.1;
  palavras.forEach((s, i) => { const o = 0.45 + 0.55 * faixa(q, i, i + 2.5); if (s._o !== o) { s._o = o; s.style.opacity = o; } });
  if (reduzir) return;
  pars.forEach((p) => { p.el.style.transform = `translateX(${((p.meio - tela.y - tela.h / 2) * p.k).toFixed(1)}px)`; });
  linhas.forEach((l) => {
    const d = Math.abs(l.meio - tela.y - tela.h * 0.5) / (tela.h * 0.4);
    if (d > 1.6 && l.k === 0) return;
    const k = Math.round((1 - Math.min(1, d)) ** 1.5 * 20) / 20;
    if (k === l.k) return;
    l.k = k;
    l.el.style.fontStretch = `${62 + (LARGO - 62) * k}%`; l.el.style.fontWeight = Math.round(450 + 400 * k); l.el.style.opacity = 0.55 + 0.45 * k;
  });
}

// ---------- Peças pesadas: carregam quando a pessoa chega perto ----------
const perto = (el, carregar) => {
  const olho = new IntersectionObserver(([e]) => { if (e.isIntersecting) { olho.disconnect(); carregar().catch((err) => console.warn('Peça indisponível:', err)); } }, { rootMargin: '120% 0px' });
  olho.observe(el);
};
// O laço e o quadro entram sozinhos quando os arquivos deles existirem em src/.
const emObra = import.meta.glob(['./laco.js', './quadro.js']);
let vidro = null;
perto($('#irriga'), async () => { vidro = (await import('./vidro.js')).criarVidro($('.tela__vidro'), $('#irriga .tela img'), { reduzir }); });
// O laço avisa o som duas vezes por arremesso (ida e estalo); o buffer já tem as duas embutidas numa só.
perto($('#nogueira'), async () => { (await emObra['./laco.js']?.())?.criarLaco($('.laco'), { reduzir, alvo: $('.marca--nogueira'), aoSoar: (nome, o) => o.momento === 'arremesso' && soar(nome, o) }); });
perto($('#quadro'), async () => { (await emObra['./quadro.js']?.())?.criarQuadro($('.bolso__quadro'), { reduzir, aoSoar: soar }); });
perto($('.arko'), async () => { (await import('./arco.js')).criarArco($('.arko__jogo'), { reduzir, aoSoar: soar }); });

// ---------- Um relógio só: rolagem, página, 3D ----------
const luz = criarLuz($('#luz'));
if (!luz) document.documentElement.classList.add('semluz');
let cena = null;
gsap.ticker.add((t, ms) => {
  lenis?.raf(t * 1000);
  const dt = Math.min(ms / 1000, 0.05), vel = Math.abs(lenis?.velocity ?? 0);
  tela.y = scrollY;
  const f = noite();
  nome.quadro(dt); textos(); projetos(); fitas(dt, vel); rotulo(); contato();
  const agua = estado('irriga');
  vidro?.secar(agua.v ? faixa(agua.p, 0.05, 0.24) : 0);
  if (som?.ligado) {
    som.noite(f);
    som.cena('lata', Math.max(estado('energia').v * 0.8, estado('contato').v * 0.3)); som.cena('chuva', agua.v);
    som.cena('western', estado('nogueira').v); som.cena('servidor', Math.max(estado('fuel').v, estado('quadro').v));
  }
  cena?.();
});
vigiar(() => lenis?.resize());

import('./cena.js').then(({ criarCena }) => criarCena($('#cena'), luz)).then((q) => { cena = q; }).catch((e) => console.warn('3D indisponível:', e));

// ---------- Entrada ----------
let prontas = 0;
await Promise.race([
  Promise.all(FONTES.map((f) => document.fonts.load(f, 'DAVI').finally(() => { prontas++; abertura.avanco(prontas / (FONTES.length + 1)); }))),
  new Promise((r) => { setTimeout(r, 4000); }),
]).catch(() => {});
nome.montar();
abertura.avanco(1);
abertura.abrir(() => { nome.entrar(); soar('faixa'); gsap.delayedCall(0.75, () => $$('.inicio [data-barra]').forEach(abrir)); });
if (location.hash && $(location.hash)) requestAnimationFrame(() => ir(location.hash));

import { $$, prende } from './base.js';

// Onde cada seção começa e quanto mede. Medido uma vez, não a cada quadro.
const caixas = new Map(), ouvintes = new Set();
export const tela = { y: 0, w: innerWidth, h: innerHeight, total: 1 };

export function medir() {
  tela.w = document.documentElement.clientWidth;
  tela.h = innerHeight;
  tela.y = scrollY;
  $$('main > section, body > footer, [data-caixa]').forEach((el) => {
    const r = el.getBoundingClientRect();
    caixas.set(el.id || el.dataset.caixa, { topo: r.top + tela.y, alt: r.height });
  });
  tela.total = Math.max(1, document.documentElement.scrollHeight - tela.h);
  ouvintes.forEach((f) => f());
}
export const aoMedir = (f) => { ouvintes.add(f); };
export const caixa = (id) => caixas.get(id);

const vazio = { v: 0, d: 0, p: 0, e: 0 };
// v: quanto da tela a seção ocupa; d: distância até encaixar; e: entrada (0 a 1); p: avanço enquanto presa.
export function estado(id) {
  const c = caixas.get(id);
  if (!c) return vazio;
  const topo = c.topo - tela.y, fundo = topo + c.alt;
  return {
    v: prende((Math.min(fundo, tela.h) - Math.max(topo, 0)) / tela.h),
    d: topo > 0 ? topo : fundo < tela.h ? fundo - tela.h : 0,
    e: prende(1 - topo / tela.h),
    p: prende(-topo / Math.max(1, c.alt - tela.h)),
  };
}

let fila = 0;
export function vigiar(depois) {
  const pedir = () => { clearTimeout(fila); fila = setTimeout(() => { medir(); depois?.(); }, 120); };
  new ResizeObserver(pedir).observe(document.querySelector('main'));
  addEventListener('resize', pedir);
  medir();
}

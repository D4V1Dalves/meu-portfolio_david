export const $ = (s, e = document) => e.querySelector(s);
export const $$ = (s, e = document) => [...e.querySelectorAll(s)];

export const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const semMouse = matchMedia('(hover: none)').matches;
export const BASE = import.meta.env.BASE_URL;

export const prende = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const faixa = (v, a, b) => prende((v - a) / (b - a));
export const mistura = (a, b, t) => a + (b - a) * t;
export const suave = (v) => { const p = prende(v); return p * p * (3 - 2 * p); };
export const sai = (v) => 1 - (1 - prende(v)) ** 3;
export const sorte = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// Caminha por quadros-chave [tempo, ...valores] com partida e chegada suaves.
export function trilha(chaves, t) {
  let i = 0;
  while (i < chaves.length - 2 && t > chaves[i + 1][0]) i++;
  const a = chaves[i], b = chaves[i + 1], q = suave(faixa(t, a[0], b[0]));
  return a.slice(1).map((v, k) => mistura(v, b[k + 1], q));
}

// As vozes do site: cada letra e cada ferramenta aparece numa delas.
export const FONTES = ['900 200px "Anybody Variable"', '800 200px "Grenze Gotisch Variable"', '400 200px Rye', '700 200px Silkscreen', '400 200px "Abril Fatface"', '400 200px Monoton', '400 200px "Bagel Fat One"'];

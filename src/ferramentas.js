import { $, $$, faixa, mistura, prende, reduzir, suave } from './base.js';
import { aoMedir, caixa, estado, tela } from './secoes.js';
import { palco } from './palco.js';
import { barrasSvg, letreiro } from './rotulo.js';

const GRUPOS = [['Laravel', 'MySQL', 'Redis', 'Docker', 'Nginx', 'Linux'], ['Git', 'GitHub Actions', 'Sentry', 'Postman', 'Wireshark', 'Power BI']];
const VISUAL = ['font:850 1em var(--ener);font-stretch:140%', 'font:700 1.12em/1 var(--gotica)', 'font:400 .9em Rye', 'font:700 .86em Silkscreen', 'font:400 .98em "Abril Fatface"', 'font:400 1em "Bagel Fat One"'];

export function criarFitas() {
  const fitas = $$('.fita').map((f, k) => {
    const nomes = GRUPOS[k].map((n, i) => `<span style='${VISUAL[(i + k * 2) % 6]}'>${n}</span>`).join('');
    f.innerHTML = `<div>${nomes}</div>`.repeat(4);
    return { p: $$('div', f), x: 0, lado: k ? 1 : -1, w: 1 };
  });
  aoMedir(() => fitas.forEach((f) => { f.w = f.p[0].offsetWidth || 1; }));
  return (dt, vel) => {
    if (reduzir || !estado('ferramentas').v) return;
    fitas.forEach((f) => {
      f.x = (f.x + (90 + vel * 20) * dt) % f.w;
      f.p.forEach((e) => { e.style.transform = `translateX(${f.lado < 0 ? -f.x : f.x - f.w}px)`; });
    });
  };
}

// A lata rola pela tela e deixa o rótulo aberto atrás dela, sem escorregar:
// cada pixel andado é um pixel de rótulo desenrolado.
export function criarRotulo() {
  const el = $('.rotulo'), marca = $('.rotulo__nome', el);
  $('.rotulo__anel', el).textContent = '+ Front-end + Back-end + Insistente + Fé '.repeat(6);
  $('.rotulo__barras', el).innerHTML = barrasSvg('D4V1Dalves');

  const arte = document.createElement('canvas');
  marca.append(arte);
  const pintar = () => {
    const w = marca.clientWidth, h = marca.clientHeight, d = Math.min(2, devicePixelRatio);
    if (!w || !h || (arte.width === Math.round(w * d) && arte.height === Math.round(h * d))) return;
    arte.width = Math.round(w * d); arte.height = Math.round(h * d);
    const x = arte.getContext('2d');
    x.scale(d, d);
    letreiro(x, 4, 0, w - 8, h, { tiras: 6, desvio: 4, cor: '#05080b' });
  };
  aoMedir(pintar);
  document.fonts.ready.then(pintar);
  if (reduzir) return () => {};

  let ligado = null;
  const cortar = (v) => { if (v !== ligado) { ligado = v; el.style.clipPath = v; } };
  let L = 0, T = 0, W = 0, H = 0;
  aoMedir(() => { L = el.offsetLeft; T = el.offsetTop; W = el.offsetWidth; H = el.offsetHeight; });

  return () => {
    const s = estado('desenrola'), c = caixa('desenrola');
    if (!c || !s.v) { palco.rolo = null; return; }
    if (tela.w < 761) {
      // Celular: a lata deitada desce com a rolagem e o rótulo vai aparecendo acima dela.
      const topo = c.topo - tela.y + T, raio = W * 0.208, y = mistura(tela.h * 0.3, tela.h * 0.7, faixa(tela.h - topo, 0, tela.h)), fim = topo + H;
      const yl = Math.max(topo, Math.min(y, fim + raio * 1.6));
      cortar(`inset(0 0 ${prende(100 - ((yl - topo) / H) * 100, 0, 100).toFixed(2)}% 0)`);
      palco.rolo = yl > tela.h + raio * 2 ? null : { x: tela.w / 2, y: yl, alt: W, giro: (yl - topo) / raio, deita: Math.PI / 2 };
      return;
    }
    const topo = s.d + T, raio = H * 0.208, k = suave(faixa(s.p, 0.05, 0.84)), x = mistura(L + raio * 0.4, L + W + raio * 1.06, k);
    cortar(`inset(0 ${prende(100 - ((x - L) / W) * 100, 0, 100).toFixed(2)}% 0 0)`);
    palco.rolo = { x, y: topo + H / 2, alt: H, giro: (x - (L + W + raio * 1.06)) / raio + faixa(s.p, 0.84, 1) * 0.5, deita: 0 };
  };
}

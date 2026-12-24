import gsap from 'gsap';
import { $$, reduzir } from './base.js';

// A assinatura do site: o texto é cortado em tiras que deslizam em sentidos alternados.
const N = 7;
const fora = (i) => (i % 2 ? 108 : -108);

export function fatiar(el) {
  if (el._f) return;
  const txt = el.textContent, alt = 100 / N, attr = txt.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const tiras = Array.from({ length: N }, (_, i) => {
    const cima = i ? i * alt : -30, baixo = i < N - 1 ? 100 - (i + 1) * alt - 0.6 : -30;
    return `<span class="fatia" data-t="${attr}" style="clip-path:inset(${cima}% -5% ${baixo}% -5%)"></span>`;
  });
  el.innerHTML = `<span class="sr">${txt}</span><span class="fx" aria-hidden="true">${tiras.join('')}</span>`;
  el._f = $$('.fatia', el);
  el._on = null;
  if (!reduzir) gsap.set(el._f, { xPercent: fora });
}

export function tocar(el, on) {
  if (el._on === on) return;
  el._on = on;
  if (reduzir) { el.querySelector('.fx').style.visibility = on ? '' : 'hidden'; return; }
  el.classList.remove('inteiro');
  gsap.to(el._f, {
    xPercent: on ? 0 : (i) => -fora(i),
    duration: on ? 1.15 : 0.6,
    ease: on ? 'expo.out' : 'power3.in',
    stagger: { each: 0.055, from: on ? 'start' : 'end' },
    overwrite: true,
    onComplete: () => el.classList.toggle('inteiro', on),
  });
}

function guardar(el) {
  el._on = false;
  el.classList.remove('inteiro');
  gsap.set(el._f, { xPercent: fora, overwrite: true });
}

export function abrir(el) {
  if (el._on || reduzir) return;
  el._on = true;
  gsap.timeline()
    .fromTo(el.firstElementChild, { '--a': 0, '--b': 1 }, { '--a': 100, duration: 0.5, ease: 'power3.inOut' })
    .to(el.firstElementChild, { '--b': 0, duration: 0.6, ease: 'power3.inOut' });
}

export function iniciarFaixas(aoTocar) {
  $$('[data-faixas]').forEach(fatiar);
  const olho = new IntersectionObserver((es) => es.forEach(({ target: el, isIntersecting: visto }) => {
    if (el.hasAttribute('data-barra')) { if (visto) abrir(el); return; }
    if (visto) { tocar(el, true); aoTocar?.(); } else if (!reduzir && el._on) guardar(el);
  }), { threshold: 0.35 });
  $$('[data-faixas]:not([data-faixas=manual]), section:not(.inicio) [data-barra]').forEach((e) => olho.observe(e));
}

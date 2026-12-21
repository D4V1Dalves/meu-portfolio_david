// Adaptado de "CSS Rain Effect", de Aaron Rickle: https://codepen.io/arickle/pen/XKjMZY
const entre = (a, b) => a + Math.random() * (b - a);

function fileira(classe, lado, passo) {
  const el = document.createElement('div'); el.className = `chuva ${classe}`; el.setAttribute('aria-hidden', 'true');
  let html = '';
  for (let x = 0; x < 100;) {
    const salto = entre(2, 5); x += salto * passo;
    html += `<div class="pingo" style="${lado}:${x.toFixed(1)}%;bottom:${(salto * 2 + 99).toFixed(1)}%;--atraso:${entre(0, 1).toFixed(2)}s;--dura:${entre(0.5, 0.6).toFixed(3)}s"><div class="risco"></div><div class="respingo"></div></div>`;
  }
  el.innerHTML = html; return el;
}

export function criarChuva(secao) {
  const passo = innerWidth < 760 ? 2 : 1;
  secao.querySelector('.preso').prepend(fileira('chuva--fundo', 'right', passo), fileira('chuva--frente', 'left', passo));
  new IntersectionObserver(([e]) => secao.classList.toggle('chovendo', e.isIntersecting)).observe(secao);
}

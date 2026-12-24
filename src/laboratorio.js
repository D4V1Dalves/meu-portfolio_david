import { $, $$, BASE } from './base.js';
import { palco } from './palco.js';

// A imagem do experimento abre como persiana: lâminas que giram uma depois da outra.
const LAMINAS = 9;

function montarPersiana(el) {
  const src = BASE + el.dataset.img.slice(1), caixa = document.createElement('div');
  caixa.className = 'persiana__laminas';
  caixa.setAttribute('aria-hidden', 'true');
  caixa.append(...Array.from({ length: LAMINAS }, (_, i) => {
    const l = document.createElement('i');
    l.style.cssText = `--i:${i};background-image:url("${src}");background-position:0 ${(i / (LAMINAS - 1)) * 100}%;background-size:100% ${LAMINAS * 100}%`;
    return l;
  }));
  el.append(caixa);
}

export function criarLaboratorio(aoSoar) {
  const exps = $$('.exp').map((el) => ({ el, botao: $('button', el), dentro: $('.exp__dentro', el), nome: el.className.match(/exp--(\w+)/)[1] }));
  $$('.persiana').forEach(montarPersiana);

  function abrir(qual) {
    exps.forEach((x) => {
      const on = x === qual;
      x.el.classList.toggle('aberto', on);
      x.botao.setAttribute('aria-expanded', on);
      x.dentro.inert = !on;
    });
    palco.experimento = qual?.nome ?? null;
  }
  exps.forEach((x) => x.botao.addEventListener('click', () => { aoSoar?.('faixa'); abrir(x.el.classList.contains('aberto') ? null : x); }));
  abrir(exps[0]);

  // Os objetos 3D do experimento só chovem enquanto a lista está na tela.
  const lista = $('.exps');
  new IntersectionObserver(([{ isIntersecting: visto }]) => {
    palco.experimento = visto ? exps.find((x) => x.el.classList.contains('aberto'))?.nome ?? null : null;
    lista.classList.toggle('a-vista', visto);
  }, { rootMargin: '-30% 0px -30% 0px' }).observe(lista);
}

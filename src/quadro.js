import gsap from 'gsap';
import { $, $$, prende } from './base.js';
import './quadro.css';

// O FuelBoard de verdade é fechado para a equipe; este cabe no bolso. Cada cartão é um recurso do sistema.
const COLUNAS = ['A fazer', 'Fazendo', 'Feito'];
const FEITO = 2;
const CARTOES = [
  { titulo: 'Painel do dia', texto: 'Em andamento, concluídos, horas e atrasos, logo na primeira tela.', coluna: 1, desenho: 'painel' },
  { titulo: 'Onde o trabalho para', texto: 'Barras mostram quantos itens há em cada status.', coluna: 0, desenho: 'barras' },
  { titulo: 'Radar de saúde das contas', texto: 'A IA avisa quando o pacote de horas chega perto do limite.', coluna: 0, desenho: 'radar' },
  { titulo: 'Horas por cliente', texto: 'Um timer em qualquer item, com o atalho T.', coluna: 0, desenho: 'relogio' },
  { titulo: 'Busca com IA', texto: 'Ctrl K abre a busca de qualquer lugar.', coluna: 1, desenho: 'busca' },
];
const RELOGIO = 3;
const BUSCA = 4;

const AJUDA = {
  mouse: 'Arraste os cartões até Feito. Clicar também empurra.',
  toque: 'Toque e o cartão anda. Segure para arrastar.',
  teclado: 'Espaço pega e solta, setas movem, Esc devolve.',
};
const TECLAS = 'Espaço pega e solta o cartão. Setas movem entre colunas e posições. Esc devolve. Enter manda para a próxima coluna.';
// A busca digita o nome de outro cartão, e ele se acende quando é achado.
const BUSCAS = [['radar', 2], ['horas', 3], ['painel', 0], ['barras', 1]];
const SETAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const LADO_A_LADO = 720;  // a partir desta largura as três colunas cabem juntas
const ESPERA = 180;       // no toque, segurar antes de arrastar deixa a rolagem da página livre
const TIRAS = 5;
const ANGULOS = [28, 104, 164, 236, 312];

const fora = (i) => (i % 2 ? 106 : -106);
const dois = (v) => String(Math.floor(v)).padStart(2, '0');
// Passou do limite, o cartão ainda anda, mas cada vez menos: nunca sai mais que a folga.
const elastico = (v, a, b, folga) => {
  if (v < a) return a - folga * (1 - Math.exp((v - a) / folga));
  if (v > b) return b + folga * (1 - Math.exp((b - v) / folga));
  return v;
};

// Os desenhos leem o próprio quadro: --n0 a --n2 contam os cartões de cada coluna, --c0 a --c4
// dizem onde cada cartão está e --h0, --h1 são as horas do timer. Nenhum número é inventado.
const digitos = '01234567890123456789'.split('').join('\n');
const rolo = (conta, i) => `<span class="quadro-rolo" style="--n:${conta};--i:${i}"><i>${digitos}</i></span>`;
const numero = (cor, conteudo) => `<span class="quadro-numero" style="--cor:var(--q-${cor})">${conteudo}</span>`;
const DESENHOS = {
  painel: [
    numero('laranja', rolo('var(--n1)', 0)),
    numero('verde', rolo('var(--n2)', 1)),
    numero('cor2', `${rolo('var(--h0)', 2)}<b>,</b>${rolo('var(--h1)', 3)}<b>h</b>`),
    numero('vermelho', rolo('var(--n0)', 4)),
  ].join(''),
  barras: COLUNAS.map((_, n) => `<span class="quadro-barra" style="--v:var(--n${n});--cor:var(--q-cor${n});--i:${n}"><i></i></span>`).join(''),
  radar: '<span class="quadro-radar"><svg viewBox="-50 -50 100 100"><circle r="16"/><circle r="31"/><circle class="quadro-limite" r="46"/>'
    + '<path d="M-50 0H50M0-50V50"/></svg><i class="quadro-feixe"></i>'
    + `${ANGULOS.map((a, i) => `<i class="quadro-eco" style="--c:var(--c${i});--a:${a}"></i>`).join('')}</span>`,
  relogio: '<span class="quadro-hora">00:00,0</span><span class="quadro-tecla">T</span><span class="quadro-regua"><i></i></span>',
  busca: '<span class="quadro-campo"><svg viewBox="0 0 16 16"><circle cx="6.8" cy="6.8" r="4.6"/><path d="m10.3 10.3 3.9 3.9"/></svg>'
    + '<span class="quadro-digitado">radar</span><span class="quadro-atalho"><kbd>Ctrl</kbd><kbd>K</kbd></span></span>',
};

const cartaoHtml = ({ titulo, texto, desenho }, i, teclas) => `
  <li class="quadro-vaga" data-cartao="${i}">
    <div class="quadro-cartao" role="button" tabindex="0" aria-roledescription="cartão" aria-label="${titulo}. ${texto}" aria-describedby="${teclas}">
      <div class="quadro-face quadro-face--${desenho}">
        <span class="quadro-texto"><strong class="quadro-titulo"><span>${titulo}</span></strong><span class="quadro-descricao">${texto}</span></span>
        <span class="quadro-desenho" aria-hidden="true">${DESENHOS[desenho]}</span>
      </div>
    </div>
  </li>`.trim();

let serie = 0;

function montar(container, reduzir) {
  const id = `quadro-${(serie += 1)}`;
  const raiz = document.createElement('div');
  raiz.className = reduzir ? 'quadro quadro--parado' : 'quadro quadro--antes';
  raiz.setAttribute('role', 'group');
  raiz.setAttribute('aria-label', 'Quadro do FuelBoard');
  const reflexo = Array.from({ length: 6 }, (_, k) => `<i style="--k:${k};--d:${k % 2 ? 1 : -1}"></i>`).join('');
  const estante = `<span class="quadro-estante" aria-hidden="true">${'<i></i>'.repeat(CARTOES.length)}</span>`;
  raiz.innerHTML = `
    <p class="quadro-ajuda"></p>
    <div class="quadro-colunas">${COLUNAS.map((_, n) => `
      <div class="quadro-coluna" style="--cor:var(--q-cor${n})">
        <span class="quadro-reflexo" aria-hidden="true">${reflexo}</span>
        <h4 class="quadro-nome" id="${id}-${n}"></h4>
        ${n === FEITO ? estante : ''}
        <ul class="quadro-lista" role="list" aria-labelledby="${id}-${n}">${CARTOES.map((c, i) => (c.coluna === n ? cartaoHtml(c, i, `${id}-teclas`) : '')).join('')}</ul>
      </div>`).join('')}
    </div>
    <div class="quadro-fim" inert>
      <p class="quadro-recado"><span></span><span></span></p>
      <button class="quadro-botao" type="button">Bagunçar de novo</button>
    </div>
    <p class="quadro-sr" id="${id}-teclas">${TECLAS}</p>
    <p class="quadro-sr quadro-voz" aria-live="assertive" aria-atomic="true"></p>`;
  container.append(raiz);
  return raiz;
}

// Texto em tiras, como os títulos do site: a cópia inteira fica para o leitor de tela.
function fatiar(el, texto) {
  const alt = 100 / TIRAS;
  const fatias = Array.from({ length: TIRAS }, (_, i) => {
    const cima = i ? i * alt : -30, baixo = i < TIRAS - 1 ? 100 - (i + 1) * alt - 0.5 : -30;
    return `<span style="clip-path:inset(${cima}% -6% ${baixo}% -6%)">${texto}</span>`;
  });
  el.innerHTML = `<span class="quadro-sr">${texto}</span><span class="quadro-fatias quadro-fatias--inteira" aria-hidden="true">${fatias.join('')}</span>`;
  return $$('.quadro-fatias > span', el);
}

function deslizar(fatias, entra, atraso = 0) {
  const grupo = fatias[0].parentElement;
  grupo.classList.remove('quadro-fatias--inteira');
  return gsap.fromTo(fatias, { xPercent: entra ? fora : 0 }, {
    xPercent: entra ? 0 : (i) => -fora(i),
    duration: entra ? 1.1 : 0.45,
    ease: entra ? 'expo.out' : 'power3.in',
    stagger: { each: 0.05, from: entra ? 'start' : 'end' },
    delay: atraso,
    overwrite: true,
    onComplete: () => grupo.classList.toggle('quadro-fatias--inteira', entra),
  });
}

// Cópias de uma face cortadas em tiras horizontais, empilhadas por cima do cartão.
function cortar(pai, modelo) {
  const corte = document.createElement('span');
  corte.className = 'quadro-corte';
  corte.setAttribute('aria-hidden', 'true');
  const alt = 100 / TIRAS;
  const tiras = Array.from({ length: TIRAS }, (_, i) => {
    const tira = document.createElement('span');
    tira.className = 'quadro-tira';
    tira.style.clipPath = `inset(${i * alt}% -40px ${i < TIRAS - 1 ? 100 - (i + 1) * alt - 0.5 : 0}% -40px)`;
    tira.append(modelo.cloneNode(true));
    return tira;
  });
  corte.append(...tiras);
  pai.append(corte);
  return tiras;
}

export function criarQuadro(container, { reduzir = false, aoSoar = () => {} } = {}) {
  const raiz = montar(container, reduzir);
  const area = $('.quadro-colunas', raiz);
  const colunas = $$('.quadro-coluna', raiz);
  const nomes = $$('.quadro-nome', raiz);
  const listas = $$('.quadro-lista', raiz);
  const ajuda = $('.quadro-ajuda', raiz);
  const fim = $('.quadro-fim', raiz);
  const recado = $$('.quadro-recado > span', raiz);
  const botao = $('.quadro-botao', raiz);
  const voz = $('.quadro-voz', raiz);
  const hora = $('.quadro-hora', raiz);
  const regua = $('.quadro-regua', raiz);
  const digitado = $('.quadro-digitado', raiz);
  const desenhos = $$('.quadro-desenho', raiz);
  const cartoes = CARTOES.map((dados, i) => {
    const vaga = $(`[data-cartao="${i}"]`, raiz);
    return { ...dados, i, vaga, el: vaga.firstElementChild, face: $('.quadro-face', vaga), alto: 0, feito: false, corte: null, vivo: false, sob: false, foco: false };
  });

  const vida = new AbortController();
  const ouvir = (alvo, tipo, f, opcoes) => alvo.addEventListener(tipo, f, { ...opcoes, signal: vida.signal });
  const medidas = { largura: 0, lado: false, vao: 0, degrau: 0 };
  const relogio = { soma: 0, desde: 0, preso: false };
  const contas = {};
  const digitacao = reduzir ? null : criarDigitacao();
  let mao = null, gesto = null, acabou = false, entrou = reduzir, mexeu = false;
  let dormindo = true, movendo = false, sobre = false, modo = '', solto = -1e9, largado = null, apagar = null;

  const colunaDe = (c) => listas.indexOf(c.vaga.parentElement);
  const cartaoDe = (alvo) => {
    const el = alvo instanceof Element ? alvo.closest('.quadro-cartao') : null;
    return cartoes.find((c) => c.el === el);
  };
  const alturaDe = (c) => (medidas.lado && colunaDe(c) === FEITO ? medidas.degrau : c.alto);
  const anunciar = (texto) => { voz.textContent = texto; };

  // ---------- Medida ----------

  // A altura do quadro não muda durante o jogo: ele reserva o pior caso e a página nunca pula.
  function medir() {
    medidas.largura = raiz.clientWidth;
    medidas.lado = medidas.largura >= LADO_A_LADO;
    // Faixas de largura: abaixo de 1180 a faixa pronta perde o desenho, abaixo de 900 o radar desce para
    // baixo do texto, e abaixo de 340 o desenho do cartão empilhado encolhe.
    raiz.classList.toggle('quadro--lado', medidas.lado);
    raiz.classList.toggle('quadro--apertado', medidas.lado && medidas.largura < 1180);
    raiz.classList.toggle('quadro--estreito', medidas.lado && medidas.largura < 900);
    raiz.classList.toggle('quadro--miudo', medidas.largura < 340);
    raiz.style.setProperty('--q-recado', `${prende(Math.floor((medidas.largura * 0.064) / 8) * 8, 32, 80)}px`);
    raiz.classList.add('quadro--medindo');
    const alturas = (feita) => {
      cartoes.forEach((c) => c.face.classList.toggle('quadro-face--feita', feita));
      return cartoes.map((c) => c.face.offsetHeight);
    };
    const feitas = alturas(true), abertas = alturas(false);
    cartoes.forEach((c) => {
      c.face.classList.toggle('quadro-face--feita', c.feito);
      c.alto = medidas.lado ? abertas[c.i] : Math.max(abertas[c.i], feitas[c.i]);
      c.vaga.style.setProperty('--alto', `${c.alto}px`);
    });
    raiz.classList.remove('quadro--medindo');
    medidas.vao = parseFloat(getComputedStyle(listas[0]).rowGap) || 0;
    const vao = medidas.vao, soma = (v) => v.reduce((a, b) => a + b, 0);
    raiz.style.minHeight = '';
    if (medidas.lado) {
      const pilha = soma(cartoes.filter((c) => c.coluna === 0).map((c) => c.alto)) + 2 * vao;
      medidas.degrau = Math.ceil(Math.max(...feitas, (pilha - 4 * vao) / CARTOES.length));
      raiz.style.setProperty('--q-degrau', `${medidas.degrau}px`);
      raiz.style.setProperty('--q-lista', `${medidas.degrau * CARTOES.length + 4 * vao}px`);
    } else {
      const fixo = raiz.offsetHeight - soma(listas.map((l) => l.offsetHeight));
      const vazia = parseFloat(getComputedStyle(raiz).getPropertyValue('--q-vazia'));
      raiz.style.minHeight = `${Math.ceil(fixo + soma(cartoes.map((c) => c.alto)) + 4 * vao + 2 * vazia)}px`;
    }
    if (acabou) criarOndas();
  }

  // O quadro conta a si mesmo, e os desenhos leem a conta.
  function contar() {
    listas.forEach((l, n) => anotar(`--n${n}`, l.children.length));
    cartoes.forEach((c) => anotar(`--c${c.i}`, colunaDe(c)));
  }

  // A conta vai só para os cinco desenhos, e só quando muda: posta na raiz, cada troca de vaga
  // recalcularia o estilo do quadro inteiro no meio do arraste.
  function anotar(nome, valor) {
    if (contas[nome] === valor) return;
    contas[nome] = valor;
    desenhos.forEach((d) => d.style.setProperty(nome, valor));
  }

  // Onde o elemento repousa no quadro. offsetTop ignora o transform, então vale no meio de uma animação.
  function repouso(el) {
    let x = 0, y = 0;
    for (let e = el; e && e !== raiz; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return { x, y };
  }

  // ---------- FLIP ----------

  // Anota onde cada peça está, muda o DOM, e anima cada uma do lugar antigo para o novo.
  function reacomodar(mudar, voam = []) {
    const pecas = [...nomes.map((el) => ({ el, base: el })), ...cartoes.map((c) => ({ el: c.el, base: c.vaga, c }))];
    const antes = pecas.map(({ el, base }) => {
      const r = repouso(base);
      return { r, x: r.x + gsap.getProperty(el, 'x'), y: r.y + gsap.getProperty(el, 'y'), h: el.offsetHeight };
    });
    mudar();
    contar();
    pecas.forEach(({ el, base, c }, k) => {
      const naMao = !!c && mao?.c === c;
      if (naMao && !mao.teclado) return;
      const a = antes[k], r = repouso(base), de = { x: a.x - r.x, y: a.y - r.y };
      const h = c && !naMao ? alturaDe(c) : a.h;
      const voa = voam.indexOf(c);
      if (r.x === a.r.x && r.y === a.r.y && Math.abs(h - a.h) < 1 && voa < 0) return;
      if (reduzir) {
        gsap.set(el, { x: 0, y: 0 });
        if (c && !naMao) el.style.height = '';
        return;
      }
      if (voa >= 0) { voar(c, de, a.h, h, voa * 0.06); return; }
      gsap.fromTo(el, de, { x: 0, y: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
      if (c && Math.abs(h - a.h) >= 1) gsap.fromTo(el, { height: a.h }, { height: h, duration: 0.45, ease: 'power3.out', overwrite: 'auto', clearProps: 'height' });
    });
  }

  // Um cartão que muda de lugar sozinho voa por cima dos outros, com um giro leve na direção do voo.
  function voar(c, de, h0, h1, atraso = 0) {
    const giro = prende(-de.x / 50, -5, 5) || prende(-de.y / 70, -3, 3);
    gsap.killTweensOf(c.el);
    c.vaga.classList.add('quadro-vaga--voando');
    gsap.timeline({ delay: atraso, onComplete: () => c.vaga.classList.remove('quadro-vaga--voando') })
      .fromTo(c.el, de, { x: 0, y: 0, duration: 0.62, ease: 'power3.inOut' }, 0)
      .fromTo(c.el, { height: h0 }, { height: h1, duration: 0.62, ease: 'power3.inOut', clearProps: 'height' }, 0)
      .to(c.el, { keyframes: { rotation: [0, giro, 0], scale: [1, 1.035, 1], easeEach: 'sine.inOut' }, duration: 0.62 }, 0);
  }

  // moveBefore troca o cartão de lugar sem perder o foco nem reiniciar as animações dele.
  function encaixar(vaga, lista, antes) {
    if (lista.moveBefore) lista.moveBefore(vaga, antes);
    else lista.insertBefore(vaga, antes);
  }

  // ---------- Mão: ponteiro ----------

  function aoApertar(e) {
    mexeu = true;
    const c = cartaoDe(e.target);
    if (!c || mao || acabou || e.button !== 0 || !e.isPrimary) return;
    const toque = e.pointerType !== 'mouse', ponto = { x: e.clientX, y: e.clientY };
    ensinar(toque ? 'toque' : 'mouse');
    gesto?.abort();
    gesto = new AbortController();
    const { signal } = gesto;
    const deste = (f) => (ev) => { if (ev.pointerId === e.pointerId) f(ev); };
    const espera = toque ? setTimeout(() => pegar(c, e.pointerId, ponto, ponto, true), ESPERA) : 0;
    const encerrar = () => {
      clearTimeout(espera);
      gesto.abort();
    };
    addEventListener('pointermove', deste((m) => {
      const andou = Math.hypot(m.clientX - ponto.x, m.clientY - ponto.y);
      if (mao) {
        mao.px = m.clientX;
        mao.py = m.clientY;
        mao.andou = Math.max(mao.andou, andou);
      } else if (toque && andou > 8) encerrar();
      else if (!toque && andou > 4) pegar(c, e.pointerId, ponto, { x: m.clientX, y: m.clientY }, false);
    }), { signal });
    addEventListener('pointerup', deste(() => {
      encerrar();
      if (mao?.c === c && !mao.teclado) soltar();
    }), { signal });
    addEventListener('pointercancel', deste(() => {
      encerrar();
      if (mao?.c === c && !mao.teclado) cancelar();
    }), { signal });
    addEventListener('keydown', (k) => {
      if (k.key !== 'Escape' || mao?.c !== c) return;
      k.preventDefault();
      encerrar();
      cancelar();
    }, { signal });
  }

  function pegar(c, ponteiro, ponto, atual, toque) {
    if (mao || acabou) return;
    c.corte?.progress(1);
    gsap.killTweensOf(c.el);
    const caixa = raiz.getBoundingClientRect(), base = repouso(c.vaga);
    const x = base.x + gsap.getProperty(c.el, 'x'), y = base.y + gsap.getProperty(c.el, 'y');
    mao = {
      c, base, caixa, x, y, toque,
      giro: gsap.getProperty(c.el, 'rotation'),
      escala: gsap.getProperty(c.el, 'scale'),
      andou: 0,
      desde: performance.now(),
      w: c.el.offsetWidth,
      h: c.el.offsetHeight,
      limite: { w: raiz.clientWidth, h: raiz.clientHeight },
      pega: { x: ponto.x - caixa.left - x, y: ponto.y - caixa.top - y },
      px: atual.x,
      py: atual.y,
      de: { lista: c.vaga.parentElement, antes: c.vaga.nextElementSibling },
    };
    // Um setter só, reaproveitado a cada quadro: gsap.set criaria um tween novo por quadro.
    mao.poe = gsap.quickSetter(c.el, 'css');
    try { raiz.setPointerCapture(ponteiro); } catch { /* o dedo já saiu da tela */ }
    gsap.set(c.el, { height: mao.h, transformOrigin: `${mao.pega.x}px ${mao.pega.y}px` });
    c.vaga.classList.add('quadro-vaga--mao');
    c.el.classList.add('quadro-cartao--mao');
    raiz.classList.add('quadro--pegando');
    mao.mapa = mapear();
    reavaliar(c);
    gsap.ticker.add(seguir);
  }

  // Um quadro da mão: o cartão segue o ponteiro, inclina com a velocidade e procura vaga.
  function seguir(_, ms) {
    const lado = medidas.lado, folga = lado ? 28 : 14, k = 1 - Math.exp(-ms / 70);
    rolarNaBorda(ms);
    const x = elastico(mao.px - mao.caixa.left - mao.pega.x, lado ? 0 : mao.base.x, lado ? mao.limite.w - mao.w : mao.base.x, folga);
    const y = elastico(mao.py - mao.caixa.top - mao.pega.y, 0, mao.limite.h - mao.h, folga);
    const giro = reduzir ? 0 : prende(((x - mao.x) / Math.max(ms, 8)) * (lado ? 6 : 2.5), -8, 8);
    mao.giro += (giro - mao.giro) * k;
    mao.escala += ((reduzir ? 1 : 1.03) - mao.escala) * k;
    mao.x = x;
    mao.y = y;
    procurar();
    mao.poe({ x: x - mao.base.x, y: y - mao.base.y, rotation: mao.giro, scale: mao.escala });
  }

  // Perto da borda da janela a página rola sozinha, para o cartão alcançar a coluna que está fora da tela.
  function rolarNaBorda(ms) {
    const borda = 64, { py, caixa } = mao;
    const forca = py < borda ? (py - borda) / borda : py > innerHeight - borda ? (py - innerHeight + borda) / borda : 0;
    if (!forca || (forca < 0 && caixa.top >= 0) || (forca > 0 && caixa.bottom <= innerHeight)) return;
    scrollBy(0, forca * ms * 0.8);
  }

  // Fotografia das vagas, tirada só quando algo muda: entre uma mudança e outra o arraste só faz contas.
  function mapear() {
    return listas.map((lista, n) => {
      const vizinhos = [...lista.children]
        .filter((v) => v !== mao.c.vaga)
        .map((vaga) => ({ vaga, meio: repouso(vaga).y + vaga.offsetHeight / 2 }));
      const passo = !medidas.lado ? Infinity : n === FEITO ? medidas.degrau : lista.clientHeight / (vizinhos.length + 1);
      return { lista, vizinhos, passo, inicio: medidas.lado ? colunas[n].offsetLeft : colunas[n].offsetTop };
    });
  }

  // Ponteiro e centro do cartão votam juntos na coluna; a posição sai do centro contra o centro de cada
  // vizinho. Quando a vaga troca, o vizinho anda uma vaga inteira, então a escolha não fica indo e voltando.
  function acharVaga() {
    const { x, y, w, h, px, py, caixa, mapa } = mao;
    const eixo = medidas.lado ? (x + w / 2 + px - caixa.left) / 2 : (y + Math.min(h, 120) / 2 + py - caixa.top) / 2;
    const alvo = mapa.findLast((m) => m.inicio <= eixo) ?? mapa[0];
    const meio = y + Math.min(h, alvo.passo) / 2;
    return [alvo.lista, alvo.vizinhos.find((v) => v.meio > meio)?.vaga ?? null];
  }

  function procurar() {
    const { c } = mao, [lista, antes] = acharVaga();
    if (lista === c.vaga.parentElement && antes === c.vaga.nextElementSibling) return;
    reacomodar(() => encaixar(c.vaga, lista, antes));
    mao.base = repouso(c.vaga);
    mao.mapa = mapear();
    marcarAlvo(lista === mao.de.lista ? null : lista);
  }

  function marcarAlvo(lista) {
    apagar?.kill();
    colunas.forEach((col, n) => col.classList.toggle('quadro-coluna--alvo', listas[n] === lista));
  }

  // Na solta o chão da coluna espera o corte do cartão terminar: duas levas de faixas juntas embolam.
  function apagarAlvo() {
    if (reduzir) {
      marcarAlvo(null);
      return;
    }
    apagar?.kill();
    apagar = gsap.delayedCall(0.55, marcarAlvo, [null]);
  }

  function soltar() {
    const { c, de, andou, desde, toque } = mao;
    gsap.ticker.remove(seguir);
    mao = null;
    solto = performance.now();
    largado = c;
    raiz.classList.remove('quadro--pegando');
    apagarAlvo();
    reavaliar(c);
    assentar(c);
    // Segurou o dedo sem arrastar: ainda conta como toque, e o cartão anda uma coluna.
    if (toque && andou < 6 && solto - desde < 450) { avancar(c); return; }
    entregar(c, c.vaga.parentElement === de.lista ? 'solto em' : 'movido para');
  }

  function cancelar() {
    if (!mao) return;
    const { c, de, teclado } = mao;
    gsap.ticker.remove(seguir);
    mao = null;
    solto = performance.now();
    largado = c;
    raiz.classList.remove('quadro--pegando');
    marcarAlvo(null);
    movendo = true;
    reacomodar(() => encaixar(c.vaga, de.lista, de.antes));
    movendo = false;
    assentar(c);
    if (teclado) c.el.focus({ preventScroll: true });
    reavaliar(c);
    anunciar(`${c.titulo}, de volta em ${onde(c)}.`);
  }

  // A chegada: uma mola curta leva o cartão até a vaga e desfaz o giro.
  function assentar(c) {
    c.vaga.classList.remove('quadro-vaga--mao');
    c.el.classList.remove('quadro-cartao--mao');
    if (reduzir) {
      gsap.set(c.el, { x: 0, y: 0, rotation: 0, scale: 1 });
      c.el.style.height = '';
      return;
    }
    c.vaga.classList.add('quadro-vaga--voando');
    gsap.to(c.el, { x: 0, y: 0, duration: 0.55, ease: 'back.out(1.6)', overwrite: 'auto', onComplete: () => c.vaga.classList.remove('quadro-vaga--voando') });
    gsap.to(c.el, { rotation: 0, scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.55)', overwrite: 'auto' });
    gsap.to(c.el, { height: alturaDe(c), duration: 0.45, ease: 'power3.out', overwrite: 'auto', clearProps: 'height' });
  }

  // ---------- Mão: teclado ----------

  function aoTeclar(e) {
    const c = cartaoDe(e.target);
    if (!c || acabou || e.target !== c.el) return;
    mexeu = true;
    if (mao && !mao.teclado) return;
    if (!mao) {
      if (e.key === ' ' && !e.repeat) {
        e.preventDefault();
        ensinar('teclado');
        pegarNoTeclado(c);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        ensinar('teclado');
        avancar(c);
      }
      return;
    }
    if (SETAS[e.key]) {
      e.preventDefault();
      moverNoTeclado(...SETAS[e.key]);
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      largarNoTeclado();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelar();
    }
  }

  function pegarNoTeclado(c) {
    c.corte?.progress(1);
    gsap.killTweensOf(c.el);
    mao = { c, teclado: true, de: { lista: c.vaga.parentElement, antes: c.vaga.nextElementSibling } };
    gsap.set(c.el, { height: c.el.offsetHeight, transformOrigin: '50% 50%' });
    if (!reduzir) gsap.to(c.el, { scale: 1.03, rotation: -1.5, duration: 0.3, ease: 'power3.out' });
    c.vaga.classList.add('quadro-vaga--mao');
    c.el.classList.add('quadro-cartao--mao');
    reavaliar(c);
    anunciar(`${c.titulo}, na mão, em ${onde(c)}. Setas movem, espaço solta, Esc devolve.`);
  }

  // Setas para os lados trocam de coluna; para cima e para baixo trocam de posição. Empilhado, a ponta
  // de uma coluna leva à seguinte.
  function moverNoTeclado(dc, dp) {
    const { c } = mao, n = colunaDe(c), aqui = c.vaga.parentElement;
    let lista = aqui, antes;
    if (dc) {
      lista = listas[n + dc];
      if (!lista) return;
      antes = lista.children[[...aqui.children].indexOf(c.vaga)] ?? null;
    } else if (dp < 0) {
      antes = c.vaga.previousElementSibling;
      if (!antes) {
        if (medidas.lado || !n) return;
        lista = listas[n - 1];
      }
    } else {
      const proximo = c.vaga.nextElementSibling;
      if (proximo) antes = proximo.nextElementSibling;
      else {
        if (medidas.lado || n === FEITO) return;
        lista = listas[n + 1];
        antes = lista.firstElementChild;
      }
    }
    movendo = true;
    reacomodar(() => encaixar(c.vaga, lista, antes ?? null));
    movendo = false;
    c.el.focus({ preventScroll: true });
    c.vaga.scrollIntoView({ block: 'nearest', behavior: reduzir ? 'auto' : 'smooth' });
    marcarAlvo(lista === mao.de.lista ? null : lista);
    const fila = [...lista.children], posicao = `${fila.indexOf(c.vaga) + 1} de ${fila.length}`;
    anunciar(lista === aqui ? `${c.titulo}, posição ${posicao} em ${COLUNAS[colunaDe(c)]}.` : `${c.titulo}, movido para ${onde(c)}.`);
  }

  function largarNoTeclado() {
    const { c, de } = mao;
    mao = null;
    apagarAlvo();
    assentar(c);
    reavaliar(c);
    entregar(c, c.vaga.parentElement === de.lista ? 'solto em' : 'movido para');
  }

  // ---------- Chegadas ----------

  // Clique, toque curto ou Enter: o cartão anda uma coluna.
  function avancar(c) {
    if (acabou || mao) return;
    const n = colunaDe(c);
    if (n === FEITO) {
      anunciar(`${c.titulo} já está em Feito.`);
      if (!reduzir) gsap.to(c.el, { keyframes: { x: [0, 7, -4, 2, 0] }, duration: 0.45, ease: 'power1.out' });
      return;
    }
    const comFoco = document.activeElement === c.el;
    movendo = true;
    reacomodar(() => encaixar(c.vaga, listas[n + 1], null), [c]);
    movendo = false;
    if (comFoco) c.el.focus({ preventScroll: true });
    entregar(c, 'movido para');
  }

  // Toda chegada passa por aqui: som, acabamento, aviso e, quando é o caso, o fim.
  function entregar(c, como) {
    aoSoar('cartao');
    const feito = colunaDe(c) === FEITO;
    if (feito !== c.feito) trocarFace(c, feito);
    const todos = listas[FEITO].children.length === cartoes.length;
    anunciar(`${c.titulo}, ${como} ${onde(c)}.${todos ? ' Tudo entregue. Agora vai dormir.' : ''}`);
    if (todos) terminar();
  }

  // Em Feito conta a entrega (2 de 5); nas outras colunas, a posição na fila.
  function onde(c) {
    const n = colunaDe(c), fila = [...listas[n].children];
    const conta = n === FEITO ? `${fila.length} de ${cartoes.length}` : `${fila.indexOf(c.vaga) + 1} de ${fila.length}`;
    return `${COLUNAS[n]}, ${conta}`;
  }

  // O acabamento da casa: a versão azul entra em tiras por cima da aberta, ou sai em tiras e a devolve.
  function trocarFace(c, feito) {
    c.corte?.progress(1);
    c.feito = feito;
    if (reduzir) {
      c.face.classList.toggle('quadro-face--feita', feito);
      return;
    }
    const azul = c.face.cloneNode(true);
    azul.classList.add('quadro-face--feita');
    azul.style.visibility = '';
    c.face.classList.remove('quadro-face--feita');
    const tiras = cortar(c.el, azul);
    c.corte = gsap.fromTo(tiras, { xPercent: feito ? fora : 0 }, {
      xPercent: feito ? 0 : (i) => -fora(i),
      duration: feito ? 0.85 : 0.5,
      ease: feito ? 'expo.out' : 'power3.in',
      stagger: { each: 0.05, from: feito ? 'start' : 'end' },
      delay: feito ? 0.06 : 0,
      onComplete: () => {
        c.face.classList.toggle('quadro-face--feita', feito);
        tiras[0].parentElement.remove();
        c.corte = null;
      },
    });
  }

  // ---------- Fim ----------

  function terminar() {
    acabou = true;
    acertarRelogio();
    const comFoco = raiz.contains(document.activeElement);
    gsap.delayedCall(reduzir ? 0 : 0.8, () => {
      if (vida.signal.aborted) return;
      aoSoar('acerto');
      mostrarFim(comFoco);
    });
  }

  // Lado a lado, cada faixa começa na altura de um cartão pronto: são eles que se esticam pelo quadro.
  function bordas() {
    const h = raiz.clientHeight;
    if (!medidas.lado) {
      const n = Math.max(5, Math.round(h / 96));
      return Array.from({ length: n + 1 }, (_, i) => (h * i) / n);
    }
    const topo = repouso(listas[FEITO]).y - medidas.vao / 2, passo = medidas.degrau + medidas.vao;
    return [0, ...cartoes.map((_, i) => topo + i * passo), h];
  }

  function criarOndas() {
    $$('.quadro-onda', fim).forEach((o) => o.remove());
    const b = bordas();
    const ondas = b.slice(1).map((fundo, i) => {
      const onda = document.createElement('span');
      onda.className = 'quadro-onda';
      onda.style.top = `${b[i]}px`;
      onda.style.height = `${fundo - b[i] + 1}px`;
      return onda;
    });
    fim.prepend(...ondas);
    return ondas;
  }

  function mostrarFim(comFoco) {
    const ondas = criarOndas();
    raiz.classList.add('quadro--fim');
    fim.inert = false;
    area.inert = true;
    if (comFoco) botao.focus({ preventScroll: true });
    if (reduzir) return;
    gsap.timeline()
      .fromTo(ondas, { xPercent: (i) => (i % 2 ? 101 : -101) }, { xPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.06 }, 0)
      .add(deslizar($$('.quadro-fatias > span', recado[0]), true), 0.35)
      .add(deslizar($$('.quadro-fatias > span', recado[1]), true), 0.5)
      .fromTo(botao, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.7, ease: 'expo.out', clearProps: 'clipPath' }, 0.9);
  }

  // As faixas terminam de atravessar e os cartões voltam voando para as colunas do começo.
  function baguncar() {
    if (!acabou) return;
    const comFoco = document.activeElement === botao;
    const voltar = () => {
      area.inert = false;
      fim.inert = true;
      acabou = false;
      reacomodar(() => cartoes.forEach((c) => listas[c.coluna].append(c.vaga)), cartoes);
      cartoes.forEach((c) => trocarFace(c, false));
      if (comFoco) cartoes[1].el.focus({ preventScroll: true });
      anunciar('Quadro bagunçado. Os cinco cartões voltaram ao começo.');
      acertarRelogio();
    };
    const limpar = () => {
      raiz.classList.remove('quadro--fim');
      $$('.quadro-onda', fim).forEach((o) => o.remove());
    };
    if (reduzir) {
      limpar();
      voltar();
      return;
    }
    gsap.timeline({ onComplete: limpar })
      .add(deslizar(recado.flatMap((el) => $$('.quadro-fatias > span', el)), false), 0)
      .fromTo(botao, { clipPath: 'inset(0 0% 0 0%)' }, { clipPath: 'inset(0 0% 0 100%)', duration: 0.35, ease: 'power3.in' }, 0)
      .to($$('.quadro-onda', fim), { xPercent: (i) => (i % 2 ? -101 : 101), duration: 0.6, ease: 'power3.in', stagger: { each: 0.05, from: 'end' } }, 0.2)
      .call(voltar, null, 0.95);
  }

  // ---------- Vida ----------

  // A primeira vez que o quadro aparece, nomes e cartões chegam em tiras, um depois do outro.
  function entrar() {
    entrou = true;
    raiz.classList.remove('quadro--antes');
    deslizar($$('.quadro-fatias > span', ajuda), true, 0.05);
    nomes.forEach((el, n) => deslizar($$('.quadro-fatias > span', el), true, 0.15 + n * 0.08));
    const ordem = listas.flatMap((l) => [...l.children]);
    cartoes.forEach((c) => {
      const tiras = cortar(c.el, c.face.cloneNode(true));
      c.face.style.visibility = 'hidden';
      c.corte = gsap.fromTo(tiras, { xPercent: fora }, {
        xPercent: 0,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.05,
        delay: 0.3 + ordem.indexOf(c.vaga) * 0.08,
        onComplete: () => {
          c.face.style.visibility = '';
          tiras[0].parentElement.remove();
          c.corte = null;
        },
      });
    });
    gsap.delayedCall(2.2, cutucar);
  }

  // Uma vez só, se ninguém mexeu: o primeiro cartão de Fazendo dá um passo para o lado e volta.
  function cutucar() {
    const c = cartoes.find((k) => k.vaga === listas[1].firstElementChild);
    if (!c || mexeu || mao || acabou || dormindo || vida.signal.aborted) return;
    gsap.timeline()
      .to(c.el, { x: 18, rotation: 2.5, duration: 0.4, ease: 'power3.out' })
      .to(c.el, { x: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
  }

  // A instrução muda com o jeito de mexer: mouse, dedo ou teclado.
  function ensinar(qual) {
    if (qual === modo) return;
    modo = qual;
    const antigas = $$('.quadro-fatias > span', ajuda);
    if (reduzir || !entrou || !antigas.length) {
      fatiar(ajuda, AJUDA[qual]);
      return;
    }
    deslizar(antigas, false).then(() => {
      if (!vida.signal.aborted) deslizar(fatiar(ajuda, AJUDA[modo]), true);
    });
  }

  // O desenho só se mexe com o cartão na mão, sob o ponteiro ou em foco.
  function reavaliar(c) {
    const vivo = !reduzir && (c.sob || c.foco || mao?.c === c);
    if (vivo !== c.vivo) {
      c.vivo = vivo;
      c.el.classList.toggle('quadro-cartao--vivo', vivo);
      if (c.i === BUSCA && vivo && !dormindo) digitacao.play();
      else if (c.i === BUSCA) pausarBusca();
    }
    acertarRelogio();
  }

  // O timer corre com qualquer cartão na mão, com o cartão dele vivo ou depois do atalho T.
  function acertarRelogio() {
    const correr = !acabou && (relogio.preso || !!mao || cartoes[RELOGIO].vivo);
    cartoes[RELOGIO].el.classList.toggle('quadro-cartao--correndo', correr);
    if (correr === !!relogio.desde) return;
    if (correr) {
      relogio.desde = performance.now();
      if (!reduzir) gsap.ticker.add(mostrarHora);
      return;
    }
    relogio.soma += performance.now() - relogio.desde;
    relogio.desde = 0;
    gsap.ticker.remove(mostrarHora);
    mostrarHora();
  }

  function mostrarHora() {
    if (dormindo && relogio.desde) return;
    const t = relogio.soma + (relogio.desde ? performance.now() - relogio.desde : 0);
    const texto = `${dois((t / 6e4) % 100)}:${dois((t / 1000) % 60)},${Math.floor(t / 100) % 10}`;
    if (texto === hora.textContent) return;
    hora.textContent = texto;
    regua.style.setProperty('--s', ((t / 1000) % 60) / 60);
    anotar('--h0', Math.floor(t / 36e5) % 10);
    anotar('--h1', Math.floor(t / 36e4) % 10);
  }

  function atalho(e) {
    if (String(e.key).toLowerCase() !== 't' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || acabou) return;
    if (!sobre && !raiz.contains(document.activeElement)) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
    relogio.preso = !relogio.preso;
    acertarRelogio();
    anunciar(relogio.preso ? 'Timer ligado.' : 'Timer parado.');
  }

  function criarDigitacao() {
    const tl = gsap.timeline({ repeat: -1, paused: true });
    const escrever = (texto) => () => { digitado.textContent = texto; };
    let atual = BUSCAS[0][0];
    [...BUSCAS.slice(1), BUSCAS[0]].forEach(([palavra, alvo]) => {
      for (let n = atual.length - 1; n >= 0; n--) tl.call(escrever(atual.slice(0, n)), null, '+=0.045');
      for (let n = 1; n <= palavra.length; n++) tl.call(escrever(palavra.slice(0, n)), null, n === 1 ? '+=0.3' : '+=0.09');
      tl.call(() => achar(alvo), null, '+=0.15').call(() => achar(null), null, '+=1');
      atual = palavra;
    });
    return tl;
  }

  function achar(i) {
    cartoes.forEach((c) => c.el.classList.toggle('quadro-cartao--achado', c.i === i));
  }

  function pausarBusca() {
    digitacao?.pause();
    achar(null);
  }

  // ---------- Montagem ----------

  nomes.forEach((el, n) => fatiar(el, COLUNAS[n]));
  recado.forEach((el, n) => fatiar(el, n ? 'Agora vai dormir.' : 'Tudo entregue.'));
  ensinar(matchMedia('(hover: none)').matches ? 'toque' : 'mouse');
  medir();
  contar();
  mostrarHora();

  ouvir(raiz, 'pointerdown', aoApertar);
  // O toque que acabou de soltar um cartão ainda pode gerar um clique nele: esse não conta.
  ouvir(raiz, 'click', (e) => {
    const c = cartaoDe(e.target);
    if (c && !(c === largado && performance.now() - solto < 400)) avancar(c);
  });
  ouvir(raiz, 'keydown', aoTeclar);
  ouvir(raiz, 'touchmove', (e) => { if (mao && !mao.teclado && e.cancelable) e.preventDefault(); }, { passive: false });
  ouvir(raiz, 'contextmenu', (e) => { if (mao) e.preventDefault(); });
  ouvir(raiz, 'pointerenter', (e) => { sobre = e.pointerType === 'mouse'; });
  ouvir(raiz, 'pointerleave', () => { sobre = false; });
  ouvir(window, 'scroll', () => { if (mao && !mao.teclado) mao.caixa = raiz.getBoundingClientRect(); }, { passive: true });
  ouvir(document, 'keydown', atalho);
  ouvir(document.fonts, 'loadingdone', () => { if (!mao) medir(); });
  ouvir(botao, 'click', baguncar);
  cartoes.forEach((c) => {
    ouvir(c.el, 'pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      c.sob = true;
      reavaliar(c);
    });
    ouvir(c.el, 'pointerleave', () => {
      c.sob = false;
      reavaliar(c);
    });
    ouvir(c.el, 'focus', () => {
      c.foco = c.el.matches(':focus-visible');
      if (c.foco) ensinar('teclado');
      reavaliar(c);
    });
    ouvir(c.el, 'blur', () => {
      c.foco = false;
      reavaliar(c);
      if (mao?.teclado && mao.c === c && !movendo) largarNoTeclado();
    });
  });

  const olho = new IntersectionObserver(([e]) => {
    dormindo = !e.isIntersecting;
    raiz.classList.toggle('quadro--dorme', dormindo);
    if (dormindo) pausarBusca();
    else if (cartoes[BUSCA].vivo) digitacao.play();
    if (!entrou && e.intersectionRatio >= 0.2) entrar();
  }, { threshold: [0, 0.2] });
  olho.observe(raiz);
  ouvir(raiz, 'focusin', () => { if (!entrou) entrar(); });

  const vigia = new ResizeObserver(() => {
    if (raiz.clientWidth === medidas.largura) return;
    cancelar();
    cartoes.forEach((c) => {
      gsap.killTweensOf(c.el);
      gsap.set(c.el, { x: 0, y: 0, rotation: 0, scale: 1 });
      c.el.style.height = '';
      c.vaga.classList.remove('quadro-vaga--voando');
    });
    medir();
  });
  vigia.observe(raiz);

  function destruir() {
    vida.abort();
    gesto?.abort();
    olho.disconnect();
    vigia.disconnect();
    gsap.ticker.remove(seguir);
    gsap.ticker.remove(mostrarHora);
    digitacao?.kill();
    apagar?.kill();
    gsap.killTweensOf([raiz, ...$$('*', raiz)]);
    raiz.remove();
    mao = null;
  }

  return { destruir };
}

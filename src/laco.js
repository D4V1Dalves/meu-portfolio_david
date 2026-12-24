// O ponteiro segura um laço de peão. A corda inteira é uma cadeia de Verlet em 3D; a argola
// persegue uma forma guiada, para girar, voar e apertar com intenção sem perder o peso.
import { mistura, prende, sorte, suave } from './base.js';

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, round, sin, sqrt } = Math;
const TAU = PI * 2;

const PASSO = 1 / 120;
const ITERACOES = 14;
const GRAVIDADE = 1900;
const MAX_GOMOS = 2000;

// Uma cadeia só: ponta fora da tela, mão, honda (o nó corrediço) e a argola, que fecha na honda.
const MAO = 26;
const HONDA = MAO + 18;
const NOS = HONDA + 40;
const N_ARO = NOS - HONDA;

// Tombo do plano da argola: 0 é de perfil vista de baixo, PI / 2 é de frente, PI é de perfil vista de cima.
const DE_BAIXO = 0.38;
const DE_CIMA = 2.74;
const GIRO_CALMO = 4.8;

// No som "laco" o estalo cai 1,1 s depois do começo; armar, voar e apertar somam isso.
const TEMPO = { armar: 0.34, voar: 0.56, apertar: 0.2, segurar: 0.7, voltar: 0.68 };
const ESTALO_NO_SOM = 1.1;
const ARRANQUE = 1.6;
const ESTICADA = 1.006;

const CLICAVEL = 'a, button, input, select, textarea, label, summary, [role=button], [contenteditable]';

const chega = (taxa) => 1 - exp(-taxa * PASSO);
// Cada fase dura um número inteiro de passos: termina exatamente em p = 1, sem passo pela metade.
const emPassos = (s) => max(1, round(s / PASSO)) * PASSO;
const giroAte = (v) => ((v % TAU) + TAU) % TAU;
const hermite = (a, va, b, vb, t) => {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * va + (3 * t2 - 2 * t3) * b + (t3 - t2) * vb;
};

/* ---------- a corda desenhada ---------- */

const SISAL = [[0, 30, 14, 6], [0.3, 122, 75, 32], [0.68, 217, 178, 124], [1, 255, 227, 184]];
const LUZ = [-0.46, -0.74, 0.5];
const BRASA = [0.62, 0.66, 0.18];
const LUZES = 24;
const FIOS = 5;

function tomDoSisal(v) {
  let i = 0;
  while (i < SISAL.length - 2 && v > SISAL[i + 1][0]) i++;
  const [a, ...ca] = SISAL[i], [b, ...cb] = SISAL[i + 1], q = prende((v - a) / (b - a));
  return ca.map((c, k) => mistura(c, cb[k], q));
}

// Cada gomo é o pedaço visível de uma das três pernas da corda. A luz vem sempre do mesmo canto
// da tela, então há um desenho para cada direção que a corda pode tomar.
function criarGomos(fio, grossura, escala) {
  const meia = grossura / 2, larg = Math.ceil(fio * 2.7 * escala), alt = Math.ceil((grossura + 7) * escala), area = larg * alt;
  const tela = Object.assign(document.createElement('canvas'), { width: larg * FIOS, height: alt * LUZES });
  const c = tela.getContext('2d'), img = c.createImageData(tela.width, tela.height), cor = img.data, r = sorte(77);
  const tons = new Float32Array(65 * 3);
  for (let i = 0; i <= 64; i++) tons.set(tomDoSisal(i / 64), i * 3);

  // A forma do gomo não depende da luz: é calculada uma vez, e cada direção só a ilumina.
  const forma = new Float32Array(FIOS * area * 5);
  for (let f = 0; f < FIOS; f++) {
    const fibras = Array.from({ length: 9 }, () => r() - 0.5), tinta = 0.9 + r() * 0.2;
    for (let j = 0; j < alt; j++) for (let i = 0; i < larg; i++) {
      const u = (i + 0.5 - larg / 2) / escala, v = (j + 0.5 - alt / 2) / escala, t = prende(v / meia, -1, 1);
      const helice = u / fio + (Math.asin(t) / PI) * 1.5, s = prende(helice * 2, -1, 1);
      const borda = (meia - abs(v)) * escala + 0.5, canal = (0.5 - abs(helice)) * fio * escala * 0.75 + 0.5;
      const alfa = prende(min(borda, canal));
      if (!alfa) continue;
      const frente = sqrt(1 - t * t), gu = 1 / fio, gv = 1.5 / (PI * meia * max(frente, 0.25)), gn = hypot(gu, gv);
      const nu = (s * 0.85 * gu) / gn, nv = t + (s * 0.85 * gv) / gn, nz = frente + 0.12, n = hypot(nu, nv, nz);
      const k = (f * area + j * larg + i) * 5;
      forma[k] = alfa;
      forma[k + 1] = nu / n;
      forma[k + 2] = nv / n;
      forma[k + 3] = nz / n;
      forma[k + 4] = (1 - 0.5 * s ** 4) * (1 + 0.34 * fibras[floor((s + 1) * 4.49)]) * tinta;
    }
  }

  function iluminar(l) {
    const cl = cos((l / LUZES) * TAU), sl = sin((l / LUZES) * TAU);
    const lu = LUZ[0] * cl + LUZ[1] * sl, lv = LUZ[1] * cl - LUZ[0] * sl;
    const bu = BRASA[0] * cl + BRASA[1] * sl, bv = BRASA[1] * cl - BRASA[0] * sl;
    for (let f = 0; f < FIOS; f++) for (let j = 0; j < alt; j++) for (let i = 0; i < larg; i++) {
      const k = (f * area + j * larg + i) * 5;
      if (!forma[k]) continue;
      const nu = forma[k + 1], nv = forma[k + 2], nz = forma[k + 3];
      const luz = max(0, nu * lu + nv * lv + nz * LUZ[2]), brasa = max(0, nu * bu + nv * bv + nz * BRASA[2]) ** 2;
      const tom = round(prende((0.17 + luz * 0.92) * forma[k + 4]) * 64) * 3, p = ((l * alt + j) * tela.width + f * larg + i) * 4;
      cor[p] = tons[tom] + brasa * 70;
      cor[p + 1] = tons[tom + 1] + brasa * 22;
      cor[p + 2] = tons[tom + 2];
      cor[p + 3] = forma[k] * 255;
    }
  }

  // São 24 direções de luz: dá para pintar algumas por vez, nas folgas do navegador.
  let feitas = 0;
  const gomos = { tela, larg, alt, w: larg / escala, h: alt / escala, pronto: false };
  gomos.pintarAte = (prazo) => {
    while (feitas < LUZES && performance.now() < prazo) iluminar(feitas++);
    if (feitas < LUZES || gomos.pronto) return gomos.pronto;
    c.putImageData(img, 0, 0);
    desfiar(c, larg, alt, meia, escala);
    gomos.pronto = true;
    return true;
  };
  return gomos;
}

// Fiapos soltos: sem eles a corda parece de náilon.
function desfiar(c, larg, alt, meia, escala) {
  c.lineWidth = 0.45 * escala;
  for (let l = 0; l < LUZES; l++) for (const [f, lado, x0, dx, dy] of [[1, -1, -1, 3.4, 1.7], [3, 1, 0, 3, 2.1], [4, -1, 1, -2.6, 1.4]]) {
    const a = (l / LUZES) * TAU, x = (f + 0.5) * larg + x0 * escala, y = (l + 0.5) * alt + lado * meia * 0.8 * escala;
    c.strokeStyle = lado * (cos(a) * LUZ[1] - sin(a) * LUZ[0]) > 0 ? 'rgba(232,200,150,.65)' : 'rgba(122,75,32,.7)';
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.6 * escala, y + lado * dy * 0.3 * escala, x + dx * escala, y + lado * dy * escala);
    c.stroke();
  }
}

const ocioso = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(() => f({ timeRemaining: () => 6 }), 16));

// Recebe um ponto por gomo, já na tela, e pinta de trás para a frente.
function criarPincel(ctx) {
  const lista = () => new Float32Array(MAX_GOMOS);
  const px = lista(), py = lista(), fundo = lista(), tx = lista(), ty = lista(), vao = lista(), fio = new Uint8Array(MAX_GOMOS);
  const caixa = [0, 0, 0, 0];
  let n = 0, dpr = 1, grossura = 6, passo = 7, gomos = null, honda = null;

  function afinar(novoDpr, novaGrossura) {
    if (gomos && novoDpr === dpr && novaGrossura === grossura) return;
    dpr = novoDpr;
    grossura = novaGrossura;
    passo = grossura * 1.16;
    const novos = criarGomos(passo, grossura, max(2, dpr * 1.25));
    gomos = novos;
    const vez = (folga) => { if (gomos === novos && !novos.pintarAte(performance.now() + min(8, max(2, folga.timeRemaining())))) ocioso(vez); };
    ocioso(vez);
  }

  function comecar() {
    n = 0;
    honda = null;
  }

  // prof vai de -1, o fundo da argola, a 1, a frente.
  function ponto(x, y, prof, semente) {
    if (n >= MAX_GOMOS) return;
    px[n] = x;
    py[n] = y;
    fundo[n] = prof;
    fio[n] = (semente * 7919) % 97 % FIOS;
    n++;
  }

  function tangentes() {
    for (let i = 0; i < n; i++) {
      const a = max(0, i - 1), b = min(n - 1, i + 1), dx = px[b] - px[a], dy = py[b] - py[a], d = hypot(dx, dy) || 1;
      tx[i] = dx / d;
      ty[i] = dy / d;
      vao[i] = prende(d / ((b - a) * passo), 0.12, 1.3);
    }
  }

  const espessura = (i) => 1 + fundo[i] * 0.2;
  const brilho = (prof) => (prof >= 0 ? 0.88 + prof * 0.12 : prende(0.88 + prof * 0.46, 0.42, 1));

  function fita(de, ate, folga) {
    ctx.beginPath();
    for (let i = de; i <= ate; i++) {
      const m = (grossura / 2) * espessura(i) + folga;
      ctx.lineTo(px[i] - ty[i] * m, py[i] + tx[i] * m);
    }
    for (let i = ate; i >= de; i--) {
      const m = (grossura / 2) * espessura(i) + folga;
      ctx.lineTo(px[i] + ty[i] * m, py[i] - tx[i] * m);
    }
    ctx.closePath();
    ctx.fill();
  }

  function trecho([de, ate, frente]) {
    const { tela, larg, alt, w, h } = gomos;
    // A sombra só aparece sobre o que é claro, como as letras do título.
    if (frente) {
      ctx.setTransform(dpr, 0, 0, dpr, 2.5 * dpr, 5 * dpr);
      ctx.fillStyle = 'rgba(12,5,0,.36)';
      fita(de, ate, 1);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1e0e06';
    fita(de, ate, 0.6);
    for (let i = de; i <= ate; i++) {
      const c = vao[i] * dpr, e = espessura(i) * dpr, luz = round((atan2(ty[i], tx[i]) / TAU + 1) * LUZES) % LUZES;
      ctx.setTransform(tx[i] * c, ty[i] * c, -ty[i] * e, tx[i] * e, px[i] * dpr, py[i] * dpr);
      ctx.globalAlpha = brilho(fundo[i]);
      ctx.drawImage(tela, fio[i] * larg, luz * alt, larg, alt, -w / 2, -h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  function camada(frente) {
    const partes = [];
    for (let i = 0; i < n; i++) {
      if (fundo[i] >= 0 !== frente) continue;
      const de = i;
      while (i + 1 < n && fundo[i + 1] >= 0 === frente) i++;
      partes.push([max(0, de - 1), i, frente]);
    }
    return partes;
  }

  // O nó corrediço: a ponta amarrada em volta de um olho de couro, por onde a corda corre.
  function pintarHonda({ x, y, ang, prof }) {
    const k = dpr * (grossura / 6) * (1 + prof * 0.2), c = cos(ang) * k, s = sin(ang) * k, claro = brilho(prof);
    ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
    ctx.lineCap = 'round';
    const olho = (largura, cor) => {
      ctx.lineWidth = largura;
      ctx.strokeStyle = cor;
      ctx.beginPath();
      ctx.ellipse(2, 0, 8.6, 5.4, 0, 0, TAU);
      ctx.stroke();
    };
    olho(5.6, '#1e0e06');
    ctx.globalAlpha = claro;
    olho(3.9, '#8a4a1c');
    olho(1.3, '#c98a4c');
    ctx.globalAlpha = 1;
    for (const [i, cor] of [[0, '#d9b27c'], [1, '#e9c896'], [2, '#c79a63']]) {
      const vx = -8 - i * 3.6;
      ctx.lineWidth = 4.4;
      ctx.strokeStyle = '#1e0e06';
      ctx.beginPath();
      ctx.moveTo(vx - 0.8, -4.6);
      ctx.lineTo(vx + 0.8, 4.6);
      ctx.stroke();
      ctx.globalAlpha = claro;
      ctx.lineWidth = 2.9;
      ctx.strokeStyle = cor;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function cercar() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      x0 = min(x0, px[i]);
      x1 = max(x1, px[i]);
      y0 = min(y0, py[i]);
      y1 = max(y1, py[i]);
    }
    const folga = 34;
    caixa[0] = floor((x0 - folga) * dpr);
    caixa[1] = floor((y0 - folga) * dpr);
    caixa[2] = Math.ceil((x1 - x0 + folga * 2) * dpr);
    caixa[3] = Math.ceil((y1 - y0 + folga * 2) * dpr);
  }

  // letras: o recorte do título, que apaga a parte da corda que passa por trás dele.
  function pintar(letras, empilhar = false) {
    if (n < 2) return;
    gomos.pintarAte(Infinity);
    tangentes();
    const fundos = camada(false);
    (empilhar ? fundos : fundos.reverse()).forEach(trecho);
    if (honda && honda.prof < 0) pintarHonda(honda);
    if (letras) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(letras.tela, round(letras.x * dpr), round(letras.y * dpr));
      ctx.globalCompositeOperation = 'source-over';
    }
    camada(true).forEach(trecho);
    if (honda && honda.prof >= 0) pintarHonda(honda);
    cercar();
  }

  function limpar(tudo) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (tudo) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    else if (caixa[2]) ctx.clearRect(caixa[0], caixa[1], caixa[2], caixa[3]);
    caixa[2] = 0;
  }

  return {
    afinar,
    comecar,
    ponto,
    pintar,
    limpar,
    marcarHonda: (h) => { honda = h; },
    get passo() { return passo; },
  };
}

/* ---------- o título ---------- */

const medidor = document.createElement('canvas').getContext('2d');

function vestir(c, estilo) {
  c.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
  if ('letterSpacing' in c) c.letterSpacing = estilo.letterSpacing === 'normal' ? '0px' : estilo.letterSpacing;
}

function textoGerado(conteudo) {
  if (!conteudo.startsWith('"')) return '';
  try { return JSON.parse(conteudo).trim(); } catch { return conteudo.slice(1, -1).trim(); }
}

// Onde está cada linha do título, escrita no elemento ou gerada pelo CSS (as tiras das faixas usam
// content: attr(data-t)). As tiras são cópias do mesmo texto: desencontradas, o título está
// entrando ou saindo e ainda não dá para laçar.
function lerTitulo(alvo, base) {
  const linhas = new Map(), tiras = new Map(), trecho = document.createRange();
  let inteiro = true, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;

  function anotar(el, estilo, texto, r, naLinha) {
    vestir(medidor, estilo);
    const m = medidor.measureText(texto), sobe = m.fontBoundingBoxAscent, desce = m.fontBoundingBoxDescent;
    const alinha = estilo.textAlign, folga = r.width - m.width;
    const x = r.left - base.left + (alinha === 'center' ? folga / 2 : alinha === 'right' || alinha === 'end' ? folga : 0);
    const entrelinha = naLinha && estilo.lineHeight !== 'normal' ? parseFloat(estilo.lineHeight) : sobe + desce;
    const linhaDeBase = r.top - base.top + (entrelinha - sobe - desce) / 2 + sobe;
    if (estilo.clipPath !== 'none') {
      const tira = `${texto} ${round(linhaDeBase)}`;
      if (abs((tiras.get(tira) ?? x) - x) > 1) inteiro = false;
      tiras.set(tira, x);
    }
    linhas.set(`${texto} ${round(x)} ${round(linhaDeBase)}`, { texto, x, y: linhaDeBase, estilo });
    x0 = min(x0, x);
    x1 = max(x1, x + m.width);
    y0 = min(y0, linhaDeBase - sobe);
    y1 = max(y1, linhaDeBase + desce);
  }

  for (const el of [alvo, ...alvo.querySelectorAll('*')]) {
    if (el.offsetWidth !== undefined && el.offsetWidth < 2) continue;
    const estilo = getComputedStyle(el);
    if (estilo.visibility !== 'visible' || estilo.opacity === '0') continue;
    for (const no of el.childNodes) {
      if (no.nodeType !== 3 || !no.data.trim()) continue;
      trecho.selectNodeContents(no);
      anotar(el, estilo, no.data.trim(), trecho.getBoundingClientRect(), false);
    }
    const gerado = textoGerado(getComputedStyle(el, '::before').content);
    if (gerado) anotar(el, estilo, gerado, el.getBoundingClientRect(), true);
  }
  if (!linhas.size) return null;
  return { inteiro, linhas, chave: [...linhas.keys()].join('|'), x: x0, y: y0, l: x1 - x0, a: y1 - y0 };
}

// Uma cópia das letras para apagar a corda onde ela passa por trás delas.
function recortarLetras({ linhas, x, y, l, a }, dpr) {
  const folga = a * 0.15, tela = document.createElement('canvas');
  tela.width = Math.ceil((l + folga * 2) * dpr);
  tela.height = Math.ceil((a + folga * 2) * dpr);
  const c = tela.getContext('2d');
  c.scale(dpr, dpr);
  linhas.forEach((k) => {
    vestir(c, k.estilo);
    c.fillText(k.texto, k.x - x + folga, k.y - y + folga);
  });
  return { tela, x: x - folga, y: y - folga };
}

/* ---------- o laço ---------- */

export function criarLaco(canvas, { reduzir = false, alvo = null, aoSoar = () => {} } = {}) {
  const pai = canvas.parentElement, ctx = canvas.getContext('2d');
  if (!pai || !ctx) return { destruir() {} };
  const pincel = criarPincel(ctx), fim = new AbortController();
  const novos = () => new Float64Array(NOS + 1);
  const x = novos(), y = novos(), z = novos();       // onde cada nó está
  const ax = novos(), ay = novos(), az = novos();    // onde estava no passo anterior
  const gx = novos(), gy = novos(), gz = novos();    // para onde a argola quer ir
  const hx = novos(), hy = novos(), hz = novos();    // esse guia, no passo anterior
  const comp = novos(), dx = novos(), dy = novos(), dz = novos(), qx = novos(), qy = novos(), qz = novos();

  let larg = 1, alt = 1, dpr = 1, R = 100, foco = 1800, estreita = false;
  let titulo = null, visto = null, letras = null, chave = '', deslocado = '';
  let relogio = 0, fase = 'girar', t = 0, passos = 0, de = {}, estalo = -9, espera = 0, folgaCorda = 0;
  let pedido = 0, antes = 0, sobra = 0, olhar = 0, visivel = false, presente = false, deNovo = false;

  const origem = { x: 0, y: 0, velha: true };
  const ponteiro = { dentro: false, visto: false, cx: 0, cy: 0, longe: 9, toque: null };
  const mao = { x: 0, y: 0, vx: 0, vy: 0, pega: 0, livre: false };
  const raiz = { x: 0, y: 0, lado: -1 };
  const aro = {
    x: 0, y: 0, vx: 0, vy: 0, a: 1, b: 1, giro: 0, omega: 0, tombo: DE_BAIXO, inclina: 0,
    onda: 0, bico: 0, firme: 1, folga: 1.06, tesa: 0, subida: 1,
  };
  const tiro = { x: 0, y: 0, lado: 1, ritmo: 1, soou: true, desde: 0, som: 0, armar: TEMPO.armar, preso: false, calmo: false };
  const puxao = { t: 9, ux: 0, uy: 0, x: 0, y: 0 };

  const seguir = (campo, valor, taxa) => { aro[campo] += (valor - aro[campo]) * chega(taxa); };
  const ladoLivre = () => (visto && visto.x + visto.l / 2 < larg / 2 ? 1 : -1);
  const sentido = () => -ladoLivre();
  const elevacao = () => min(R * 0.78, max(mao.y - R * 0.34, R * 0.1));

  /* medidas */

  function medir() {
    larg = max(1, pai.clientWidth);
    alt = max(1, pai.clientHeight);
    dpr = min(devicePixelRatio || 1, 2);
    canvas.width = round(larg * dpr);
    canvas.height = round(alt * dpr);
    estreita = larg < 760;
    R = prende(min(larg * 0.085, alt * 0.135), 52, 138);
    foco = alt * 2;
    pincel.afinar(dpr, prende(R * 0.05, 4.8, 6.6));
    origem.velha = true;
    chave = '';
    olharTitulo();
    if (reduzir) enrolar();
  }

  function olharTitulo() {
    if (!alvo || puxao.t < 1) return;
    const lido = lerTitulo(alvo, canvas.getBoundingClientRect());
    const naTela = lido && lido.x < larg && lido.x + lido.l > 0 && lido.y < alt && lido.y + lido.a > 0;
    titulo = naTela && lido.inteiro ? lido : null;
    if (titulo) visto = titulo;
    if (!titulo && tiro.preso && (fase === 'voar' || fase === 'apertar')) fecharNoAr();
    if (!titulo) {
      letras = null;
      chave = '';
    } else if (titulo.chave !== chave) {
      chave = titulo.chave;
      letras = recortarLetras(titulo, dpr);
    }
  }

  // Onde a argola gira sozinha: no canto oposto ao título, fora do texto.
  function canto() {
    const lado = ladoLivre();
    if (!estreita) return { x: larg * (lado < 0 ? 0.25 : 0.75), y: alt * 0.815 };
    const embaixo = visto ? visto.y + visto.a + R * 0.85 : alt * 0.76;
    return { x: larg * (lado < 0 ? 0.27 : 0.73), y: !visto || embaixo < alt * 0.86 ? embaixo : visto.y - R * 0.7 };
  }

  // Sem ponteiro, quem gira o laço é um peão fora do quadro: a mão fica escondida e só o raio aparece.
  function maoEscondida() {
    const c = canto(), lado = ladoLivre();
    if (estreita) return { x: lado < 0 ? -R * 0.5 : larg + R * 0.5, y: c.y + R * 0.5 };
    return { x: c.x + lado * R * 0.3, y: alt + R * 0.45 };
  }

  function centroDoGiro() {
    return mao.livre || !presente ? { x: mao.x, y: mao.y - elevacao() } : canto();
  }

  /* a mão */

  function destino() {
    if (!presente) return { x: mao.x, y: alt + R * 2.8 };
    if (mao.livre) return { x: ponteiro.cx - origem.x, y: ponteiro.cy - origem.y };
    const m = maoEscondida();
    return { x: m.x + cos(aro.giro) * R * 0.08, y: m.y + sin(aro.giro) * R * 0.04 };
  }

  function moverMao() {
    ponteiro.longe = ponteiro.dentro ? 0 : ponteiro.longe + PASSO;
    const livre = presente && ponteiro.longe < 0.45;
    if (livre !== mao.livre) {
      mao.livre = livre;
      mao.pega = 0;
    }
    mao.pega = min(1, mao.pega + PASSO / 0.5);
    const quer = destino(), f = chega(mao.pega * (livre ? 4 + 86 * mao.pega ** 2 : 4.4));
    let px = (quer.x - mao.x) * f, py = (quer.y - mao.y) * f;
    const d = hypot(px, py), teto = 80;
    if (d > teto) {
      px *= teto / d;
      py *= teto / d;
    }
    mao.x += px;
    mao.y += py;
    mao.vx = px / PASSO;
    mao.vy = py / PASSO;
  }

  // A corda vem de fora da tela, do canto do lado da mão. Com a mão escondida, fica toda fora do quadro.
  function moverRaiz() {
    if (mao.x < larg * 0.44) raiz.lado = -1;
    if (mao.x > larg * 0.56) raiz.lado = 1;
    let rx = raiz.lado < 0 ? -larg * 0.03 : larg * 1.03, ry = alt + 80;
    if (!mao.livre && estreita) {
      rx = raiz.lado < 0 ? -R * 2.2 : larg + R * 2.2;
      ry = mao.y + R * 0.6;
    } else if (!mao.livre) {
      rx = mao.x + raiz.lado * larg * 0.04;
      ry = alt + R * 1.2;
    }
    raiz.x += (rx - raiz.x) * chega(3.4);
    raiz.y += (ry - raiz.y) * chega(6);
  }

  /* o arremesso */

  function mirar(ponto, calmo) {
    olharTitulo();
    const preso = titulo;
    Object.assign(tiro, {
      preso: !!preso,
      x: preso ? preso.x + preso.l / 2 : ponto.x,
      y: preso ? preso.y + preso.a * 0.5 : ponto.y,
      meia: preso ? preso.l / 2 + R * 0.05 : R * 0.13,
      funda: preso ? R * 0.17 : R * 0.1,
      largo: preso ? (preso.l / 2) * 1.12 + R * 0.35 : R * 0.95,
      ritmo: calmo ? 1.4 : 1,
      calmo,
      desde: 0,
      soou: false,
    });
    const c = centroDoGiro();
    tiro.lado = tiro.x < c.x ? -1 : 1;
    tiro.arco = prende(hypot(tiro.x - c.x, tiro.y - c.y) * 0.24 + R * 0.5, R, alt * 0.3);
    // Longe da mão, a argola precisa de mais tempo para voltar e embalar.
    tiro.armar = emPassos((TEMPO.armar + min(0.4, hypot(aro.x - c.x, aro.y - c.y) / 2400)) * tiro.ritmo);
    tiro.som = max(0, tiro.armar + emPassos(TEMPO.voar * tiro.ritmo) + emPassos(TEMPO.apertar * tiro.ritmo) - ESTALO_NO_SOM);
  }

  // O título sumiu no meio do voo: a argola fecha no ar.
  function fecharNoAr() {
    Object.assign(tiro, { preso: false, meia: R * 0.13, funda: R * 0.1 });
  }

  // Velocidade de saída para cair no alvo na hora certa, passando pela altura do arco.
  function saida(x0, y0) {
    const voo = emPassos(TEMPO.voar * tiro.ritmo), baixo = min(y0, tiro.y);
    const topo = min(max(baixo - tiro.arco, alt * 0.12), baixo - 20);
    const sobe = sqrt(y0 - topo), desce = sqrt(tiro.y - topo), g = 2 * ((sobe + desce) / voo) ** 2;
    return { x: ((tiro.x - x0) * ARRANQUE) / voo, y: -sqrt(2 * g) * sobe, g };
  }

  function lancar(ponto, calmo = false) {
    if (fase === 'armar') return;
    if (fase !== 'girar' && fase !== 'voltar') {
      deNovo = true;
      return;
    }
    mirar(ponto, calmo);
    entrar('armar');
  }

  function entrar(nome) {
    const c = centroDoGiro();
    fase = nome;
    passos = 0;
    t = 0;
    de = { ...aro, cx: c.x, cy: c.y };
  }

  function levar(nx, ny) {
    aro.vx = (nx - aro.x) / PASSO;
    aro.vy = (ny - aro.y) / PASSO;
    aro.x = nx;
    aro.y = ny;
  }

  function tocar(momento) {
    aoSoar('laco', { momento, pan: prende((aro.x / larg) * 2 - 1, -1, 1) * 0.6, forca: tiro.calmo ? 0.55 : 1 });
  }

  const fases = {
    girar() {
      const c = centroDoGiro(), lx = aro.x - c.x, ly = aro.y - c.y;
      // A mola endurece com a distância: correndo, a argola fica para trás, mas não se perde.
      // Na entrada ela começa mole, para a argola subir de fora da tela sem pressa.
      const dureza = 115 * (1 + (aro.subida * (lx * lx + ly * ly)) / (R * R)) * mistura(0.1, 1, aro.subida ** 2);
      const atrito = 2 * sqrt(dureza) * mistura(0.95, 0.44, aro.subida);
      seguir('subida', 1, 1.5);
      aro.vx -= (lx * dureza + aro.vx * atrito) * PASSO;
      aro.vy -= (ly * dureza + aro.vy * atrito) * PASSO;
      aro.x += aro.vx * PASSO;
      aro.y += aro.vy * PASSO;
      const corre = hypot(aro.vx, aro.vy), estica = prende(corre / 3000, 0, 0.42);
      seguir('a', R * (1 + estica), 10);
      seguir('b', R * (1 - estica * 0.35), 10);
      seguir('tombo', DE_BAIXO + prende(-ly / (R * 3), -0.2, 0.5), 9);
      seguir('inclina', atan2(lx, R * 1.35), 16);
      seguir('omega', sentido() * (GIRO_CALMO + corre * 0.0032), 3.5);
      seguir('onda', R * (0.085 + estica * 0.14), 6);
      seguir('bico', R * 0.12, 8);
      seguir('firme', 1, 8);
      seguir('folga', 1.06, 6);
      seguir('tesa', 0, 14);
      aro.giro += aro.omega * PASSO;
      treinar();
    },

    armar() {
      const dura = tiro.armar, p = prende(t / dura), c = centroDoGiro();
      const sx = c.x + tiro.lado * R * 0.3, sy = c.y - elevacao() * 0.25, v = saida(sx, sy);
      // Com saída rápida e pouco caminho, a curva recua antes de ir: é a antecipação.
      levar(
        c.x + hermite(de.x - de.cx, de.vx * dura, sx - c.x, v.x * dura, p),
        c.y + hermite(de.y - de.cy, de.vy * dura, sy - c.y, v.y * dura, p),
      );
      aro.a = mistura(de.a, R * 1.14, suave(p));
      aro.b = mistura(de.b, R * 1.14, suave(p));
      aro.tombo = mistura(de.tombo, DE_BAIXO + 0.16, suave(p));
      aro.inclina = mistura(de.inclina, -tiro.lado * 0.5, suave(p));
      seguir('omega', sentido() * GIRO_CALMO * 2.3, 7);
      seguir('onda', R * 0.1, 8);
      seguir('bico', R * 0.16, 8);
      seguir('firme', 1, 10);
      seguir('folga', 1.05, 8);
      seguir('tesa', 0, 14);
      aro.giro += aro.omega * PASSO;
      if (p >= 1) soltar();
    },

    voar() {
      const dura = emPassos(TEMPO.voar * tiro.ritmo), p = prende(t / dura);
      levar(tiro.x0 + (tiro.x - tiro.x0) * (1 - (1 - p) ** ARRANQUE), alturaNoVoo(t, dura));
      aro.a = mistura(de.a, tiro.largo, suave(p * 1.05));
      aro.b = mistura(de.b, tiro.largo * 0.8, suave(p * 1.05));
      aro.tombo = mistura(de.tombo, DE_CIMA, suave(p * 1.12));
      aro.inclina = mistura(de.inclina, tiro.lado * 0.1, suave(p));
      aro.giro = hermite(tiro.g0, de.omega * dura, tiro.g1, sentido() * 1.4 * dura, p);
      aro.omega = mistura(de.omega, sentido() * 1.4, p);
      seguir('onda', aro.a * 0.05, 6);
      aro.folga = 1.03 + 0.09 * sin(p * PI);
      aro.firme = mistura(1, 0.65, suave(p));
      if (p >= 1) entrar('apertar');
    },

    apertar() {
      const dura = emPassos(TEMPO.apertar * tiro.ritmo), p = prende(t / dura), q = p ** 2.4;
      // Chega descendo e afunda um pouco antes de o aperto subir a cinta até o meio das letras.
      levar(hermite(de.x, de.vx * dura, tiro.x, 0, p), hermite(de.y, de.vy * dura, tiro.y, 0, p));
      aro.a = mistura(de.a, tiro.meia, q);
      aro.b = mistura(de.b, tiro.funda, q);
      aro.giro += aro.omega * PASSO * (1 - p);
      aro.inclina = mistura(de.inclina, 0, q);
      aro.onda = mistura(de.onda, R * 0.02, q);
      aro.folga = mistura(1.03, ESTICADA, q);
      aro.firme = mistura(de.firme, 1, q);
      aro.bico = mistura(de.bico, R * 0.2, q);
      if (p >= 1) estalar();
    },

    segurar() {
      levar(tiro.x + puxao.x, tiro.y + puxao.y);
      seguir('tesa', 1, 26);
      aro.omega = 0;
      if (t < TEMPO.segurar && !(deNovo && t > 0.32) && !(tiro.preso && !titulo)) return;
      // Presos, os nós guardam como velocidade o que as restrições corrigem; na soltura isso viraria chute.
      aro.tesa = 0;
      for (let i = MAO + 1; i < HONDA; i++) {
        ax[i] = x[i];
        ay[i] = y[i];
        az[i] = z[i];
      }
      entrar('voltar');
    },

    voltar() {
      const dura = emPassos(TEMPO.voltar * mistura(1, tiro.ritmo, 0.6)), p = prende(t / dura), c = centroDoGiro();
      const livra = tiro.preso ? (visto?.a ?? R) * 0.5 + R * 0.8 : R, vem = c.x < de.x ? -1 : 1;
      // Sobe para sair de cima das letras e chega ainda andando: a mola do giro absorve a sobra.
      // O caminho começa parado (w' = 0) e termina na velocidade da curva (w' = 1).
      const w = p * p * (2 - p);
      levar(
        hermite(de.x, (c.x - de.x) * 0.2, c.x, vem * R * 3.4, w),
        hermite(de.y, -livra / 0.148, c.y, R * 2.2, w),
      );
      aro.a = mistura(de.a, R, suave(p * 1.15));
      aro.b = mistura(de.b, R, suave(p * 1.6));
      aro.tombo = mistura(de.tombo, DE_BAIXO, suave((p - 0.1) / 0.9));
      seguir('inclina', -vem * 0.4 * sin(p * PI), 12);
      seguir('omega', sentido() * GIRO_CALMO * 1.6, 5);
      seguir('onda', R * 0.12, 6);
      seguir('bico', R * 0.12, 6);
      // A folga acompanha o caminho: corda esticada que ganha comprimento de uma vez entorta em zigue-zague.
      aro.folga = ESTICADA + 0.11 * sin(w * PI);
      aro.firme = mistura(0.7, 1, p);
      aro.giro += aro.omega * PASSO;
      if (deNovo && p > 0.42) {
        deNovo = false;
        mirar({ x: mao.x, y: mao.y }, tiro.calmo);
        entrar('armar');
      } else if (p >= 1) {
        aro.vx = (vem * R * 3.4) / dura;
        aro.vy = (R * 2.2) / dura;
        entrar('girar');
      }
    },
  };

  // Até 70% do voo é arremesso puro; depois a argola, aberta e deitada, freia no ar como um
  // paraquedas e desce em volta do título mais devagar.
  function alturaNoVoo(s, dura) {
    const s0 = dura * 0.7, livre = (u) => tiro.y0 + tiro.vy * u + (tiro.g * u * u) / 2;
    if (s <= s0) return livre(s);
    const resto = dura - s0;
    return hermite(livre(s0), (tiro.vy + tiro.g * s0) * resto, tiro.y, tiro.pouso * resto, (s - s0) / resto);
  }

  // Sem ninguém segurando, a argola treina sozinha.
  function treinar() {
    if (mao.livre || !presente || !titulo) {
      espera = max(espera, relogio + 1.6);
      return;
    }
    if (relogio < espera) return;
    espera = relogio + 5 + Math.random();
    lancar(null, true);
  }

  function soltar() {
    const v = saida(aro.x, aro.y), voo = emPassos(TEMPO.voar * tiro.ritmo), giro = aro.giro;
    entrar('voar');
    Object.assign(tiro, { x0: aro.x, y0: aro.y, vy: v.y, g: v.g, g0: giro });
    tiro.pouso = min(R * 6, max(0, (v.y + v.g * voo) * 0.6));
    // A honda pousa do lado da mão e na frente das letras.
    const mx = mao.x - tiro.x, my = abs(mao.y - tiro.y), pouso = atan2(-(my * 0.5 + abs(mx) * 0.22 + 1), mx);
    const s = sentido(), falta = giroAte(s * (pouso - giro)), quer = abs(aro.omega) * voo * 0.62;
    tiro.g1 = giro + s * (falta + max(0, round((quer - falta) / TAU)) * TAU);
    // A mão chicoteia a corda para a frente.
    for (let i = MAO - 9; i < HONDA; i++) {
      const f = 1 - abs(i - MAO) / 18;
      ax[i] -= tiro.lado * 380 * f * PASSO;
      ay[i] += 420 * f * PASSO;
    }
  }

  function estalar() {
    entrar('segurar');
    estalo = relogio;
    if (tiro.preso) {
      const mx = mao.x - tiro.x, my = mao.y - tiro.y, d = hypot(mx, my) || 1;
      Object.assign(puxao, { t: 0, ux: mx / d, uy: my / d });
    }
    for (let i = HONDA; i < NOS; i++) {
      const v = ((i - HONDA) / N_ARO) * TAU;
      ay[i] -= (260 + 420 * sin(v * 3)) * PASSO * (gz[i] > 0 ? 1 : 0.4);
    }
    tocar('estalo');
  }

  // O título sente o tranco e volta para o lugar.
  function balancarTitulo() {
    if (puxao.t > 1.4) return;
    puxao.t += PASSO;
    const fica = puxao.t < TEMPO.segurar ? 1 : max(0, 1 - (puxao.t - TEMPO.segurar) / 0.12);
    const v = R * 0.085 * exp(-6.5 * puxao.t) * sin(33 * puxao.t) + R * 0.02 * suave(puxao.t / 0.1) * fica;
    puxao.x = puxao.t > 1.4 ? 0 : puxao.ux * v;
    puxao.y = puxao.t > 1.4 ? 0 : puxao.uy * v;
  }

  /* física */

  function posar() {
    const ci = cos(aro.inclina), si = sin(aro.inclina), ct = cos(aro.tombo), st = sin(aro.tombo);
    for (let k = 0, i = HONDA; k < N_ARO; k++, i++) {
      const v = (k / N_ARO) * TAU, u = cos(aro.giro + v) * aro.a, w = sin(aro.giro + v) * aro.b;
      const h = aro.onda * (0.55 * sin(2 * v + relogio * 3.4) + 0.3 * sin(3 * v - relogio * 2.3) - cos(v));
      hx[i] = gx[i];
      hy[i] = gy[i];
      hz[i] = gz[i];
      gx[i] = aro.x + u * ci + (w * st + h * ct) * si;
      gy[i] = aro.y + u * si - (w * st + h * ct) * ci;
      gz[i] = w * ct - h * st;
    }
    // A corda puxa a honda e a argola faz bico para o lado da mão.
    const px = mao.x - gx[HONDA], py = mao.y - gy[HONDA], pz = -gz[HONDA], d = hypot(px, py, pz) || 1;
    for (let k = -5; k <= 5; k++) {
      const i = HONDA + ((k + N_ARO) % N_ARO), f = (aro.bico * exp(-((k / 2.4) ** 2))) / d;
      gx[i] += px * f;
      gy[i] += py * f;
      gz[i] += pz * f;
    }
  }

  function tensionar() {
    const reta = hypot(raiz.x - mao.x, raiz.y - mao.y);
    const quer = estreita && !mao.livre ? reta * 1.02 + R * 0.12 : reta * 1.05 + R * 0.35;
    // Puxada depressa, a corda estica na hora; a folga volta devagar.
    folgaCorda = max(reta * 1.012, folgaCorda + (quer - folgaCorda) * chega(quer < folgaCorda ? 2.2 : 5));
    // O raio mede-se pela honda de verdade, não pelo guia: o guia corre na frente e a corda, comprimida, entortaria.
    const raio = hypot(x[HONDA] - mao.x, y[HONDA] - mao.y, z[HONDA]) * aro.folga;
    comp.fill(folgaCorda / MAO, 0, MAO);
    comp.fill(raio / (HONDA - MAO), MAO, HONDA);
    for (let i = HONDA; i < NOS; i++) {
      const j = i + 1 < NOS ? i + 1 : HONDA;
      comp[i] = hypot(gx[j] - gx[i], gy[j] - gy[i], gz[j] - gz[i]);
    }
  }

  function prender(i, nx, ny, nz) {
    ax[i] = x[i];
    ay[i] = y[i];
    az[i] = z[i];
    x[i] = nx;
    y[i] = ny;
    z[i] = nz;
  }

  function integrar() {
    const g = GRAVIDADE * PASSO * PASSO, arCorda = exp(-1.3 * PASSO), arRaio = exp(-3 * PASSO);
    for (let i = 1; i < HONDA; i++) {
      if (i === MAO) continue;
      const ar = i < MAO ? arCorda : arRaio, vx = (x[i] - ax[i]) * ar, vy = (y[i] - ay[i]) * ar, vz = (z[i] - az[i]) * ar;
      ax[i] = x[i];
      ay[i] = y[i];
      az[i] = z[i];
      x[i] += vx;
      y[i] += vy + g;
      z[i] += vz;
    }
    // A ponta fica um pouco atrás do plano do título: a corda que desce passa por trás das letras.
    prender(0, raiz.x, raiz.y, -R * 0.7);
    prender(MAO, mao.x, mao.y, 0);

    const mola = 1500 * PASSO * PASSO, freio = chega(22);
    for (let k = 0, i = HONDA; i < NOS; k++, i++) {
      // Quem está longe da honda obedece mais mole: é daí que sai a ondulação.
      const f = aro.firme * (1 - 0.55 * (1 - abs((2 * k) / N_ARO - 1)));
      let vx = x[i] - ax[i], vy = y[i] - ay[i], vz = z[i] - az[i];
      vx += (gx[i] - hx[i] - vx) * freio * f + (gx[i] - x[i]) * mola * f;
      vy += (gy[i] - hy[i] - vy) * freio * f + (gy[i] - y[i]) * mola * f + g * (1 - aro.firme);
      vz += (gz[i] - hz[i] - vz) * freio * f + (gz[i] - z[i]) * mola * f;
      ax[i] = x[i];
      ay[i] = y[i];
      az[i] = z[i];
      x[i] += vx;
      y[i] += vy;
      z[i] += vz;
    }
    if (aro.tesa > 0.01) esticar();
  }

  // Laçou: o trecho entre a mão e o título vira corda de violão. Nunca reta de régua: com o
  // comprimento igual à distância, a corda solta sob gravidade não tem tensão que a sustente e
  // entorta em zigue-zague. Uma barriga rasa, do tamanho exato da folga, deixa a soltura suave.
  function esticar() {
    const px = x[HONDA] - mao.x, py = y[HONDA] - mao.y, d = hypot(px, py) || 1, s0 = relogio - estalo;
    const forca = min(R * 0.22, d * 0.035) * exp(-6 * s0), barriga = d * sqrt((3 * (aro.folga - 1)) / 8);
    const nx = py > 0 || (py === 0 && px < 0) ? py / d : -py / d, ny = nx === py / d ? -px / d : px / d;
    const cai = ny < 0 ? -1 : 1;
    // O repouso de cada trecho passa a ser o da própria curva, para as restrições não brigarem com ela.
    if (aro.tesa > 0.99) comp.fill((d * (1 + (8 * barriga * barriga) / (3 * d * d))) / (HONDA - MAO), MAO, HONDA);
    for (let i = MAO + 1; i < HONDA; i++) {
      const s = (i - MAO) / (HONDA - MAO);
      const v = forca * (sin(58 * s0) * sin(PI * s) + 0.5 * sin(104 * s0) * sin(TAU * s)) + 4 * barriga * s * (1 - s) * cai;
      x[i] += (mao.x + px * s + nx * v - x[i]) * aro.tesa;
      y[i] += (mao.y + py * s + ny * v - y[i]) * aro.tesa;
      z[i] += (z[HONDA] * s - z[i]) * aro.tesa;
    }
  }

  const peso = (i) => (i === 0 || i === MAO ? 0 : i === HONDA ? 0.4 : 1);

  function afastar(i, j, distancia, soMaisPerto) {
    const pi = peso(i), pj = peso(j), ex = x[j] - x[i], ey = y[j] - y[i], ez = z[j] - z[i], d = hypot(ex, ey, ez) || 1e-6;
    if ((soMaisPerto && d >= distancia) || !(pi + pj)) return;
    const f = (d - distancia) / (d * (pi + pj));
    x[i] += ex * f * pi;
    y[i] += ey * f * pi;
    z[i] += ez * f * pi;
    x[j] -= ex * f * pj;
    y[j] -= ey * f * pj;
    z[j] -= ez * f * pj;
  }

  function restringir() {
    for (let n = 0; n < ITERACOES; n++) {
      // Alterna o sentido para a tensão atravessar a cadeia inteira.
      for (let k = 0; k < NOS; k++) {
        const i = n % 2 ? NOS - 1 - k : k;
        afastar(i, i + 1 < NOS ? i + 1 : HONDA, comp[i], false);
      }
      // Corda de laço é dura: não dobra em quina, só na mão e no olho da honda.
      for (let i = 1; i < HONDA; i++) if (i !== MAO) afastar(i - 1, i + 1, (comp[i - 1] + comp[i]) * 0.94, true);
    }
  }

  function simular() {
    relogio += PASSO;
    passos += 1;
    t = passos * PASSO;
    moverMao();
    moverRaiz();
    balancarTitulo();
    fases[fase]();
    if (!tiro.soou && (tiro.desde += PASSO) >= tiro.som) {
      tiro.soou = true;
      tocar('arremesso');
    }
    posar();
    tensionar();
    integrar();
    restringir();
  }

  // Corda enrolada fora da tela, pronta para subir.
  function nascer() {
    raiz.lado = mao.livre ? raiz.lado : ladoLivre();
    raiz.x = raiz.lado < 0 ? -larg * 0.03 : larg * 1.03;
    raiz.y = alt + R * 1.2;
    // No celular a mão se esconde na borda e a corda entra pelo lado, sem passar pelo texto.
    const c = mao.livre ? { x: ponteiro.cx - origem.x } : canto(), deLado = estreita && !mao.livre;
    const fora = ladoLivre() < 0 ? -R * 2.4 : larg + R * 2.4;
    Object.assign(mao, {
      x: deLado ? fora : mao.livre ? c.x : maoEscondida().x,
      y: deLado ? c.y + R * 0.6 : alt + R * 2.6,
      vx: 0, vy: 0, pega: 0,
    });
    Object.assign(aro, {
      x: deLado ? fora : c.x, y: deLado ? c.y : alt + R * 1.7, vx: 0, vy: 0, a: R, b: R, giro: 0, omega: sentido() * GIRO_CALMO,
      tombo: DE_BAIXO, inclina: 0, onda: R * 0.085, bico: R * 0.12, firme: 1, folga: 1.06, tesa: 0, subida: 0,
    });
    entrar('girar');
    espera = relogio + 2.4;
    deNovo = false;
    folgaCorda = 0;
    posar();
    posar();
    for (let i = 0; i < NOS; i++) {
      const s = min(1, i / MAO), r = max(0, i - MAO) / (HONDA - MAO);
      x[i] = i < HONDA ? mistura(mistura(raiz.x, mao.x, s), gx[HONDA], r) : gx[i];
      y[i] = i < HONDA ? mistura(mistura(raiz.y, mao.y, s), gy[HONDA], r) : gy[i];
      z[i] = i < HONDA ? gz[HONDA] * r : gz[i];
    }
    ax.set(x);
    ay.set(y);
    az.set(z);
  }

  /* desenho */

  const profundidade = (Z) => prende(Z / (abs(aro.b * cos(aro.tombo)) + R * 0.3), -1, 1);

  function projetar(X, Y, Z, semente) {
    const s = foco / (foco - Z);
    pincel.ponto(larg / 2 + (X - larg / 2) * s, alt / 2 + (Y - alt / 2) * s, profundidade(Z), semente);
  }

  function amostrar(alfa) {
    for (let i = 0; i < NOS; i++) {
      qx[i] = mistura(ax[i], x[i], alfa);
      qy[i] = mistura(ay[i], y[i], alfa);
      qz[i] = mistura(az[i], z[i], alfa);
    }
    qx[NOS] = qx[HONDA];
    qy[NOS] = qy[HONDA];
    qz[NOS] = qz[HONDA];
    // Direção em cada nó, pesada pelo tamanho dos trechos vizinhos para não fazer barriga onde eles
    // mudam. É uma direção pura: o tamanho vem da corda real, que estica quando é arrancada.
    let m = 0;
    for (let i = 0; i <= NOS; i++) {
      const a = max(0, i - 1), b = i < NOS ? i + 1 : HONDA + 1, la = comp[a] || 1, lb = i < NOS ? comp[i] : comp[HONDA];
      const p = i ? lb / (la + lb) : 0;
      const ra = hypot(qx[i] - qx[a], qy[i] - qy[a], qz[i] - qz[a]) || 1, rb = hypot(qx[b] - qx[i], qy[b] - qy[i], qz[b] - qz[i]) || 1;
      const ux = ((qx[i] - qx[a]) / ra) * p + ((qx[b] - qx[i]) / rb) * (1 - p);
      const uy = ((qy[i] - qy[a]) / ra) * p + ((qy[b] - qy[i]) / rb) * (1 - p);
      const uz = ((qz[i] - qz[a]) / ra) * p + ((qz[b] - qz[i]) / rb) * (1 - p);
      const n = hypot(ux, uy, uz) || 1;
      dx[i] = ux / n;
      dy[i] = uy / n;
      dz[i] = uz / n;
      if (i < NOS) m += comp[i];
    }
    // Os gomos são contados da ponta amarrada: quando a argola abre, a corda corre pela honda e pela mão.
    const passo = pincel.passo, quina = (i) => i === MAO || i === HONDA;
    for (let i = 0; i < NOS; i++) {
      const l = comp[i], ate = m - l, j = i + 1, ci = quina(i), cj = j < NOS && quina(j);
      const rx = qx[j] - qx[i], ry = qy[j] - qy[i], rz = qz[j] - qz[i], r = hypot(rx, ry, rz);
      // Na mão e no olho da honda a corda dobra de verdade: ali vale a direção do próprio trecho.
      const ix = ci ? rx : dx[i] * r, iy = ci ? ry : dy[i] * r, iz = ci ? rz : dz[i] * r;
      const jx = cj ? rx : dx[j] * r, jy = cj ? ry : dy[j] * r, jz = cj ? rz : dz[j] * r;
      for (let k = floor(m / passo); k * passo > ate; k--) {
        const u = (m - k * passo) / l;
        projetar(hermite(qx[i], ix, qx[j], jx, u), hermite(qy[i], iy, qy[j], jy, u), hermite(qz[i], iz, qz[j], jz, u), k);
      }
      m = ate;
    }
    const s = foco / (foco - qz[HONDA]);
    pincel.marcarHonda({
      x: larg / 2 + (qx[HONDA] - larg / 2) * s,
      y: alt / 2 + (qy[HONDA] - alt / 2) * s,
      ang: atan2(dy[NOS], dx[NOS]),
      prof: profundidade(qz[HONDA]),
    });
  }

  function desenhar(alfa) {
    pincel.limpar();
    pincel.comecar();
    amostrar(alfa);
    pincel.pintar(letras && { tela: letras.tela, x: letras.x + puxao.x, y: letras.y + puxao.y });
    const css = abs(puxao.x) + abs(puxao.y) > 0.05 ? `${puxao.x.toFixed(2)}px ${puxao.y.toFixed(2)}px` : '';
    if (alvo && css !== deslocado) {
      deslocado = css;
      alvo.style.translate = css;
    }
  }

  // Sem movimento: a corda fica enrolada no chão, num canto, com a honda por cima.
  function enrolar() {
    const c = canto(), lado = ladoLivre(), a = R * 0.9, b = R * 0.3, voltas = 4.15, giro = lado < 0 ? -1 : 1;
    // A ponta solta sai da tela sem cruzar texto nem botão: por baixo do rolo, ou pela borda no celular.
    const inicio = estreita ? PI / 2 - lado * 0.9 : PI / 2;
    const de0 = estreita ? { x: lado < 0 ? -R : larg + R, y: c.y + R * 0.25 } : { x: c.x + lado * R * 0.35, y: alt + R * 0.6 };
    const p0 = { x: c.x + cos(inicio) * a, y: c.y + sin(inicio) * b };
    const tx = -sin(inicio) * a * giro, ty = cos(inicio) * b * giro, tn = hypot(tx, ty);
    const ctrl = { x: p0.x - (tx / tn) * R * 0.6, y: p0.y - (ty / tn) * R * 0.6 };
    const curva = (u) => {
      if (u < 1) {
        const q = 1 - u;
        return [q * q * de0.x + 2 * q * u * ctrl.x + u * u * p0.x, q * q * de0.y + 2 * q * u * ctrl.y + u * u * p0.y, 0.4];
      }
      const k = u - 1, v = inicio + giro * k * TAU, r = 1 + 0.04 * sin(k * 2.3 + 1);
      return [c.x + cos(v) * a * r + sin(k * 1.7) * R * 0.04, c.y + sin(v) * b * r - k * R * 0.05, sin(v)];
    };
    pincel.comecar();
    let [px, py] = curva(0), anda = 0, k = 0, ultimo = null;
    for (let u = 0.002; u <= 1 + voltas; u += 0.002) {
      const ponto = curva(u);
      anda += hypot(ponto[0] - px, ponto[1] - py);
      [px, py] = ponto;
      if (anda < pincel.passo) continue;
      anda -= pincel.passo;
      pincel.ponto(ponto[0], ponto[1], ponto[2], k++);
      ultimo = ponto;
    }
    const antes = curva(1 + voltas - 0.01);
    pincel.marcarHonda({ x: ultimo[0], y: ultimo[1], ang: atan2(ultimo[1] - antes[1], ultimo[0] - antes[0]), prof: ultimo[2] });
    pincel.limpar(true);
    pincel.pintar(null, true);
  }

  /* vida */

  function quadro(agora) {
    pedido = requestAnimationFrame(quadro);
    const dt = prende((agora - antes) / 1000, 0, PASSO * 5);
    antes = agora;
    if (origem.velha) {
      const r = canvas.getBoundingClientRect();
      Object.assign(origem, { x: r.left, y: r.top, velha: false });
      conferirPonteiro();
    }
    if ((olhar -= dt) < 0) {
      olhar = 0.25;
      olharTitulo();
    }
    for (sobra += dt; sobra >= PASSO; sobra -= PASSO) simular();
    desenhar(sobra / PASSO);
    if (!presente && mao.y > alt + R * 2.4) dormir();
  }

  function acordar() {
    if (pedido || document.hidden || !visivel || !presente) return;
    if (!mao.y || mao.y > alt + R * 2) nascer();
    antes = performance.now();
    sobra = 0;
    pedido = requestAnimationFrame(quadro);
  }

  function dormir() {
    cancelAnimationFrame(pedido);
    pedido = 0;
    pincel.limpar(true);
  }

  const regua = new ResizeObserver(medir);
  regua.observe(pai);
  if (reduzir) return { destruir: () => { regua.disconnect(); pincel.limpar(true); } };

  const ouvir = (quem, tipo, f) => quem.addEventListener(tipo, f, { passive: true, signal: fim.signal });

  // O ponteiro é seguido no documento inteiro e filtrado pela caixa da cena: assim a camada
  // de texto e o botão que ficam por cima dela não tiram o laço da mão.
  function seguirPonteiro(e) {
    if (e.pointerType === 'touch') return;
    ponteiro.cx = e.clientX;
    ponteiro.cy = e.clientY;
    ponteiro.visto = true;
    conferirPonteiro();
  }

  function conferirPonteiro() {
    const px = ponteiro.cx - origem.x, py = ponteiro.cy - origem.y;
    ponteiro.dentro = ponteiro.visto && px >= 0 && py >= 0 && px <= larg && py <= alt;
  }

  ouvir(document, 'pointermove', seguirPonteiro);
  ouvir(pai, 'pointerenter', seguirPonteiro);
  ouvir(pai, 'pointerleave', (e) => { if (!e.relatedTarget) ponteiro.visto = false; conferirPonteiro(); });
  ouvir(document.documentElement, 'pointerleave', () => { ponteiro.visto = false; conferirPonteiro(); });
  ouvir(pai, 'pointerdown', (e) => {
    ponteiro.toque = null;
    if (e.button || e.target.closest(CLICAVEL)) return;
    // No toque só vale a batida: arrastar o dedo é rolar a página.
    if (e.pointerType === 'touch') ponteiro.toque = { x: e.clientX, y: e.clientY, em: e.timeStamp };
    else lancar({ x: e.clientX - origem.x, y: e.clientY - origem.y });
  });
  ouvir(pai, 'pointerup', (e) => {
    const a = ponteiro.toque;
    ponteiro.toque = null;
    const batida = a && hypot(e.clientX - a.x, e.clientY - a.y) < 12 && e.timeStamp - a.em < 400;
    if (batida) lancar({ x: e.clientX - origem.x, y: e.clientY - origem.y });
  });
  ouvir(window, 'scroll', () => { origem.velha = true; });
  ouvir(document, 'visibilitychange', () => (document.hidden ? dormir() : acordar()));

  // Com menos de 40% da cena à vista a corda desce e sai; o laço só dorme quando ela já sumiu.
  const olho = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    presente = visivel && e.intersectionRatio > 0.4;
    if (!visivel) {
      dormir();
      mao.y = 0;
    } else acordar();
  }, { threshold: [0, 0.4, 0.41] });
  olho.observe(canvas);

  return {
    destruir() {
      fim.abort();
      regua.disconnect();
      olho.disconnect();
      dormir();
      if (alvo) alvo.style.translate = '';
    },
  };
}

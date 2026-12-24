// "Arko 'In Tower" em miniatura. A torre tem altura b, a mira tem inclinação a e a flecha voa por y = ax + b.
import gsap from 'gsap';
import './arco.css';

const PASTA = import.meta.env.BASE_URL + 'arko/';
const ORIGINAL = 'https://github.com/D4V1Dalves/ArkoInTower1';

const PLANO = { x: 20, y: 10 };
const LIMITE = {
  a: { min: -1, max: 1, passo: 0.05, inicio: 0.2 },
  b: { min: 0, max: 7, passo: 0.5, inicio: 2 },
};
const MOSTRA = 6; // a linha pontilhada vai só até x = 6, uns 30% do caminho
const TIRAS = 7;
const RITMO = 12; // batidas por segundo da cena parada: tocha de pixel art não pede mais que isso

// `altura` em unidades do eixo y. `mira` é onde o ponto (x, y) cai dentro do desenho e `apoio`,
// o meio dos pés. `ferido` ajusta o desenho do monstro atingido: tamanho em relação ao primeiro e onde fica o meio dele.
const MONSTROS = [
  {
    arquivo: 'mago', nome: 'mago', titulo: 'Mago', fundo: 'castelo-noite', xs: [8, 11], ys: [2, 7],
    altura: 3, mira: [0.5, 0.46], apoio: 0.55, ferido: [0.92, 0.5], chama: [0, 0.08, 0.15, 0.2],
    cores: ['#ffd27a', '#ff8a2a', '#c93a12'],
    chegada: (x, y) => `O mago está em x ${x}, y ${y}. Faça a reta passar por ele.`,
  },
  {
    arquivo: 'dragao', nome: 'dragão', titulo: 'Dragão', fundo: 'castelo-noite', xs: [11, 15], ys: [3, 8],
    altura: 4.2, mira: [0.42, 0.5], apoio: 0.55, ferido: [1, 0.4],
    cores: ['#ffb14a', '#e0481c', '#8c1410'],
    chegada: (x, y) => `Agora o dragão, em x ${x}, y ${y}.`,
  },
  {
    arquivo: 'ciclope', nome: 'ciclope', titulo: 'Ciclope', fundo: 'castelo-noite', xs: [12, 16], ys: [2, 7],
    altura: 4.2, mira: [0.56, 0.38], apoio: 0.6, ferido: [0.97, 0.52],
    cores: ['#ffcf4d', '#d8741c', '#7d2a12'],
    chegada: (x, y) => `O ciclope está em x ${x}, y ${y}. Um olho só, e ele já te viu.`,
  },
  {
    arquivo: 'rei', nome: 'rei esqueleto', titulo: 'Rei esqueleto', fundo: 'castelo-final', xs: [14, 17], ys: [2, 7],
    altura: 4, mira: [0.4, 0.42], apoio: 0.55, ferido: [0.98, 0.42], chama: [0.02, 0, 0.16, 0.19],
    cores: ['#e6ff9a', '#7be02a', '#2f8a1c'],
    chegada: (x, y) => `Sobrou o rei esqueleto, em x ${x}, y ${y}.`,
  },
];

// `chao` é onde o chão está dentro da pintura; `foco`, o lado que sobra quando a tela é estreita.
const FUNDOS = {
  'castelo-noite': { chao: 0.87, foco: 0.62, nevoa: 'rgba(5,8,24,.3)', relva: '#020409', poeira: '#9cc4ff' },
  'castelo-final': { chao: 0.853, foco: 0.5, nevoa: 'rgba(3,12,24,.32)', poeira: '#c8ff9c' },
};
const PECAS = ['arqueiro', 'flecha', 'torre-base', 'torre-meio', 'torre-topo'];

const PUNHO = [0.36, 0.385]; // onde a mão puxa a corda, dentro do arqueiro: é ali que a reta começa
const CRISTA = 0.565; // o piso da torre dentro de torre-topo.webp
const TOCHAS = [[0.045, 0.25, 0.11, 0.28], [0.855, 0.25, 0.1, 0.28]];
const SOPRO = [0, 1, 2, 1, 0, 2, 3, 1, 0, 1];
const VENTO = [0, 0, 1, 0, -1, 0, 1, 1, 0, -1, 0];
const BRASAS = ['#ffe08a', '#ffa03a', '#ff6a1a', '#c2360e'];
const TERRA = ['#5d6470', '#8a8f99', '#2c313a'];
const LASCAS = ['#7b77a6', '#4c4874', '#c9c6e6'];
const RISCO = ['#dfe8f2', '#9fb3c8'];
const LUAR = [150, 196, 255];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const OURO = '#ffd48a';
const PRATA = '#c3ccd4';
const TINTA = '#03050c';

// Algarismos de 5 por 7 pixels: cada número é uma linha do desenho, em binário.
const ALGARISMOS = {
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31],
  3: [14, 17, 1, 6, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12], ',': [0, 0, 0, 0, 0, 1, 1, 2],
};

const prende = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mistura = (a, b, t) => a + (b - a) * t;
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];
const br = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const numero = (v) => br.format(v || 0).replace('-', '−');

/* ---------- A conta ---------- */

// Os pedaços de "y = ax + b" como se escreve à mão: sem "1x", sem "0x" e sem "+ 0".
function conta(a, b) {
  if (!a) return { a: '', meio: '', b: numero(b) };
  const inclinacao = Math.abs(a) === 1 ? (a < 0 ? '−' : '') : numero(a);
  return { a: inclinacao, meio: b ? 'x + ' : 'x', b: b ? numero(b) : '' };
}

const folgaDe = (monstro) => monstro.altura * 0.34;

// Lugar novo para o monstro, longe o bastante da mira atual para o mesmo tiro não valer duas vezes.
function sortearAlvo(monstro, { a, b }) {
  const lugares = [];
  for (let x = monstro.xs[0]; x <= monstro.xs[1]; x++) {
    for (let y = monstro.ys[0]; y <= monstro.ys[1]; y++) {
      if (Math.abs(a * x + b - y) > folgaDe(monstro) + 0.5) lugares.push({ x, y });
    }
  }
  return sortear(lugares);
}

// Segue a reta até a flecha parar. Quem decide o acerto é a conta em x = alvo.x, não o desenho.
function julgarTiro({ a, b }, alvo, folga, campo) {
  const erro = a * alvo.x + b - alvo.y;
  if (Math.abs(erro) <= folga) return { onde: 'monstro', erro, x: alvo.x, y: a * alvo.x + b };
  for (let x = 0; ; x += 0.05) {
    const y = a * x + b;
    if (y <= campo.solo) return { onde: 'chao', erro, x, y: campo.solo };
    if (x >= campo.pedra.de && x <= campo.pedra.ate && y <= campo.pedra.topo) return { onde: 'pedra', erro, x, y };
    if (x > campo.direita || y > campo.teto) return { onde: 'fora', erro, x, y };
  }
}

function conselho(erro, { a, b }) {
  const dicas = erro > 0
    ? [b > LIMITE.b.min && 'baixe b', a > LIMITE.a.min && 'diminua a']
    : [b < LIMITE.b.max && 'suba b', a < LIMITE.a.max && 'aumente a'];
  const frase = dicas.filter(Boolean).join(' ou ');
  if (!frase) return '';
  return `${frase[0].toUpperCase()}${frase.slice(1)}.`;
}

function explicarErro(tiro, { nome }, alvo, mira) {
  const dica = conselho(tiro.erro, mira);
  if (tiro.onde === 'chao' && tiro.x < alvo.x) return `Caiu em x ${Math.round(tiro.x)}, antes do ${nome}. ${dica}`;
  const quanto = numero(Math.round(Math.abs(tiro.erro) * 10) / 10);
  return `Passou ${quanto} ${tiro.erro > 0 ? 'acima' : 'abaixo'} do ${nome}. ${dica}`;
}

function calculo({ a, b }, x) {
  if (!a) return `y = ${numero(b)} em qualquer x`;
  const resultado = numero(Math.round((a * x + b) * 100) / 100);
  return `${numero(a)} × ${x}${b ? ` + ${numero(b)}` : ''} = ${resultado}`;
}

/* ---------- Imagens ---------- */

const imagens = new Map();
function buscar(nome) {
  if (!imagens.has(nome)) {
    const img = new Image();
    img.src = `${PASTA}${nome}.webp`;
    imagens.set(nome, img.decode().then(() => img, (erro) => { imagens.delete(nome); throw erro; }));
  }
  return imagens.get(nome);
}

/* ---------- Pixels ---------- */

function novaTela(largura, altura) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(largura));
  c.height = Math.max(1, Math.round(altura));
  return c;
}

// Reduz o desenho ao tamanho do sprite, endurece a borda, clareia o corpo escuro e passa
// um fio de luar no contorno de cima e da esquerda, que é de onde a lua bate.
function lapidar(img, altura, { gama = 0.8, ganho = 1.2, luar = 0.5 } = {}) {
  const c = novaTela((img.width * altura) / img.height, altura);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  const dados = x.getImageData(0, 0, c.width, c.height);
  const p = dados.data, linha = c.width * 4;
  let pe = 0;
  for (let k = 0; k < p.length; k += 4) {
    if (p[k + 3] <= 110) { p[k + 3] = 0; continue; }
    p[k + 3] = 255;
    const borda = k < linha || !p[k - linha + 3] || k % linha === 0 || !p[k - 1];
    for (let n = 0; n < 3; n++) {
      const claro = Math.min(255, 255 * (p[k + n] / 255) ** gama * ganho);
      p[k + n] = borda ? mistura(claro, LUAR[n], luar) : claro;
    }
    pe = Math.floor(k / linha) + 1;
  }
  c.height = Math.max(1, pe); // corta o vazio de baixo: o pé do sprite fica sempre na última linha
  x.putImageData(dados, 0, 0);
  return c;
}

function silhueta(sprite, cor) {
  const c = novaTela(sprite.width, sprite.height);
  const x = c.getContext('2d');
  x.drawImage(sprite, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = cor;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

// Contorno de 1 pixel em volta do sprite, para ele ler em cima de céu, pedra ou pelo de monstro.
function contornar(sprite, cor) {
  const sombra = silhueta(sprite, cor);
  const c = novaTela(sprite.width + 2, sprite.height + 2);
  const x = c.getContext('2d');
  for (const [dx, dy] of [[1, 0], [0, 1], [2, 1], [1, 2]]) x.drawImage(sombra, dx, dy);
  x.drawImage(sprite, 1, 1);
  return c;
}

// Pilha de pedra com tijolo do mesmo tamanho em qualquer largura. As fiadas contam a partir do chão,
// então cortar a pilha por cima mostra a torre crescendo sem os tijolos escorregarem.
function empilhar(arte, fuste, altura, bloco, { capitel = false } = {}) {
  const base = arte['torre-base'], meio = arte['torre-meio'], topo = arte['torre-topo'];
  const escala = fuste / (base.width * 0.85);
  const largura = Math.round(Math.max(base.width * escala, capitel ? fuste * 1.16 : 0));
  const c = novaTela(largura, altura);
  const x = c.getContext('2d');
  const corte = Math.min(meio.width, (fuste / bloco) * meio.height);
  x.imageSmoothingQuality = 'high';
  const meioX = Math.round((largura - fuste) / 2);
  // A peça perde 2 px em cima e embaixo: a borda dela é meio transparente e riscaria a junta das fiadas.
  for (let y = c.height; y > -bloco; y -= bloco) {
    x.drawImage(
      meio,
      (meio.width - corte) / 2, 2, corte, meio.height - 4,
      meioX, Math.round(y - bloco), fuste, Math.ceil(bloco) + 1,
    );
  }
  const baseLarg = Math.round(base.width * escala), baseAlt = Math.round(base.height * escala);
  x.drawImage(base, Math.round((largura - baseLarg) / 2), c.height - baseAlt, baseLarg, baseAlt);
  if (capitel) {
    const capLarg = Math.round(fuste * 1.16);
    const capAlt = Math.round((capLarg * topo.height * (1 - CRISTA)) / topo.width);
    x.drawImage(
      topo,
      0, topo.height * CRISTA, topo.width, topo.height * (1 - CRISTA),
      Math.round((largura - capLarg) / 2), 0, capLarg, capAlt,
    );
  }
  return lapidar(c, c.height, { gama: 1, ganho: 1.08, luar: 0.22 });
}

// Luz de tocha: um disco morno que se soma por cima da cena ('lighter') e some devagar na borda.
function fazerClarao(raio) {
  const c = novaTela(raio * 2, raio * 2);
  const x = c.getContext('2d');
  const luz = x.createRadialGradient(raio, raio, 0, raio, raio, raio);
  luz.addColorStop(0, 'rgba(255,150,60,.32)');
  luz.addColorStop(0.45, 'rgba(255,110,30,.11)');
  luz.addColorStop(1, 'rgba(255,90,20,0)');
  x.fillStyle = luz;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

// Apaga a borda em pontos, para a cena derreter no preto da página em vez de terminar numa linha.
function desfazerBorda(x, largura, y0, linhas, paraCima) {
  for (let j = 0; j < linhas; j++) {
    const fundo = paraCima ? 1 - j / linhas : (j + 1) / linhas;
    for (let i = 0; i < largura; i++) {
      if (BAYER[((y0 + j) % 4) * 4 + (i % 4)] < fundo) x.clearRect(i, y0 + j, 1, 1);
    }
  }
}

// Escreve com os algarismos de pixel, com contorno escuro para ler em cima de céu, pedra ou mato.
function escreverNumero(x, texto, cx, y, cor, alinhar = 0.5) {
  const letras = [...texto];
  const larguras = letras.map((c) => (c === ',' ? 2 : 5));
  const total = larguras.reduce((s, l) => s + l + 1, -1);
  const pontos = [];
  let px = Math.round(cx - total * alinhar);
  letras.forEach((c, n) => {
    ALGARISMOS[c].forEach((bits, j) => {
      for (let i = 0; i < larguras[n]; i++) {
        if (bits & (1 << (larguras[n] - 1 - i))) pontos.push([px + i, Math.round(y) + j]);
      }
    });
    px += larguras[n] + 1;
  });
  x.fillStyle = TINTA;
  pontos.forEach(([i, j]) => x.fillRect(i - 1, j - 1, 3, 3));
  x.fillStyle = cor;
  pontos.forEach(([i, j]) => x.fillRect(i, j, 1, 1));
}

/* ---------- A cena: tudo o que se desenha no canvas ---------- */

function criarCena(tela, jogo, { reduzir }) {
  const visor = tela.getContext('2d');
  const palco = novaTela(1, 1);
  const ctx = palco.getContext('2d');
  const tiras = Array.from({ length: TIRAS }, (_, i) => {
    const lado = i % 2 ? 1 : -1;
    return { lado, x: reduzir ? 0 : lado };
  });
  const tremor = { forca: 0 };
  const susto = { branco: 0 };
  const pausa = { t: 0 };
  const faiscas = [];
  const tempo = { tique: 0 };
  let m = null, arte = null, rodada = null;
  let ligada = false, acordadaAte = 0, ultimoTique = -1, pedido = 0;

  const X = (x) => m.esq + x * m.ux;
  const Y = (y) => m.base - y * m.uy;
  const angulo = (a) => (m ? Math.atan2(a * m.uy, m.ux) : Math.atan(a));
  const giroDoCorpo = (a) => prende(angulo(a), -0.75, 0.75);
  const animar = (alvo, vars) => (reduzir ? chegarJa(alvo, vars) : gsap.to(alvo, vars));
  const acordar = (segundos) => { acordadaAte = Math.max(acordadaAte, gsap.ticker.time + segundos); };

  // Um pixel da arte vale 1,5 px de CSS no celular, 2 na tela larga e 3 nas enormes,
  // sempre arredondado para pixel de verdade da tela.
  function medir(larg, alt) {
    const dpr = window.devicePixelRatio || 1;
    const alvo = larg < 700 ? 1.5 : larg < 1800 ? 2 : 3;
    const lado = Math.max(1, Math.round(alvo * dpr)) / dpr;
    const L = Math.ceil(larg / lado), A = Math.ceil(alt / lado);
    const folgada = prende((L - 260) / 440);
    const arqueiro = Math.round(Math.min(mistura(36, 48, folgada), A * 0.18));
    const peito = Math.round(arqueiro * (1 - PUNHO[1]));
    const solo = A - Math.round(mistura(12, 15, folgada));
    const base = solo - peito;
    const topo = Math.round(prende(A * 0.08, 12, 24));
    const esq = Math.round(mistura(36, 62, folgada));
    const dir = Math.round(mistura(7, 14, folgada));
    m = {
      lado, L, A, solo, base, esq, arqueiro, peito,
      fuste: Math.round(mistura(37, 72, folgada)),
      ux: (L - esq - dir) / PLANO.x,
      uy: (base - topo) / PLANO.y,
    };
    for (const c of [tela, palco]) { c.width = L; c.height = A; }
    tela.style.width = `${L * lado}px`;
    tela.style.height = `${A * lado}px`;
    visor.imageSmoothingEnabled = false;
    ctx.imageSmoothingEnabled = false;
  }

  function preparar() {
    const img = jogo.imagens, topo = img['torre-topo'];
    const flecha = lapidar(img.flecha, Math.round(m.arqueiro * 0.5), { gama: 1, ganho: 1.05, luar: 0 });
    arte = {
      arqueiro: lapidar(img.arqueiro, m.arqueiro, { ganho: 1.2, gama: 0.85, luar: 0.35 }),
      flecha: contornar(flecha, TINTA),
      ponta: [Math.round(flecha.width * 0.97) + 1, Math.round(flecha.height * 0.03) + 1],
      coluna: empilhar(img, m.fuste, Math.ceil(LIMITE.b.max * m.uy) + 2, m.uy),
      topo: lapidar(topo, (m.fuste * 1.16 * topo.height) / topo.width, { gama: 0.95, ganho: 1.08, luar: 0.2 }),
      tocha: fazerClarao(Math.round(m.fuste * 0.36)),
    };
  }

  function montar() {
    const { monstro, alvo } = jogo, img = jogo.imagens;
    const alto = monstro.altura * m.uy;
    const sao = lapidar(img[monstro.arquivo], alto);
    const ferido = lapidar(img[`${monstro.arquivo}-atingido`], alto * monstro.ferido[0]);
    const pes = Math.round(Y(alvo.y) + (1 - monstro.mira[1]) * alto);
    const sx = Math.round(X(alvo.x) - monstro.mira[0] * sao.width);
    let pedra = null;
    if (pes < m.solo - 3) {
      const largura = Math.round(prende(sao.width * 0.6, m.fuste * 0.55, m.fuste * 1.1));
      const pilha = empilhar(img, largura, m.solo - pes, m.uy, { capitel: true });
      pedra = { tela: pilha, x: Math.round(sx + sao.width * monstro.apoio - pilha.width / 2), y: pes, fuste: largura };
    }
    rodada = {
      sao, ferido, branco: silhueta(ferido, '#fff'), pes, sx, pedra,
      fx: Math.round(X(alvo.x) - monstro.ferido[1] * ferido.width),
    };
    rodada.cenario = pintarCenario();
    pintar();
  }

  // As medidas do mundo em unidades do plano, para a conta do tiro.
  function campo() {
    const p = rodada.pedra;
    const lado = p ? (p.tela.width - p.fuste) / 2 : 0;
    return {
      solo: (m.base - m.solo) / m.uy,
      direita: (m.L - m.esq) / m.ux + 1,
      teto: m.base / m.uy + 1,
      pedra: p
        ? { de: (p.x + lado - m.esq) / m.ux, ate: (p.x + p.tela.width - lado - m.esq) / m.ux, topo: (m.base - p.y) / m.uy }
        : { de: Infinity, ate: Infinity, topo: -Infinity },
    };
  }

  /* --- o que não muda durante a rodada --- */

  function pintarCenario() {
    const c = novaTela(m.L, m.A);
    const x = c.getContext('2d');
    const img = jogo.imagens[jogo.monstro.fundo], f = FUNDOS[jogo.monstro.fundo];
    const escala = Math.max(m.L / img.width, m.solo / (img.height * f.chao), (m.A - m.solo) / (img.height * (1 - f.chao)));
    const l = img.width * escala, a = img.height * escala;
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, -(l - m.L) * f.foco, m.solo - a * f.chao, l, a);
    x.imageSmoothingEnabled = false;
    x.fillStyle = f.nevoa;
    x.fillRect(0, 0, m.L, m.A);
    if (f.relva) pintarRelva(x, f.relva);
    pintarPlano(x);
    const { pedra } = rodada;
    if (pedra) x.drawImage(pedra.tela, pedra.x, pedra.y);
    pintarNumeros(x);
    pintarGuias(x);
    desfazerBorda(x, m.L, 0, Math.round(prende(m.A * 0.05, 8, 18)), true);
    desfazerBorda(x, m.L, m.A - 10, 10, false);
    return c;
  }

  function pintarRelva(x, cor) {
    const acaso = sorteDe(7);
    x.fillStyle = cor;
    x.fillRect(0, m.solo, m.L, m.A - m.solo);
    for (let i = 0; i < m.L; i++) {
      const tufo = acaso() < 0.12 ? 2 + Math.floor(acaso() * 3) : Math.floor(acaso() * 2);
      x.fillRect(i, m.solo - tufo, 1, tufo);
    }
  }

  function pintarPlano(x) {
    const x0 = Math.round(X(0)), xf = Math.round(X(PLANO.x)), yf = Math.round(Y(PLANO.y));
    x.fillStyle = 'rgba(243,246,248,.13)';
    for (let v = 5; v <= PLANO.x; v += 5) for (let py = yf; py < m.base; py += 3) x.fillRect(Math.round(X(v)), py, 1, 1);
    for (let v = 5; v <= PLANO.y; v += 5) for (let px = x0; px <= xf; px += 3) x.fillRect(px, Math.round(Y(v)), 1, 1);
    x.fillStyle = 'rgba(243,246,248,.62)';
    x.fillRect(x0, m.base, xf - x0 + 1, 1);
    x.fillRect(x0, yf, 1, m.base - yf);
    for (let v = 1; v <= PLANO.x; v++) {
      const grande = v % 5 === 0;
      x.fillRect(Math.round(X(v)), m.base - (grande ? 2 : 1), 1, grande ? 5 : 3);
    }
    for (let v = 1; v <= PLANO.y; v++) {
      const grande = v % 5 === 0;
      x.fillRect(x0 - (grande ? 2 : 1), Math.round(Y(v)), grande ? 5 : 3, 1);
    }
  }

  // Os números do eixo; os do monstro saem em ouro e tiram do caminho os vizinhos.
  function pintarNumeros(x) {
    const { alvo } = jogo;
    const margem = Math.round(X(0) - arte.topo.width / 2 - 4);
    const embaixo = m.base + 4;
    for (const v of [5, 10, 15, 20]) {
      if (Math.abs(v - alvo.x) > 2.5) escreverNumero(x, String(v), X(v), embaixo, PRATA);
    }
    for (const v of [0, 5, 10]) {
      if (Math.abs(v - alvo.y) > 1.2) escreverNumero(x, String(v), margem, Y(v) - 3, PRATA, 1);
    }
    escreverNumero(x, String(alvo.x), X(alvo.x), embaixo, OURO);
    escreverNumero(x, String(alvo.y), margem, Y(alvo.y) - 3, OURO, 1);
  }

  function pintarGuias(x) {
    const ax = Math.round(X(jogo.alvo.x)), ay = Math.round(Y(jogo.alvo.y));
    x.fillStyle = 'rgba(255,212,138,.55)';
    for (let px = Math.round(X(0)); px < ax; px += 4) x.fillRect(px, ay, 2, 1);
    for (let py = ay; py < m.base; py += 4) x.fillRect(ax, py, 1, 2);
  }

  /* --- o que se mexe --- */

  function desenhar() {
    if (!rodada) return;
    ctx.clearRect(0, 0, m.L, m.A);
    ctx.drawImage(rodada.cenario, 0, 0);
    desenharRastro();
    jogo.cravadas.filter((c) => c.onde !== 'monstro').forEach(desenharCravada);
    if (jogo.voo && jogo.voo.onde !== 'monstro') desenharVoo();
    desenharMonstro();
    jogo.cravadas.filter((c) => c.onde === 'monstro').forEach(desenharCravada);
    if (jogo.voo && jogo.voo.onde === 'monstro') desenharVoo();
    desenharMarca();
    desenharMedida();
    desenharTorre();
    desenharArqueiro();
    desenharPrevia();
    desenharFaiscas();
    if (jogo.fase === 'fim') {
      ctx.fillStyle = 'rgba(2,4,10,.52)';
      ctx.fillRect(0, 0, m.L, m.A);
    }
    recortar();
  }

  function desenharTorre() {
    const { coluna, topo } = arte;
    const crista = Math.round(m.solo - jogo.vista.b * m.uy);
    const cx = Math.round(X(0)), alto = m.solo - crista;
    if (alto > 0) {
      const l = coluna.width;
      ctx.drawImage(coluna, 0, coluna.height - alto, l, alto, cx - Math.round(l / 2), crista, l, alto);
    }
    const tx = cx - Math.round(topo.width / 2), ty = crista - Math.round(topo.height * CRISTA);
    const visivel = Math.min(topo.height, m.solo - ty);
    if (visivel > 0) ctx.drawImage(topo, 0, 0, topo.width, visivel, tx, ty, topo.width, visivel);
    TOCHAS.forEach((chama, i) => tremular(topo, chama, tx, ty, i * 4, true));
  }

  // Redesenha a chama um pouco mais alta e torta a cada batida; a chama parada continua por baixo.
  function tremular(sprite, [fx, fy, fl, fa], x, y, fase, comLuz) {
    const k = tempo.tique + fase;
    const sx = Math.round(fx * sprite.width), sy = Math.round(fy * sprite.height);
    const l = Math.round(fl * sprite.width), a = Math.round(fa * sprite.height);
    const sobe = SOPRO[k % SOPRO.length];
    ctx.drawImage(sprite, sx, sy, l, a, x + sx + VENTO[k % VENTO.length], y + sy - sobe, l, a + sobe);
    if (!comLuz) return;
    const r = arte.tocha.width / 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 + sobe * 0.15;
    ctx.drawImage(arte.tocha, Math.round(x + sx + l / 2 - r), Math.round(y + sy + a * 0.6 - r));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // As pernas ficam; tronco, braços e arco giram em volta da mão que puxa a corda.
  function desenharArqueiro() {
    const s = arte.arqueiro;
    const px = Math.round(s.width * PUNHO[0]), py = Math.round(s.height * PUNHO[1]);
    const cintura = Math.round(s.height * 0.6);
    const x = Math.round(X(0)), y = Math.round(Y(jogo.vista.b));
    ctx.drawImage(s, 0, cintura, s.width, s.height - cintura, x - px, y - py + cintura, s.width, s.height - cintura);
    const largura = jogo.voo ? Math.round(s.width * 0.82) : s.width; // a ponta da flecha saiu do arco
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-giroDoCorpo(jogo.vista.a));
    ctx.drawImage(s, 0, 0, largura, cintura + 2, -px, -py, largura, cintura + 2);
    ctx.restore();
  }

  function inicioDaFlecha(a) {
    return (arte.arqueiro.width * (1 - PUNHO[0]) * Math.cos(giroDoCorpo(a))) / m.ux;
  }

  function desenharMonstro() {
    const r = rodada;
    if (jogo.ferido) {
      ctx.drawImage(susto.branco ? r.branco : r.ferido, r.fx, r.pes - r.ferido.height);
      return;
    }
    const s = r.sao, y = r.pes - s.height;
    const folego = reduzir ? 0 : Math.round((Math.sin((tempo.tique / RITMO) * 2.4) + 1) * (m.uy > 18 ? 0.75 : 0.5));
    const corte = Math.round(s.height * 0.55);
    ctx.drawImage(s, 0, corte, s.width, s.height - corte, r.sx, y + corte, s.width, s.height - corte);
    ctx.drawImage(s, 0, 0, s.width, corte, r.sx, y + folego, s.width, corte);
    if (jogo.monstro.chama) tremular(s, jogo.monstro.chama, r.sx, y + folego, 2, false);
  }

  // A mira no peito do monstro: quatro braços curtos que respiram junto com a cena.
  function desenharMarca() {
    if (jogo.ferido || !['mirando', 'voando'].includes(jogo.fase)) return;
    const x = Math.round(X(jogo.alvo.x)), y = Math.round(Y(jogo.alvo.y));
    const vao = tempo.tique % 12 < 8 ? 2 : 3;
    const bracos = [[-vao - 3, 0, 3, 1], [vao + 1, 0, 3, 1], [0, -vao - 3, 1, 3], [0, vao + 1, 1, 3], [0, 0, 1, 1]];
    ctx.fillStyle = TINTA;
    bracos.forEach(([dx, dy, l, a]) => ctx.fillRect(x + dx - 1, y + dy - 1, l + 2, a + 2));
    ctx.fillStyle = OURO;
    bracos.forEach(([dx, dy, l, a]) => ctx.fillRect(x + dx, y + dy, l, a));
  }

  function pontilhar({ a, b }, de, ate, espaco, tamanho, alfa) {
    const passo = espaco / Math.hypot(m.ux, a * m.uy);
    for (let x = de; x < ate; x += passo) {
      ctx.globalAlpha = alfa((x - de) / Math.max(0.001, ate - de));
      ctx.fillRect(Math.round(X(x)), Math.round(Y(a * x + b)), tamanho, tamanho);
    }
    ctx.globalAlpha = 1;
  }

  function desenharPrevia() {
    if (jogo.fase !== 'mirando') return;
    const { vista } = jogo;
    const de = inicioDaFlecha(vista.a) + 0.2;
    const passo = 7 / Math.hypot(m.ux, vista.a * m.uy);
    const andar = reduzir ? 0 : ((tempo.tique % 4) / 4) * passo;
    ctx.fillStyle = '#f3f6f8';
    pontilhar(vista, de + andar, MOSTRA, 7, 2, (p) => 1 - p * p * 0.85);
    if (jogo.mexendo === 'a') desenharDegraus(de);
  }

  // Os degraus da inclinação: a cada 1 para a direita, a reta sobe a.
  function desenharDegraus(de) {
    const { a, b } = jogo.vista;
    ctx.fillStyle = 'rgba(255,212,138,.6)';
    for (let x = Math.ceil(de); x < MOSTRA - 1; x++) {
      const y0 = Math.round(Y(a * x + b)), y1 = Math.round(Y(a * (x + 1) + b));
      ctx.fillRect(Math.round(X(x)), y0, Math.round(m.ux) + 1, 1);
      ctx.fillRect(Math.round(X(x + 1)), Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1);
    }
  }

  function desenharRastro() {
    const r = jogo.rastro;
    if (!r) return;
    ctx.fillStyle = '#f3f6f8';
    pontilhar(r, r.de, r.ate ?? r.x, 5, 1, () => (jogo.voo ? 0.5 : 0.3));
  }

  function desenharVoo() {
    const v = jogo.voo;
    const ang = angulo(v.a);
    const px = X(v.x), py = Y(v.a * v.x + v.b);
    desenharFlecha(px, py, ang);
    if (!reduzir) solta(px - Math.cos(ang) * 10, py + Math.sin(ang) * 10, RISCO, { vida: 0.22, lenta: false });
  }

  function desenharCravada(c) {
    const idade = gsap.ticker.time - c.desde;
    const treme = reduzir ? 0 : Math.sin(idade * 70) * Math.exp(-idade * 9) * 0.16;
    desenharFlecha(X(c.x), Y(c.y), angulo(c.a) + treme, c.onde === 'chao' ? 0.3 : 0.36);
  }

  function desenharFlecha(px, py, ang, enterrada = 0) {
    const s = arte.flecha, comp = Math.hypot(s.width, s.height);
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(-ang);
    if (enterrada) {
      ctx.beginPath();
      ctx.rect(-comp * 1.2, -comp, comp * 1.2, comp * 2); // só o que ficou para fora
      ctx.clip();
      ctx.translate(comp * enterrada * 0.8, 0);
    }
    ctx.rotate(Math.PI / 4); // o desenho original aponta 45° para cima
    ctx.drawImage(s, -arte.ponta[0], -arte.ponta[1]);
    ctx.restore();
  }

  // Depois do erro, um traço em ouro mede de quanto a flecha passou: o mesmo número da mensagem.
  function desenharMedida() {
    const md = jogo.medida;
    if (!md || jogo.fase !== 'mirando') return;
    const ax = jogo.alvo.x;
    const x = Math.round(X(ax));
    const y0 = Math.round(Y(jogo.alvo.y));
    const y1 = Math.round(prende(Y(md.a * ax + md.b), 4, m.solo));
    const de = Math.min(y0, y1), ate = Math.max(y0, y1);
    ctx.fillStyle = TINTA;
    ctx.fillRect(x - 1, de - 1, 3, ate - de + 3);
    ctx.fillStyle = OURO;
    for (let y = de; y <= ate; y += 3) ctx.fillRect(x, y, 1, 2);
    ctx.fillRect(x - 2, y1, 5, 1);
    const texto = numero(Math.round(Math.abs(md.a * ax + md.b - jogo.alvo.y) * 10) / 10);
    escreverNumero(ctx, texto, x + 5, Math.round((de + ate) / 2) - 3, OURO, 0);
  }

  /* --- faíscas, brasas e poeira de luar --- */

  function solta(x, y, cores, { vx = 0, vy = 0, peso = 0, vida = 1, tam = 1, lenta = true } = {}) {
    faiscas.push({ x, y, vx, vy, peso, vida, idade: 0, tam, lenta, cor: sortear(cores), balanco: Math.random() * 6 });
  }

  function estourar(x, y, quantas, cores, jeito = {}) {
    const { forca = 60, rumo = -Math.PI / 2, abre = Math.PI * 2, peso = 140, vida = 0.9 } = jeito;
    if (reduzir) return;
    for (let i = 0; i < quantas; i++) {
      const ang = rumo + (Math.random() - 0.5) * abre;
      const v = forca * (0.35 + Math.random() * 0.9);
      solta(x, y, cores, {
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v,
        peso,
        vida: vida * (0.6 + Math.random() * 0.7),
        tam: Math.random() < 0.35 ? 2 : 1,
        lenta: false,
      });
    }
  }

  // A cada batida: brasa das tochas, poeira de luar no ar e, no mago e no rei, fagulha do cajado.
  function ambiente() {
    const crista = m.solo - jogo.vista.b * m.uy;
    const tx = X(0) - arte.topo.width / 2, ty = crista - arte.topo.height * CRISTA;
    if (Math.random() < 0.45) {
      const [fx, fy, fl] = sortear(TOCHAS);
      const x = tx + (fx + fl * Math.random()) * arte.topo.width;
      solta(x, ty + fy * arte.topo.height, BRASAS, {
        vx: (Math.random() - 0.5) * 8,
        vy: -10 - Math.random() * 16,
        peso: -3,
        vida: 1 + Math.random() * 1.4,
      });
    }
    if (Math.random() < 0.28) {
      const cor = FUNDOS[jogo.monstro.fundo].poeira;
      solta(Math.random() * m.L, m.A * (0.25 + Math.random() * 0.65), [cor], {
        vx: 3 + Math.random() * 4,
        vy: -2 - Math.random() * 3,
        vida: 2 + Math.random() * 1.5,
      });
    }
    if (jogo.monstro.chama && !jogo.ferido && Math.random() < 0.3) {
      const [fx, fy, fl] = jogo.monstro.chama, s = rodada.sao;
      const x = rodada.sx + (fx + fl / 2) * s.width, y = rodada.pes - s.height + fy * s.height;
      solta(x, y, jogo.monstro.cores, {
        vx: (Math.random() - 0.5) * 6,
        vy: -12 - Math.random() * 10,
        peso: -2,
        vida: 0.9 + Math.random(),
      });
    }
  }

  function moverFaiscas(dt) {
    for (let i = faiscas.length - 1; i >= 0; i--) {
      const f = faiscas[i];
      f.idade += dt;
      if (f.idade >= f.vida) { faiscas.splice(i, 1); continue; }
      f.vy += f.peso * dt;
      f.vx *= 1 - dt * 1.2;
      f.x += (f.vx + (f.lenta ? Math.sin(f.idade * 3 + f.balanco) * 4 : 0)) * dt;
      f.y += f.vy * dt;
    }
  }

  function desenharFaiscas() {
    faiscas.forEach((f) => {
      const p = f.idade / f.vida;
      ctx.globalAlpha = f.lenta ? Math.min(1, p * 5, (1 - p) * 2.5) : 1 - p ** 3;
      ctx.fillStyle = f.cor;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.tam, f.tam);
    });
    ctx.globalAlpha = 1;
  }

  /* --- da cena para a tela: inteira, tremendo ou em faixas --- */

  function recortar() {
    visor.clearRect(0, 0, m.L, m.A);
    if (tiras.every((t) => t.x === 0)) {
      visor.drawImage(palco, 0, 0);
      if (tremor.forca > 0.4) {
        const f = tremor.forca;
        visor.drawImage(palco, Math.round((Math.random() - 0.5) * 2 * f), Math.round((Math.random() - 0.5) * 2 * f));
      }
      return;
    }
    tiras.forEach((t, i) => {
      const y = Math.round((i * m.A) / TIRAS), a = Math.round(((i + 1) * m.A) / TIRAS) - y;
      visor.drawImage(palco, 0, y, m.L, a, Math.round(t.x * m.L * 1.02), y, m.L, a);
    });
  }

  function seguirMira(dt) {
    if (gsap.isTweening(jogo.vista)) return true;
    const k = reduzir ? 1 : 1 - Math.exp(-dt * 14);
    let mexeu = false;
    for (const c of ['a', 'b']) {
      const falta = jogo.mira[c] - jogo.vista[c];
      if (!falta) continue;
      jogo.vista[c] = Math.abs(falta) < 0.003 ? jogo.mira[c] : jogo.vista[c] + falta * k;
      mexeu = true;
    }
    return mexeu;
  }

  function passo(t, ms) {
    if (!m || !rodada) return;
    const dt = Math.min(ms / 1000, 0.05);
    const mexeu = seguirMira(dt);
    moverFaiscas(dt);
    const tique = Math.floor(t * RITMO);
    const batida = tique !== ultimoTique;
    if (batida) {
      ultimoTique = tique;
      tempo.tique = tique;
      ambiente();
    }
    const agitada = mexeu || t < acordadaAte || faiscas.some((f) => !f.lenta);
    if (batida || agitada) desenhar();
  }

  function pintar() {
    if (!m || !rodada) return;
    if (ligada) { acordar(0.1); return; }
    cancelAnimationFrame(pedido);
    pedido = requestAnimationFrame(() => { seguirMira(1); desenhar(); });
  }

  /* --- momentos do jogo --- */

  async function voar(mira, tiro) {
    const de = inicioDaFlecha(mira.a);
    jogo.voo = { ...mira, x: de, de, onde: tiro.onde };
    jogo.rastro = jogo.voo;
    const dx = (tiro.x - de) * m.ux, dy = (tiro.x - de) * mira.a * m.uy;
    acordar(2);
    await animar(jogo.voo, { x: tiro.x, duration: prende(Math.hypot(dx, dy) / (m.L * 1.25), 0.3, 1), ease: 'none' });
    jogo.voo = null;
    jogo.rastro = { ...mira, de, ate: tiro.x };
    const px = X(tiro.x), py = Y(tiro.y);
    if (tiro.onde !== 'fora') {
      jogo.cravadas.push({ x: tiro.x, y: tiro.y, a: mira.a, onde: tiro.onde, desde: gsap.ticker.time });
    }
    if (tiro.onde === 'chao') estourar(px, m.solo, 10, TERRA, { forca: 34, abre: 1.6, peso: 120, vida: 0.7 });
    if (tiro.onde === 'pedra') estourar(px, py, 8, LASCAS, { forca: 40, rumo: Math.PI, abre: 2, peso: 160, vida: 0.6 });
    acordar(1);
    pintar();
  }

  async function ferir() {
    jogo.ferido = true;
    susto.branco = 1;
    estourar(X(jogo.alvo.x), Y(jogo.alvo.y), 28, jogo.monstro.cores, { forca: 80, peso: 170, vida: 1 });
    acordar(2.5);
    pintar();
    if (!reduzir) await animar(pausa, { t: '+=1', duration: 0.09 });
    susto.branco = 0;
    tremor.forca = reduzir ? 0 : 4;
    animar(tremor, { forca: 0, duration: 0.45, ease: 'power2.out' });
    pintar();
  }

  function sair() {
    acordar(1.6);
    return animar(tiras, { x: (i, t) => -t.lado, duration: 0.6, ease: 'power3.in', stagger: { each: 0.055, from: 'end' } });
  }

  async function entrar({ montando = false } = {}) {
    tiras.forEach((t) => { t.x = reduzir ? 0 : t.lado; });
    acordar(2.4);
    if (montando && !reduzir) {
      jogo.vista.a = 0;
      jogo.vista.b = 0;
      animar(jogo.vista, { a: jogo.mira.a, b: jogo.mira.b, duration: 1.8, delay: 0.35, ease: 'expo.out' });
    }
    pintar();
    await animar(tiras, { x: 0, duration: 1.15, ease: 'expo.out', stagger: 0.055 });
  }

  // Pausa entre um momento e outro. Na versão parada é só um relógio: não pede quadro à tela.
  const relogios = new Set();
  function esperar(segundos) {
    if (!reduzir) return gsap.to(pausa, { t: '+=1', duration: segundos });
    return new Promise((pronto) => {
      const id = setTimeout(() => { relogios.delete(id); pronto(); }, segundos * 1000);
      relogios.add(id);
    });
  }

  /* --- ponteiro --- */

  function paraPlano(cssX, cssY) {
    return { x: (cssX / m.lado - m.esq) / m.ux, y: (m.base - cssY / m.lado) / m.uy };
  }

  // Perto da torre é a torre que se arrasta: a largura dela ou 30 px, o que for maior.
  function naTorre(cssX) {
    const meia = Math.max(arte ? arte.topo.width / 2 : 0, 30 / m.lado);
    return Math.abs(cssX / m.lado - X(0)) <= meia;
  }

  function ligar() {
    if (ligada || reduzir) return;
    ligada = true;
    gsap.ticker.add(passo);
  }

  function desligar() {
    if (!ligada) return;
    ligada = false;
    gsap.ticker.remove(passo);
  }

  function destruir() {
    desligar();
    cancelAnimationFrame(pedido);
    relogios.forEach(clearTimeout);
    gsap.killTweensOf([...tiras, tremor, pausa, jogo.vista]);
    if (jogo.voo) gsap.killTweensOf(jogo.voo);
  }

  return {
    medir, preparar, montar, campo, voar, ferir, sair, entrar, esperar, pintar, acordar,
    paraPlano, naTorre, angulo, ligar, desligar, destruir,
    get medida() { return m; },
    get pronta() { return !!arte; },
  };
}

// Na versão parada não existe tween (no GSAP até um de duração zero acorda o relógio):
// cada objeto recebe o valor final na hora.
const DO_TWEEN = new Set(['duration', 'delay', 'ease', 'stagger', 'overwrite', 'onComplete']);
function chegarJa(alvo, vars) {
  const lista = Array.isArray(alvo) ? alvo : [alvo];
  lista.forEach((obj, i) => {
    for (const [chave, valor] of Object.entries(vars)) {
      if (!DO_TWEEN.has(chave)) obj[chave] = typeof valor === 'function' ? valor(i, obj) : valor;
    }
  });
  return Promise.resolve();
}

function sorteDe(semente) {
  let s = semente;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/* ---------- Texto em faixas ---------- */

// A troca de texto do site em miniatura: cópias cortadas em tiras que entram por lados alternados.
// O leitor de tela ouve só a cópia escondida, uma vez. Frase que se lê chega de perto e rápido;
// título chega de fora a fora, como no resto do site.
const FRASE = { tiras: 4, duracao: 0.6, desloca: 24, ease: 'power4.out' };
const TITULO = { tiras: 7, duracao: 1.15, desloca: 108, ease: 'expo.out' };

function escrever(el, texto, { reduzir, falado = texto, jeito = FRASE } = {}) {
  gsap.killTweensOf(el.querySelectorAll('.arco__tira'));
  el.classList.remove('arco__inteiro');
  const alto = 100 / jeito.tiras;
  const copias = Array.from({ length: jeito.tiras }, (_, i) => {
    const cima = i ? (i * alto).toFixed(2) : -40;
    const baixo = i < jeito.tiras - 1 ? (100 - (i + 1) * alto - 0.5).toFixed(2) : -40;
    return `<span class="arco__tira" style="clip-path:inset(${cima}% -6% ${baixo}% -6%)">${texto}</span>`;
  });
  const escondido = `<span class="arco__sr">${falado}</span>`;
  el.innerHTML = `${escondido}<span class="arco__tiras" aria-hidden="true">${copias.join('')}</span>`;
  if (reduzir) { el.classList.add('arco__inteiro'); return; }
  gsap.fromTo(el.querySelectorAll('.arco__tira'), { xPercent: (i) => (i % 2 ? jeito.desloca : -jeito.desloca) }, {
    xPercent: 0, duration: jeito.duracao, ease: jeito.ease, stagger: 0.045,
    onComplete: () => el.classList.add('arco__inteiro'),
  });
}

function apagar(el, { reduzir }) {
  const tiras = el.querySelectorAll('.arco__tira');
  el.classList.remove('arco__inteiro');
  if (reduzir || !tiras.length) { el.innerHTML = ''; return; }
  gsap.to(tiras, {
    xPercent: (i) => (i % 2 ? -108 : 108), duration: 0.6, ease: 'power3.in', stagger: { each: 0.045, from: 'end' },
    onComplete: () => { el.innerHTML = ''; },
  });
}

/* ---------- Pegadores dos controles, desenhados pixel a pixel ---------- */

// Cada letra é uma cor; ponto é vazio. Vira um SVG com um quadrado por pixel, um pouco maior
// que 1 para não abrir fresta entre vizinhos quando o desenho escala.
function pixelSvg(desenho, cores) {
  const linhas = desenho.trim().split('\n').map((l) => l.trim());
  let pixels = '';
  linhas.forEach((linha, y) => {
    [...linha].forEach((c, x) => {
      if (cores[c]) pixels += `<rect x='${x}' y='${y}' width='1.02' height='1.02' fill='${cores[c]}'/>`;
    });
  });
  const caixa = `0 0 ${linhas[0].length} ${linhas.length}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${caixa}' shape-rendering='crispEdges'>${pixels}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const PONTA = pixelSvg(`
  ...........
  ...BB......
  ...BWWB....
  ....BWWWB..
  mmmmBWWWWWB
  ccccBGGGGGB
  ....BGGGB..
  ...BGGB....
  ...BB......
  ...........
`, { B: '#05070d', W: '#f3f6f8', G: '#9aa6b2', m: '#a8743a', c: '#5e3a18' });

const PEDRA = pixelSvg(`
  .BBBBBBBBBBBB.
  BLLLLLLLLLLLLB
  BLMMMMMMMMMMDB
  BLMMMMMDMMMMDB
  BLMMMMMMDMMMDB
  BLMMMMMMMMMMDB
  BLMMMMMMMMMMDB
  BDDDDDDDDDDDDB
  .BBBBBBBBBBBB.
`, { B: '#0a0914', L: '#8f89c2', M: '#55507f', D: '#2c2849' });

/* ---------- Marcação ---------- */

const termo = (k) => `<span class="arco__termo arco__termo--${k}"></span>`;
const campo = (nome, rotulo) => `
        <label class="arco__campo arco__campo--${nome}">
          <span class="arco__rotulo"><span class="arco__letra">${nome}:</span> ${rotulo}</span>
          <span class="arco__valor" aria-hidden="true"></span>
          <input type="range" name="${nome}" min="${LIMITE[nome].min}" max="${LIMITE[nome].max}"
            step="${LIMITE[nome].passo}" value="${LIMITE[nome].inicio}">
        </label>`;

const MARCACAO = `
  <div class="arco__cena">
    <canvas class="arco__tela" role="img" aria-label="Cena do jogo, carregando"></canvas>
    <ol class="arco__lista" aria-hidden="true">${MONSTROS.map((m) => `<li>${m.titulo}</li>`).join('')}</ol>
    <p class="arco__vitoria" aria-hidden="true"></p>
  </div>
  <div class="arco__mesa">
    <div class="arco__leitura">
      <p class="arco__conta"><span>y = </span>${['a', 'x', 'b'].map(termo).join('')}</p>
      <p class="arco__fala" aria-live="polite"></p>
    </div>
    <div class="arco__painel">
      <div class="arco__controles">
        ${campo('a', 'inclinação')}
        ${campo('b', 'altura da torre')}
        <button type="button" class="arco__botao arco__atirar">Atirar</button>
      </div>
      <div class="arco__acoes">
        <button type="button" class="arco__botao arco__denovo">Jogar de novo</button>
        <a class="arco__original" href="${ORIGINAL}" target="_blank" rel="noopener">Ver o código do jogo original</a>
      </div>
    </div>
  </div>`;

/* ---------- O jogo ---------- */

export function criarArco(container, { reduzir = false, aoSoar = () => {} } = {}) {
  const raiz = document.createElement('div');
  raiz.className = reduzir ? 'arco arco--parado' : 'arco';
  raiz.innerHTML = MARCACAO;
  raiz.style.setProperty('--arco-ponta', PONTA);
  raiz.style.setProperty('--arco-pedra', PEDRA);
  container.append(raiz);

  const $ = (s) => raiz.querySelector(s);
  const cenaEl = $('.arco__cena'), tela = $('.arco__tela'), fala = $('.arco__fala'), vitoria = $('.arco__vitoria');
  const campos = { a: $('[name=a]'), b: $('[name=b]') };
  const valores = { a: $('.arco__campo--a .arco__valor'), b: $('.arco__campo--b .arco__valor') };
  const termos = { a: $('.arco__termo--a'), meio: $('.arco__termo--x'), b: $('.arco__termo--b') };
  const atirarBotao = $('.arco__atirar'), deNovo = $('.arco__denovo'), controles = $('.arco__controles');
  const nomes = [...raiz.querySelectorAll('.arco__lista li')];

  const jogo = {
    fase: 'carregando', rodada: 0, flechas: 0, monstro: MONSTROS[0], alvo: null, imagens: {},
    mira: { a: LIMITE.a.inicio, b: LIMITE.b.inicio }, vista: { a: LIMITE.a.inicio, b: LIMITE.b.inicio },
    voo: null, rastro: null, cravadas: [], medida: null, ferido: false, mexendo: null,
  };
  const cena = criarCena(tela, jogo, { reduzir });
  const sinal = new AbortController();
  const ouvir = (el, tipo, f) => el.addEventListener(tipo, f, { signal: sinal.signal });
  let vivo = true, pronto = false, visto = false, estreou = false, arrasto = null, espera = 0, calma = 0;

  const falar = (texto, falado) => escrever(fala, texto, { reduzir, falado });

  /* --- controles --- */

  function mostrarConta() {
    const partes = conta(jogo.mira.a, jogo.mira.b);
    termos.a.textContent = partes.a;
    termos.meio.textContent = partes.meio;
    termos.b.textContent = partes.b;
  }

  function pintarControle(chave) {
    const campo = campos[chave], v = jogo.mira[chave], { min, max } = LIMITE[chave];
    const p = (v - min) / (max - min), zero = chave === 'a' ? 0.5 : 0;
    campo.style.setProperty('--de', Math.min(p, zero));
    campo.style.setProperty('--ate', Math.max(p, zero));
    campo.setAttribute('aria-valuetext', numero(v));
    valores[chave].textContent = numero(v);
    if (chave === 'a') campo.style.setProperty('--giro', `${-cena.angulo(v)}rad`);
  }

  function mexer(chave, valor, { destacar = true } = {}) {
    // Quem mexe durante a entrada manda: a torre para de se montar sozinha.
    if (gsap.isTweening(jogo.vista)) gsap.killTweensOf(jogo.vista);
    const { min, max, passo } = LIMITE[chave];
    const v = Number(prende(Math.round(valor / passo) * passo, min, max).toFixed(2));
    if (String(v) !== campos[chave].value) campos[chave].value = String(v);
    if (v !== jogo.mira[chave]) {
      jogo.mira[chave] = v;
      jogo.medida = null;
      pintarControle(chave);
      mostrarConta();
    }
    if (destacar) {
      jogo.mexendo = chave;
      raiz.dataset.mexendo = chave;
      clearTimeout(calma);
      calma = setTimeout(acalmar, 1400);
    }
    cena.acordar(0.8);
    cena.pintar();
  }

  // O destaque da equação e os degraus da inclinação somem pouco depois da última mexida.
  function acalmar() {
    jogo.mexendo = null;
    delete raiz.dataset.mexendo;
    cena.pintar();
  }

  function travar() {
    atirarBotao.setAttribute('aria-disabled', String(jogo.fase !== 'mirando'));
  }

  /* --- rodadas --- */

  const guardar = (lista) => Promise.all(lista.map(async (n) => { jogo.imagens[n] = await buscar(n); }));
  const desenhosDa = (monstro) => [monstro.arquivo, `${monstro.arquivo}-atingido`, monstro.fundo];

  async function carregar() {
    try {
      await guardar([...PECAS, ...desenhosDa(MONSTROS[0])]);
    } catch {
      falar('O desenho do jogo não carregou. Recarregue a página para tentar de novo.');
      return;
    }
    if (!vivo) return;
    pronto = true;
    if (cena.medida) cena.preparar();
    guardar(MONSTROS.slice(1).flatMap(desenhosDa)).catch(() => {});
    estrear();
  }

  function estrear() {
    if (estreou || !pronto || !cena.medida || (!visto && !reduzir)) return;
    estreou = true;
    entrarRodada(0, { montando: true });
  }

  async function entrarRodada(n, { montando = false } = {}) {
    const monstro = MONSTROS[n];
    try {
      await guardar(desenhosDa(monstro));
    } catch {
      falar('O próximo monstro não carregou. Recarregue a página para continuar.');
      return;
    }
    if (!vivo) return;
    Object.assign(jogo, {
      rodada: n, monstro, alvo: sortearAlvo(monstro, jogo.mira),
      ferido: false, voo: null, rastro: null, medida: null, cravadas: [],
    });
    cena.montar();
    nomes.forEach((li, i) => {
      li.classList.toggle('arco__agora', i === n);
      li.classList.toggle('arco__caiu', i < n);
    });
    tela.setAttribute('aria-label', `${monstro.titulo} em x ${jogo.alvo.x}, y ${jogo.alvo.y}`);
    falar(monstro.chegada(jogo.alvo.x, jogo.alvo.y));
    jogo.fase = 'mirando';
    travar();
    await cena.entrar({ montando });
  }

  async function atirar() {
    if (jogo.fase !== 'mirando') return;
    jogo.fase = 'voando';
    jogo.flechas += 1;
    jogo.medida = null;
    travar();
    const mira = { ...jogo.mira };
    const tiro = julgarTiro(mira, jogo.alvo, folgaDe(jogo.monstro), cena.campo());
    aoSoar('flecha');
    await cena.voar(mira, tiro);
    if (!vivo) return;
    if (tiro.onde === 'monstro') {
      acertar(mira);
      return;
    }
    aoSoar('erro');
    jogo.medida = tiro.onde === 'chao' && tiro.x < jogo.alvo.x ? null : mira;
    falar(explicarErro(tiro, jogo.monstro, jogo.alvo, mira));
    jogo.fase = 'mirando';
    travar();
    cena.pintar();
  }

  async function acertar(mira) {
    jogo.fase = 'trocando';
    aoSoar('acerto');
    nomes[jogo.rodada].classList.add('arco__caiu');
    falar(`Acertou o ${jogo.monstro.nome}. ${calculo(mira, jogo.alvo.x)}.`);
    await cena.ferir();
    await cena.esperar(1.25);
    if (!vivo) return;
    if (jogo.rodada === MONSTROS.length - 1) {
      terminar();
      return;
    }
    await cena.sair();
    await entrarRodada(jogo.rodada + 1);
  }

  function terminar() {
    jogo.fase = 'fim';
    raiz.classList.add('arco--fim');
    const total = jogo.flechas === MONSTROS.length
      ? `${jogo.flechas} flechas para ${MONSTROS.length} monstros. Nenhuma foi à toa.`
      : `${jogo.flechas} flechas para ${MONSTROS.length} monstros.`;
    escrever(vitoria, 'Passou em matemática.', { reduzir, jeito: TITULO });
    falar(total, `Passou em matemática. ${total}`);
    tela.setAttribute('aria-label', 'Os quatro monstros caíram. Fim do jogo.');
    if (controles.contains(document.activeElement)) deNovo.focus({ preventScroll: true });
    cena.pintar();
  }

  async function recomecar() {
    if (jogo.fase !== 'fim') return;
    jogo.fase = 'trocando';
    jogo.flechas = 0;
    const tinhaFoco = deNovo === document.activeElement;
    raiz.classList.remove('arco--fim');
    if (tinhaFoco) atirarBotao.focus({ preventScroll: true });
    apagar(vitoria, { reduzir });
    travar();
    await cena.sair();
    await entrarRodada(0);
  }

  /* --- arrastar na cena --- */

  function aplicar(e) {
    const p = cena.paraPlano(e.offsetX, e.offsetY);
    if (arrasto.alca === 'b') mexer('b', p.y + arrasto.folga);
    else mexer('a', (p.y - jogo.mira.b) / Math.max(p.x, 1.5));
  }

  function pegar(e) {
    if (!estreou || jogo.fase === 'fim' || !e.isPrimary) return;
    const alca = cena.naTorre(e.offsetX) ? 'b' : 'a';
    const p = cena.paraPlano(e.offsetX, e.offsetY);
    const pertoDoArco = Math.abs(p.y - jogo.mira.b) < 1.6;
    arrasto = {
      id: e.pointerId, alca, toque: e.pointerType !== 'mouse', moveu: false, antes: { ...jogo.mira },
      folga: alca === 'b' && pertoDoArco ? jogo.mira.b - p.y : 0,
    };
    cenaEl.dataset.alca = alca;
    // No toque nada muda até a pessoa mostrar que não está rolando a página.
    if (arrasto.toque) return;
    tela.setPointerCapture(e.pointerId);
    cenaEl.classList.add('arco--arrastando');
    aplicar(e);
  }

  function seguir(e) {
    if (!arrasto) {
      if (e.pointerType === 'mouse' && cena.medida) cenaEl.dataset.alca = cena.naTorre(e.offsetX) ? 'b' : 'a';
      return;
    }
    if (e.pointerId !== arrasto.id) return;
    arrasto.moveu = true;
    aplicar(e);
  }

  function soltar(e) {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    if (arrasto.toque && !arrasto.moveu) aplicar(e); // toque rápido: mira onde tocou
    arrasto = null;
    cenaEl.classList.remove('arco--arrastando');
  }

  function desistir(e) {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    if (arrasto.toque && arrasto.moveu) {
      mexer('a', arrasto.antes.a, { destacar: false });
      mexer('b', arrasto.antes.b, { destacar: false });
    }
    arrasto = null;
    cenaEl.classList.remove('arco--arrastando');
  }

  /* --- ligações --- */

  for (const chave of ['a', 'b']) {
    const campo = campos[chave];
    let antesDoDedo = null;
    ouvir(campo, 'input', () => mexer(chave, campo.valueAsNumber));
    ouvir(campo, 'keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) atirar();
    });
    // O dedo que só passou pelo controle rolando a página não muda o valor: o navegador
    // pula o pegador para o toque antes de saber que era rolagem, e aqui ele volta.
    ouvir(campo, 'pointerdown', (e) => { antesDoDedo = e.pointerType === 'mouse' ? null : jogo.mira[chave]; });
    ouvir(campo, 'pointerup', () => { antesDoDedo = null; });
    ouvir(campo, 'pointercancel', () => {
      if (antesDoDedo !== null) mexer(chave, antesDoDedo, { destacar: false });
      antesDoDedo = null;
    });
    pintarControle(chave);
  }
  mostrarConta();
  travar();
  falar('Montando a torre.');
  ouvir(atirarBotao, 'click', atirar);
  ouvir(deNovo, 'click', recomecar);
  ouvir(tela, 'pointerdown', pegar);
  ouvir(tela, 'pointermove', seguir);
  ouvir(tela, 'pointerup', soltar);
  ouvir(tela, 'pointercancel', desistir);
  ouvir(tela, 'pointerleave', (e) => { if (!arrasto && e.pointerType === 'mouse') delete cenaEl.dataset.alca; });

  function refazer(largura, altura) {
    cena.medir(largura, altura);
    if (pronto) cena.preparar();
    if (jogo.alvo) cena.montar();
    pintarControle('a');
    estrear();
  }
  const regua = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    if (!width || !height) return;
    clearTimeout(espera);
    if (!cena.medida) refazer(width, height);
    else espera = setTimeout(() => refazer(width, height), 120);
  });
  regua.observe(cenaEl);

  const olho = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) cena.ligar(); else cena.desligar();
    if (e.intersectionRatio >= 0.3) {
      visto = true;
      estrear();
    }
  }, { threshold: [0, 0.3] });
  olho.observe(cenaEl);

  const perto = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    perto.disconnect();
    carregar();
  }, { rootMargin: '100% 0px' });
  perto.observe(raiz);

  function destruir() {
    vivo = false;
    sinal.abort();
    regua.disconnect();
    olho.disconnect();
    perto.disconnect();
    clearTimeout(espera);
    clearTimeout(calma);
    cena.destruir();
    gsap.killTweensOf(raiz.querySelectorAll('.arco__tira'));
    raiz.remove();
  }

  return { destruir };
}

// A madrugada em som, sem nenhum arquivo de áudio.
//
// Cada ruído, grilo e pio é calculado uma vez, quando o visitante liga o som, e fica no
// banco. Depois o site só toca de novo o que já está pronto, sempre com altura, volume e
// lado um pouco diferentes.
//
// Tudo é afinado em 60 Hz, a frequência da rede elétrica brasileira. Assim o zumbido da
// geladeira, a ventoinha e o acorde da noite se somam em vez de brigar.

const REDE = 60;
const TAU = Math.PI * 2;
const CENAS = ['lata', 'chuva', 'western', 'servidor'];

const PASSO = 0.25;
const ADIANTE = 0.7;

/* ---------- contas ---------- */

// Xorshift de 32 bits: rápido o bastante para tirar ruído amostra por amostra.
const sorte = (s) => () => {
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  return (s >>> 0) / 4294967296;
};
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const misturar = (a, b, k) => a + (b - a) * k;
const entre = (r, a, b) => a + r() * (b - a);
const escala = (r, a, b) => a * (b / a) ** r();
const espera = (r, porSegundo) => -Math.log(1 - r() * 0.999) / porSegundo;
const sortear = (r, lista) => lista[Math.floor(r() * lista.length)];
const db = (v) => 10 ** (v / 20);
const rampa = (v, a, b) => {
  const k = limitar((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Altura que passa por um, dois ou três pontos, na escala do ouvido (logarítmica).
function caminho(hz, u) {
  if (typeof hz === 'number') return hz;
  const [a, b, c] = hz;
  if (c === undefined) return a * (b / a) ** u;
  const comeco = (1 - u) * (1 - 2 * u) * Math.log(a);
  const meio = 4 * u * (1 - u) * Math.log(b);
  const fim = u * (2 * u - 1) * Math.log(c);
  return Math.exp(comeco + meio + fim);
}

/* ---------- tijolos: três sons simples que, somados, fazem todos os outros ---------- */

const novo = (taxa, segundos) => new Float32Array(Math.ceil(taxa * segundos));
const arco = (u) => Math.sin(Math.PI * u) ** 1.6;
const golpe = (u) => Math.exp(-6.9 * u);

// Filtro com três saídas e um corte que pode andar enquanto o som passa.
function criarFiltro(taxa) {
  const f = { baixo: 0, banda: 0, alto: 0 };
  let m1 = 0;
  let m2 = 0;
  let k = 1;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  f.afinar = (hz, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(hz, taxa * 0.45)) / taxa);
    k = 1 / q;
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
  };
  f.passar = (x) => {
    const d = x - m2;
    const v1 = a1 * m1 + a2 * d;
    const v2 = m2 + a2 * m1 + a3 * d;
    m1 = 2 * v1 - m1;
    m2 = 2 * v2 - m2;
    f.baixo = v2;
    f.banda = v1 * k;
    f.alto = x - k * v1 - v2;
  };
  return f;
}

// Batida que ressoa e morre: pingo, metal, madeira, tecla. Com `sobe` ela entorta para o
// agudo, como a bolha que chega à superfície.
function batida(x, taxa, { em = 0, hz, queda, ganho = 1, sobe = 0, ataque = 0.0003 }) {
  const inicio = Math.round(em * taxa);
  const fim = Math.min(x.length, inicio + Math.ceil(queda * 7 * taxa));
  const raio = Math.exp(-1 / (queda * taxa));
  const entrada = Math.max(1, ataque * taxa);
  const w = (TAU * hz) / taxa;
  if (sobe) {
    let fase = 0;
    let volume = ganho;
    for (let i = inicio; i < fim; i++) {
      const n = i - inicio;
      x[i] += Math.sin(fase) * volume * Math.min(1, n / entrada);
      fase += w * (1 + (sobe * n) / taxa);
      volume *= raio;
    }
    return;
  }
  // Sem curva de altura, o seno que morre sai de um ressonador de duas amostras: bem mais barato.
  const giro = 2 * raio * Math.cos(w);
  const perda = raio * raio;
  let antes = 0;
  let agora = ganho * raio * Math.sin(w);
  for (let i = inicio + 1; i < fim; i++) {
    x[i] += agora * Math.min(1, (i - inicio) / entrada);
    const depois = giro * agora - perda * antes;
    antes = agora;
    agora = depois;
  }
}

// Ruído filtrado com o corte em movimento: vento, gás, lâmina, papel.
function sopro(x, taxa, r, { em = 0, dura, hz, q = 1, ganho = 1, forma = arco, saida = 'banda' }) {
  const inicio = Math.round(em * taxa);
  const n = Math.min(x.length - inicio, Math.round(dura * taxa));
  const filtro = criarFiltro(taxa);
  let volume = forma(0) * ganho;
  let passo = 0;
  for (let i = 0; i < n; i++) {
    if (i % 16 === 0) {
      filtro.afinar(caminho(hz, i / n), q);
      passo = (forma(Math.min(1, (i + 16) / n)) * ganho - volume) / 16;
    }
    filtro.passar(r() * 2 - 1);
    x[inicio + i] += filtro[saida] * volume;
    volume += passo;
  }
}

// Assobio com a altura desenhada por três pontos: grilos e pássaros saem daqui.
// `corpo` são até quatro harmônicos; `treme` gargareja a altura; `rouco` arranha o volume.
function assobio(x, taxa, { em = 0, dura, hz, ganho = 1, corpo = [1, 0.05, 0.015], borda = 0.025, treme = 0, rouco = 0 }) {
  const inicio = Math.round(em * taxa);
  const n = Math.min(x.length - inicio, Math.round(dura * taxa));
  const beira = borda * taxa;
  const [h1, h2 = 0, h3 = 0, h4 = 0] = corpo;
  let c = 1;
  let s = 0;
  let gc = 1;
  let gs = 0;
  for (let i = 0; i < n; i++) {
    if (i % 16 === 0) {
      const passo = (TAU * caminho(hz, i / n) * (1 + treme * Math.sin((TAU * 34 * i) / taxa))) / taxa;
      gc = Math.cos(passo);
      gs = Math.sin(passo);
      // O giro acumula erro de arredondamento; aqui ele volta ao círculo.
      const m = 1 / Math.hypot(c, s);
      c *= m;
      s *= m;
    }
    const nc = c * gc - s * gs;
    s = s * gc + c * gs;
    c = nc;
    const s2 = 2 * s * c;
    const c2 = c * c - s * s;
    const perto = Math.min(1, i / beira, (n - i) / beira);
    let volume = ganho * perto * perto * (3 - 2 * perto);
    if (rouco) volume *= 1 - rouco * (0.5 + 0.5 * Math.sin((TAU * 118 * i) / taxa));
    x[inicio + i] += (h1 * s + h2 * s2 + h3 * (s2 * c + c2 * s) + h4 * 2 * s2 * c2) * volume;
  }
}

/* ---------- acabamento das gravações ---------- */

function emBuffer(taxa, ...canais) {
  const b = new AudioBuffer({ length: canais[0].length, numberOfChannels: canais.length, sampleRate: taxa });
  canais.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}

function escalar(canais, fator) {
  for (const x of canais) for (let i = 0; i < x.length; i++) x[i] *= fator;
}

// Sons curtos ficam todos com pico 1 e laços com média de -20 dB:
// o volume de cada um passa a ser decidido só na mesa.
function peloPico(...canais) {
  let pico = 1e-9;
  for (const x of canais) for (let i = 0; i < x.length; i++) pico = Math.max(pico, Math.abs(x[i]));
  escalar(canais, 1 / pico);
  return canais;
}

function pelaMedia(...canais) {
  let soma = 0;
  for (const x of canais) for (let i = 0; i < x.length; i++) soma += x[i] * x[i];
  escalar(canais, 0.1 / Math.sqrt(soma / canais.length / canais[0].length));
  return canais;
}

// A sobra do fim entra por cima do começo, para o laço não ter emenda.
function fecharLaco(x, taxa, sobra) {
  const s = Math.round(sobra * taxa);
  const n = x.length - s;
  for (let i = 0; i < s; i++) x[i] = x[i] * Math.sqrt(i / s) + x[n + i] * Math.sqrt(1 - i / s);
  return x.subarray(0, n);
}

const dois = (taxa, segundos) => [novo(taxa, segundos), novo(taxa, segundos)];

// Soma um som mono nos dois lados, com o mesmo volume total em qualquer posição.
function espalhar([e, d], som, inicio, volume, lado) {
  const a = Math.cos(lado * Math.PI * 0.5) * volume;
  const b = Math.sin(lado * Math.PI * 0.5) * volume;
  const n = Math.min(som.length, e.length - inicio);
  for (let i = 0; i < n; i++) {
    e[inicio + i] += som[i] * a;
    d[inicio + i] += som[i] * b;
  }
}

/* ---------- gravações: matéria-prima ---------- */

// Ruído rosa: cinco filtros de um polo, cada um cortando quatro vezes acima do anterior
// e com metade da força.
function rosaCru(taxa, r) {
  const x = novo(taxa, 6.4);
  const cortes = [30, 120, 480, 1920, 7680].map((hz) => 1 - Math.exp((-TAU * hz) / taxa));
  const polos = [0, 0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const branco = r() * 2 - 1;
    let soma = 0;
    for (let k = 0; k < 5; k++) {
      polos[k] += (branco - polos[k]) * cortes[k];
      soma += polos[k] / (1 << k);
    }
    x[i] = soma;
  }
  return x;
}

// O lado direito é o mesmo ruído adiantado 2,7 s.
function ruidoRosa(taxa) {
  const e = fecharLaco(rosaCru(taxa, sorte(7717)), taxa, 0.4);
  const d = new Float32Array(e.length);
  const meio = Math.round(2.7 * taxa);
  d.set(e.subarray(meio));
  d.set(e.subarray(0, meio), e.length - meio);
  return pelaMedia(e, d);
}

// Ruído rosa já preso numa banda. Mudar a velocidade do laço leva a banda inteira junto,
// o que quase não custa ao navegador; mexer no corte de um filtro em tempo real custa caro.
function rosaDeBanda(taxa, semente, { hz, q, canais }) {
  const r = sorte(semente);
  const lados = Array.from({ length: canais }, () => {
    const x = rosaCru(taxa, r);
    const filtro = criarFiltro(taxa);
    filtro.afinar(hz, q);
    for (let i = 0; i < x.length; i++) {
      filtro.passar(x[i]);
      x[i] = filtro.banda;
    }
    return fecharLaco(x, taxa, 0.4);
  });
  return pelaMedia(...lados);
}

// Reverberação: ruído que morre e escurece ao mesmo tempo, com quatro reflexões na frente.
function impulso(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.75);
  const filtro = criarFiltro(taxa);
  for (let i = 0; i < x.length; i++) {
    const t = i / taxa;
    if (i % 32 === 0) filtro.afinar(700 + 7500 * Math.exp(-t / 0.15), 0.6);
    filtro.passar(r() * 2 - 1);
    x[i] = filtro.baixo * Math.exp(-t / 0.14) * Math.min(1, t / 0.02);
  }
  for (const t of [0.013, 0.021, 0.034, 0.047]) x[Math.round((t + r() * 0.004) * taxa)] += entre(r, 0.5, 1.1);
  return x;
}

// Um estalinho que morre rápido, já espalhado entre os dois lados.
function grao(lados, taxa, rascunho, { em, hz, queda, ganho, lado, ataque }) {
  const n = Math.min(rascunho.length, Math.ceil(queda * 7 * taxa) + 2);
  const trecho = rascunho.subarray(0, n);
  trecho.fill(0);
  batida(trecho, taxa, { hz, queda, ganho, ataque });
  espalhar(lados, trecho, Math.round(em * taxa), 1, lado);
}

// Centenas de estalinhos espalhados num laço: é o grão que separa chuva de chiado.
function salpicar(taxa, semente, { dura, porSegundo, hz, queda, forte = 0.45 }) {
  const r = sorte(semente);
  const lados = dois(taxa, dura + 0.1);
  const rascunho = novo(taxa, 0.03);
  for (let em = 0; em < dura; em += espera(r, porSegundo)) {
    grao(lados, taxa, rascunho, { em, hz: escala(r, ...hz), queda: escala(r, ...queda), ganho: 0.1 + forte * r() ** 3, lado: r() });
  }
  return pelaMedia(...lados.map((x) => fecharLaco(x, taxa, 0.1)));
}

/* ---------- gravações: bichos ---------- */

// Cada grilo tem a sua altura, o seu número de pulsos e o seu lugar no quintal.
// `cala` é o ponto da madrugada em que ele para; volumes em dB.
const GRILOS = [
  { hz: 4180, pulsos: 4, vao: 0.029, canto: 0.58, lado: -0.55, volume: -27, eco: 0.25, cala: 0.4 },
  { hz: 4630, pulsos: 3, vao: 0.025, canto: 0.43, lado: 0.62, volume: -30, eco: 0.35, cala: 0.34 },
  { hz: 4870, pulsos: 5, vao: 0.021, canto: 0.79, lado: 0.12, volume: -34, eco: 0.6, cala: 0.3 },
  { hz: 4410, pulsos: 13, vao: 0.024, canto: 1.35, lado: -0.88, volume: -36, eco: 0.7, cala: 0.26 },
  { hz: 4290, pulsos: 2, vao: 0.032, canto: 0.92, lado: 0.9, volume: -35, eco: 0.8, cala: 0.72 },
];

function cantoDeGrilo(taxa, { hz, pulsos, vao }) {
  const x = novo(taxa, pulsos * vao + 0.01);
  for (let i = 0; i < pulsos; i++) {
    assobio(x, taxa, {
      em: i * vao,
      dura: vao * 0.62,
      hz: [hz * 1.012, hz, hz * 0.976],
      ganho: Math.min(1, 0.45 + i * 0.27),
      corpo: [1, 0.04, 0.02],
      borda: 0.0045,
    });
  }
  return x;
}

// O quintal inteiro ao longe: duas dezenas de grilos, cada um no seu ritmo.
function coroDeGrilos(taxa) {
  const r = sorte(6121);
  const lados = dois(taxa, 9.5);
  for (let n = 0; n < 24; n++) {
    const canto = cantoDeGrilo(taxa, { hz: entre(r, 4050, 5000), pulsos: 2 + Math.floor(r() * 5), vao: entre(r, 0.02, 0.032) });
    const lado = r();
    const volume = 0.15 + 0.85 * r() ** 2;
    const ritmo = entre(r, 0.45, 1.1);
    for (let t = r() * ritmo; t < 9; t += ritmo * entre(r, 0.96, 1.04)) {
      espalhar(lados, canto, Math.round(t * taxa), volume * entre(r, 0.8, 1), lado);
    }
  }
  return pelaMedia(...lados.map((x) => fecharLaco(x, taxa, 0.5)));
}

// Sílabas do sabiá-laranjeira, o primeiro a cantar na madrugada do interior paulista.
const SABIA = {
  fiu: { dura: 0.19, hz: [2850, 2560, 2040] },
  fui: { dura: 0.16, hz: [1850, 2130, 2680] },
  flo: { dura: 0.27, hz: [1960, 2090, 1890] },
  liu: { dura: 0.22, hz: [2380, 2740, 1980] },
  ti: { dura: 0.075, hz: [2820, 3080, 2760] },
  tru: { dura: 0.21, hz: [2360, 2210, 2280], treme: 0.055 },
};

const FRASES = [
  'fiu flo ti ti fui liu',
  'flo fiu flo fiu tru',
  'liu fui liu ti ti ti flo',
  'fui flo tru fiu flo',
  'ti ti liu flo fui fiu flo',
];

function cantarSabia(taxa, frase, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 3);
  let em = 0.01;
  for (const silaba of frase.split(' ')) {
    const { dura, hz, treme } = SABIA[silaba];
    const tom = entre(r, 0.97, 1.03);
    const folego = dura * entre(r, 0.9, 1.15);
    assobio(x, taxa, { em, dura: folego, hz: hz.map((f) => f * tom), ganho: entre(r, 0.65, 1), treme });
    em += folego + entre(r, 0.05, 0.13);
  }
  return x.subarray(0, Math.ceil(em * taxa));
}

// Tico-tico: assobios longos e um trinado que desce.
function cantarTicoTico(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 1.6);
  const tom = entre(r, 0.95, 1.05);
  const notas = [[0.01, 0.27, [3250, 4250, 4900], 0.7], [0.35, 0.3, [5250, 4600, 3850], 1], [0.71, 0.16, [4100, 4800, 4450], 0.8]];
  for (const [em, dura, hz, ganho] of notas) assobio(x, taxa, { em, dura, hz: hz.map((f) => f * tom), ganho });
  for (let i = 0; i < 9; i++) {
    const hz = [5900 * tom, 4850 * tom, 3700 * tom];
    assobio(x, taxa, { em: 0.95 + i * 0.068, dura: 0.05, hz, ganho: 0.85 - i * 0.07, borda: 0.012 });
  }
  return x;
}

function cantarBemTeVi(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.8);
  const voz = { corpo: [0.45, 1, 0.42, 0.16], rouco: 0.4, borda: 0.018 };
  const tom = entre(r, 0.96, 1.04);
  const silabas = [[0.01, 0.21, [1430, 1880, 1640], 0.8], [0.27, 0.085, [1600, 1720, 1580], 0.6], [0.4, 0.33, [1980, 2060, 1420], 1]];
  for (const [em, dura, hz, ganho] of silabas) assobio(x, taxa, { ...voz, em, dura, hz: hz.map((f) => f * tom), ganho });
  return x;
}

function cantarRolinha(taxa) {
  const x = novo(taxa, 0.36);
  const voz = { corpo: [1, 0.05], borda: 0.04 };
  assobio(x, taxa, { ...voz, em: 0, dura: 0.11, hz: [455, 480, 465], ganho: 0.5 });
  assobio(x, taxa, { ...voz, em: 0.13, dura: 0.2, hz: [500, 585, 530] });
  return x;
}

// Passarinhos ao longe, em grupinhos de pios curtos: dão fundo à manhã.
function passarada(taxa) {
  const r = sorte(5281);
  const lados = dois(taxa, 11.6);
  const pio = novo(taxa, 0.1);
  for (let em = 0.2; em < 11;) {
    const lado = r();
    const volume = 0.15 + 0.85 * r() ** 2;
    const de = escala(r, 2800, 6200);
    const para = de * entre(r, 0.75, 1.3);
    for (let n = 2 + Math.floor(r() * 5); n > 0; n--) {
      const dura = entre(r, 0.035, 0.09);
      pio.fill(0);
      assobio(pio, taxa, { dura, hz: [de, Math.max(de, para) * 1.08, para], borda: 0.01 });
      espalhar(lados, pio, Math.round(em * taxa), volume * entre(r, 0.7, 1), lado);
      em += dura + entre(r, 0.04, 0.12);
    }
    em += entre(r, 0.2, 1);
  }
  return pelaMedia(...lados.map((x) => fecharLaco(x, taxa, 0.5)));
}

/* ---------- gravações: chuva, fogo e teclado ---------- */

function pingoNaVidraca(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.07);
  const hz = escala(r, 1700, 3900);
  batida(x, taxa, { hz, queda: entre(r, 0.003, 0.008) });
  batida(x, taxa, { hz: hz * 1.73, queda: 0.003, ganho: 0.45 });
  batida(x, taxa, { hz: entre(r, 380, 620), queda: 0.006, ganho: 0.5 });
  sopro(x, taxa, r, { dura: 0.004, hz: 5200, q: 0.6, ganho: 0.5, forma: golpe });
  return peloPico(x);
}

function goteira(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.24);
  batida(x, taxa, { hz: entre(r, 900, 1300), queda: 0.0015, ganho: 0.35 });
  batida(x, taxa, { em: 0.012, hz: entre(r, 560, 760), queda: 0.028, sobe: 7, ataque: 0.0015 });
  batida(x, taxa, { em: 0.06, hz: entre(r, 1100, 1500), queda: 0.014, sobe: 9, ganho: 0.3, ataque: 0.0015 });
  return peloPico(x);
}

function estaloDeBrasa(taxa, semente, grande) {
  const r = sorte(semente);
  const x = novo(taxa, grande ? 0.18 : 0.03);
  sopro(x, taxa, r, { dura: entre(r, 0.002, 0.009), hz: escala(r, 1500, 6500), q: 0.9, forma: golpe });
  batida(x, taxa, { hz: escala(r, 700, 2400), queda: entre(r, 0.0008, 0.0025), ganho: 0.5 });
  if (!grande) return peloPico(x);
  batida(x, taxa, { hz: entre(r, 130, 260), queda: 0.016, ganho: 0.6 });
  for (let em = 0.012; em < 0.13; em += entre(r, 0.008, 0.03)) {
    const lasca = { em, dura: 0.003, hz: escala(r, 2000, 6000), q: 1, forma: golpe };
    sopro(x, taxa, r, { ...lasca, ganho: 0.45 * (1 - em / 0.14) });
  }
  return peloPico(x);
}

function tecla(taxa, semente, larga) {
  const r = sorte(semente);
  const x = novo(taxa, 0.2);
  const bater = (em, ganho, tom) => {
    batida(x, taxa, { em, hz: 175 * tom, queda: 0.013, ganho: 0.8 * ganho });
    batida(x, taxa, { em, hz: 640 * tom, queda: 0.005, ganho: 0.35 * ganho });
    batida(x, taxa, { em, hz: entre(r, 2600, 3300) * tom, queda: 0.0018, ganho: 0.3 * ganho });
    sopro(x, taxa, r, { em, dura: 0.022, hz: 1800 * tom, q: 0.7, ganho: 0.9 * ganho, forma: golpe });
  };
  bater(0, 1, entre(r, 0.93, 1.07) * (larga ? 0.74 : 1));
  bater(entre(r, 0.065, 0.1), 0.35, 1.35);
  return peloPico(x);
}

/* ---------- gravações: gestos do site ---------- */

// Sete lâminas batendo uma depois da outra, por cima de um sopro curto.
function laminas(taxa, semente, sobe) {
  const r = sorte(semente);
  const x = novo(taxa, 0.2);
  sopro(x, taxa, r, { dura: 0.14, hz: sobe ? [1100, 1900, 2700] : [2700, 1800, 1100], q: 1.1, ganho: 0.7 });
  for (let i = 0; i < 7; i++) {
    const em = 0.01 + i * 0.018 + r() * 0.004;
    const hz = entre(r, 2300, 3000) * (sobe ? 1 + i * 0.04 : 1.24 - i * 0.04);
    const ganho = 0.55 * (1 - Math.abs(i - 3) / 5);
    batida(x, taxa, { em, hz, queda: 0.0018, ganho });
    batida(x, taxa, { em, hz: hz * 2.3, queda: 0.001, ganho: ganho * 0.4 });
  }
  return peloPico(x);
}

function trocaDeLetra(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.05);
  const tom = entre(r, 0.92, 1.08);
  sopro(x, taxa, r, { dura: 0.012, hz: 2700 * tom, q: 1.1, forma: golpe });
  batida(x, taxa, { hz: 1180 * tom, queda: 0.003, ganho: 0.7 });
  batida(x, taxa, { hz: 3100 * tom, queda: 0.0022, ganho: 0.4 });
  batida(x, taxa, { em: 0.011, hz: 1650 * tom, queda: 0.002, ganho: 0.22 });
  return peloPico(x);
}

function clique(taxa) {
  const r = sorte(3571);
  const x = novo(taxa, 0.12);
  batida(x, taxa, { hz: 520, queda: 0.008 });
  batida(x, taxa, { hz: 1420, queda: 0.004, ganho: 0.5 });
  sopro(x, taxa, r, { dura: 0.004, hz: 3200, q: 0.8, ganho: 0.6, forma: golpe });
  batida(x, taxa, { em: 0.058, hz: 760, queda: 0.006, ganho: 0.4 });
  batida(x, taxa, { em: 0.058, hz: 2100, queda: 0.003, ganho: 0.25 });
  return peloPico(x);
}

// O escape de um relógio bate três vezes em cada tique; a última é a que se ouve.
function tique(taxa, tom) {
  const x = novo(taxa, 0.14);
  for (const [em, ganho] of [[0, 0.3], [0.005, 0.45], [0.015, 1]]) {
    batida(x, taxa, { em, hz: 2750 * tom, queda: 0.005, ganho });
    batida(x, taxa, { em, hz: 4450 * tom, queda: 0.0035, ganho: 0.6 * ganho });
    batida(x, taxa, { em, hz: 6200 * tom, queda: 0.002, ganho: 0.3 * ganho });
    batida(x, taxa, { em, hz: 560 * tom, queda: 0.011, ganho: 0.4 * ganho });
  }
  return peloPico(x);
}

// O gás sai com força, perde pressão e fica mais grave e mais fraco ao mesmo tempo.
function escaparGas(x, taxa, r, em) {
  const piso = criarFiltro(taxa);
  const teto = criarFiltro(taxa);
  const inicio = Math.round(em * taxa);
  let tremor = 0;
  let volume = 0;
  let passo = 0;
  for (let i = inicio; i < x.length; i++) {
    const n = i - inicio;
    if (n % 16 === 0) {
      const t = n / taxa;
      const pressao = Math.exp(-t / 0.5);
      piso.afinar(2300 + 2200 * pressao, 0.7);
      teto.afinar(3800 + 12000 * pressao, 0.6);
      tremor += (r() - 0.5 - tremor) * 0.2;
      const alvo = (0.7 * Math.exp(-(t + 0.00033) / 0.045) + 0.42 * Math.exp(-(t + 0.00033) / 0.5)) * (1 + tremor);
      passo = (alvo * Math.min(1, t / 0.002) - volume) / 16;
    }
    piso.passar(r() * 2 - 1);
    teto.passar(piso.alto);
    x[i] += teto.baixo * volume;
    volume += passo;
  }
}

// Unha no anel, estalo do lacre, gás, a tampa dobrando para dentro e as bolhas.
// A lata está bem na frente de quem ouve: o corpo do som é um só, e só as bolhas se espalham.
function abrirLata(taxa) {
  const r = sorte(4733);
  const corpo = novo(taxa, 3.6);
  const metal = (em, modos, ganho) => {
    for (const [hz, queda, g] of modos) batida(corpo, taxa, { em, hz, queda, ganho: g * ganho });
  };
  const lacre = 0.11;
  const tampa = 0.27;
  metal(0, [[3400, 0.005, 1], [5250, 0.003, 0.6]], 0.09);
  metal(lacre, [[1180, 0.022, 0.4], [1910, 0.018, 0.34], [2740, 0.014, 0.3], [3950, 0.01, 0.24], [5480, 0.007, 0.2], [210, 0.026, 0.5]], 0.8);
  metal(tampa, [[640, 0.034, 0.4], [1040, 0.026, 0.36], [1630, 0.02, 0.26], [2480, 0.013, 0.2], [3600, 0.009, 0.12]], 0.6);
  sopro(corpo, taxa, r, { em: lacre, dura: 0.02, hz: 5200, q: 0.5, ganho: 1.3, forma: golpe });
  sopro(corpo, taxa, r, { em: tampa, dura: 0.014, hz: 2600, q: 0.7, ganho: 0.5, forma: golpe });
  escaparGas(corpo, taxa, r, lacre + 0.002);
  const lados = [corpo, corpo.slice()];
  const rascunho = novo(taxa, 0.03);
  for (let em = lacre + 0.18; em < 3.4;) {
    const resto = Math.exp(-(em - lacre) / 1.4);
    const ganho = resto * (0.03 + 0.16 * r() ** 4);
    grao(lados, taxa, rascunho, { em, hz: escala(r, 2400, 9000), queda: escala(r, 0.0005, 0.003), ganho, lado: r() });
    em += espera(r, 40 + 420 * resto);
  }
  for (let em = lacre + 0.3; em < 3; em += espera(r, 7)) {
    const bolha = { em, hz: escala(r, 520, 1500), queda: entre(r, 0.009, 0.024), sobe: entre(r, 6, 14), ataque: 0.002 };
    batida(lados[r() < 0.5 ? 0 : 1], taxa, { ...bolha, ganho: 0.07 * (1 - em / 3.4) * r() });
  }
  return peloPico(...lados);
}

function flecha(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.55);
  for (const [hz, queda, ganho] of [[118, 0.05, 0.6], [237, 0.035, 0.4], [356, 0.022, 0.25]]) batida(x, taxa, { hz, queda, ganho });
  sopro(x, taxa, r, { dura: 0.012, hz: 2100, q: 0.8, ganho: 0.8, forma: golpe });
  const penas = (u) => Math.sin(Math.PI * u ** 0.55) ** 1.4 * (1 - 0.35 * Math.sin(u * 105) ** 2);
  sopro(x, taxa, r, { em: 0.012, dura: 0.42, hz: [4200, 2900, 1250], q: 2.2, ganho: 1.5, forma: penas });
  return peloPico(x);
}

// A flecha crava, a haste vibra e duas notas da série dos 60 Hz confirmam.
function acerto(taxa) {
  const r = sorte(2203);
  const x = novo(taxa, 1.3);
  for (const [hz, queda, ganho] of [[158, 0.045, 1], [327, 0.028, 0.5], [545, 0.016, 0.3]]) batida(x, taxa, { hz, queda, ganho });
  sopro(x, taxa, r, { dura: 0.02, hz: 1100, q: 0.7, ganho: 0.8, forma: golpe });
  const haste = (u) => Math.exp(-5 * u) * (0.5 + 0.5 * Math.cos(u * 74));
  sopro(x, taxa, r, { em: 0.006, dura: 0.3, hz: 640, q: 9, ganho: 1.1, forma: haste });
  for (const [em, n, ganho] of [[0.06, 8, 0.3], [0.17, 12, 0.32]]) {
    batida(x, taxa, { em, hz: REDE * n, queda: 0.19, ganho });
    batida(x, taxa, { em, hz: REDE * n * 3.93, queda: 0.03, ganho: ganho * 0.25 });
  }
  return peloPico(x);
}

// A flecha bate na pedra e quica duas vezes; duas notas graves descem.
function erro(taxa) {
  const r = sorte(1327);
  const x = novo(taxa, 0.9);
  for (const [em, tom, ganho] of [[0, 1, 0.8], [0.075, 1.22, 0.4], [0.128, 1.35, 0.22]]) {
    batida(x, taxa, { em, hz: 880 * tom, queda: 0.007, ganho: ganho * 0.7 });
    batida(x, taxa, { em, hz: 1530 * tom, queda: 0.005, ganho: ganho * 0.5 });
    sopro(x, taxa, r, { em, dura: 0.016, hz: 1900 * tom, q: 0.9, ganho, forma: golpe });
  }
  batida(x, taxa, { em: 0.02, hz: REDE * 3.6, queda: 0.06, ganho: 0.32 });
  batida(x, taxa, { em: 0.2, hz: REDE * 3, queda: 0.085, ganho: 0.36 });
  return peloPico(x);
}

function cartao(taxa, semente) {
  const r = sorte(semente);
  const x = novo(taxa, 0.17);
  sopro(x, taxa, r, { dura: 0.085, hz: [2100, 3300, 4300], q: 0.9, ganho: 0.6 });
  sopro(x, taxa, r, { em: 0.078, dura: 0.014, hz: 1700, q: 0.8, ganho: 0.9, forma: golpe });
  batida(x, taxa, { em: 0.078, hz: entre(r, 390, 450), queda: 0.014, ganho: 0.7 });
  batida(x, taxa, { em: 0.078, hz: entre(r, 860, 960), queda: 0.006, ganho: 0.35 });
  return peloPico(x);
}

// Três voltas cada vez mais rápidas, a corda solta e o estalo, que volta do campo duas vezes.
function laco(taxa) {
  const r = sorte(5519);
  const lados = dois(taxa, 1.9);
  const volta = novo(taxa, 0.4);
  const voltas = [[0, 0.4, 0.3], [0.33, 0.35, 0.45], [0.61, 0.3, 0.62]];
  voltas.forEach(([em, dura, ganho], v) => {
    volta.fill(0);
    sopro(volta, taxa, r, { dura, hz: [260, 760, 300], q: 1.3, ganho });
    sopro(volta, taxa, r, { dura, hz: [1500, 2900, 1600], q: 1.5, ganho: ganho * 0.16 });
    espalhar(lados, volta, Math.round(em * taxa), 1.2, v % 2 ? 0.8 : 0.2);
  });
  const solta = (u) => u ** 1.5 * (1 - u ** 8);
  const centro = novo(taxa, 1.9);
  sopro(centro, taxa, r, { em: 0.84, dura: 0.27, hz: [420, 1100, 2900], q: 1.1, ganho: 0.75, forma: solta });
  for (const [atraso, ganho, hz] of [[0, 1.5, 4200], [0.092, 0.16, 1500], [0.171, 0.09, 1100]]) {
    const em = 1.1 + atraso;
    sopro(centro, taxa, r, { em, dura: 0.018, hz, q: 0.45, ganho: ganho * 1.4, forma: golpe });
    batida(centro, taxa, { em, hz: 1350, queda: 0.004, ganho: ganho * 0.5 });
    batida(centro, taxa, { em, hz: 230, queda: 0.014, ganho: ganho * 0.35 });
  }
  espalhar(lados, centro, 0, 1.41, 0.5);
  return peloPico(...lados);
}

/* ---------- banco ---------- */

const varios = (n, gravar) => Array.from({ length: n }, (_, i) => gravar(1009 + i * 7919, i));

const GRAVACOES = {
  rosa: (taxa) => ruidoRosa(taxa),
  impulso: (taxa) => [impulso(taxa, 3019), impulso(taxa, 8887)],
  vento: (taxa) => rosaDeBanda(taxa, 3313, { hz: 300, q: 0.7, canais: 2 }),
  uivo: (taxa) => rosaDeBanda(taxa, 5167, { hz: 520, q: 14, canais: 1 }),
  grilos: (taxa) => GRILOS.map((g) => peloPico(cantoDeGrilo(taxa, g))),
  coro: (taxa) => coroDeGrilos(taxa),
  chuvisco: (taxa) => salpicar(taxa, 8831, { dura: 5.5, porSegundo: 230, hz: [1800, 7000], queda: [0.0006, 0.003] }),
  fervura: (taxa) => salpicar(taxa, 6427, { dura: 4.3, porSegundo: 480, hz: [3500, 11000], queda: [0.0002, 0.001], forte: 0.9 }),
  pingos: (taxa) => varios(9, (s) => pingoNaVidraca(taxa, s)),
  goteiras: (taxa) => varios(3, (s) => goteira(taxa, s)),
  estalos: (taxa) => varios(8, (s) => estaloDeBrasa(taxa, s, false)),
  toras: (taxa) => varios(4, (s) => estaloDeBrasa(taxa, s, true)),
  teclas: (taxa) => varios(7, (s, i) => tecla(taxa, s, i === 6)),
  faixa: (taxa) => varios(4, (s, i) => laminas(taxa, s, i % 2 === 0)),
  letra: (taxa) => varios(4, (s) => trocaDeLetra(taxa, s)),
  clique: (taxa) => [clique(taxa)],
  relogio: (taxa) => [tique(taxa, 1), tique(taxa, 0.84)],
  'lata-abrir': (taxa) => [abrirLata(taxa)],
  flecha: (taxa) => varios(2, (s) => flecha(taxa, s)),
  acerto: (taxa) => [acerto(taxa)],
  erro: (taxa) => [erro(taxa)],
  cartao: (taxa) => varios(3, (s) => cartao(taxa, s)),
  laco: (taxa) => [laco(taxa)],
  sabia: (taxa) => FRASES.map((f, i) => peloPico(cantarSabia(taxa, f, 2711 + i * 97))),
  ticoTico: (taxa) => varios(2, (s) => peloPico(cantarTicoTico(taxa, s))),
  bemTeVi: (taxa) => varios(2, (s) => peloPico(cantarBemTeVi(taxa, s))),
  rolinha: (taxa) => [peloPico(cantarRolinha(taxa))],
  passarada: (taxa) => passarada(taxa),
};

function* gravar(taxa) {
  for (const [nome, receita] of Object.entries(GRAVACOES)) yield [nome, receita(taxa)];
}

const respiro = () => new Promise((pronto) => setTimeout(pronto));

// São uns 200 ms de conta no computador e quase um segundo num celular. O mesmo arquivo
// sobe como worker e faz tudo fora do fio da página.
function gravarNaOficina(taxa) {
  return new Promise((pronto, falhou) => {
    const oficina = new Worker(import.meta.url, { type: 'module' });
    const encerrar = () => {
      clearTimeout(prazo);
      oficina.terminate();
    };
    const prazo = setTimeout(() => {
      encerrar();
      falhou(new Error('a oficina não respondeu'));
    }, 8000);
    oficina.onmessage = ({ data }) => {
      encerrar();
      pronto(data);
    };
    oficina.onerror = (erro) => {
      encerrar();
      falhou(erro);
    };
    oficina.postMessage(taxa);
  });
}

// Sem worker, as mesmas contas vão em fatias, para a rolagem não engasgar.
async function gravarAqui(taxa) {
  const cru = {};
  let marca = performance.now();
  for (const [nome, gravacao] of gravar(taxa)) {
    cru[nome] = gravacao;
    if (performance.now() - marca < 8) continue;
    await respiro();
    marca = performance.now();
  }
  return cru;
}

// Cada gravação é uma lista de canais, ou uma lista de tomadas, cada uma com os seus canais.
const tomadas = (gravacao) => Array.isArray(gravacao[0]);

export async function gravarBanco(taxa) {
  const cru = await gravarNaOficina(taxa).catch(() => gravarAqui(taxa));
  const banco = {};
  let marca = performance.now();
  for (const [nome, gravacao] of Object.entries(cru)) {
    banco[nome] = tomadas(gravacao) ? gravacao.map((g) => emBuffer(taxa, ...g)) : emBuffer(taxa, ...gravacao);
    if (performance.now() - marca < 6) continue;
    await respiro();
    marca = performance.now();
  }
  return banco;
}

// Dentro do worker, este arquivo só grava o banco e devolve os canais sem copiar.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: taxa }) => {
    const cru = Object.fromEntries(gravar(taxa));
    const caixas = new Set(Object.values(cru).flatMap((g) => g.flat()).map((x) => x.buffer));
    self.postMessage(cru, [...caixas]);
  };
}

/* ---------- mesa de som ---------- */

// Reta até 0,34 e depois encosta em 0,49 sem nunca passar: é a garantia dos -6 dB.
function curvaDoTeto() {
  const reto = 0.34;
  const folga = 0.15;
  return Float32Array.from({ length: 4097 }, (_, i) => {
    const v = i / 2048 - 1;
    const a = Math.abs(v);
    return a < reto ? v : Math.sign(v) * (reto + folga * Math.tanh((a - reto) / folga));
  });
}

function criarMesa(ctx, banco, estado, semente) {
  const r = sorte(semente);
  const vozes = [];
  const ultimo = new Map();
  const ganho = (gain = 1) => new GainNode(ctx, { gain });
  const filtro = (type, frequency, Q = 0) => new BiquadFilterNode(ctx, { type, frequency, Q });
  const lado = (pan) => new StereoPannerNode(ctx, { pan });
  const mesa = { ctx, banco, estado, r, ganho, filtro, lado, vivos: 0, vez: 0 };

  // O compressor soma +6,8 dB de ganho próprio com estes ajustes; o ganho depois dele devolve a 0 dB.
  const compressor = new DynamicsCompressorNode(ctx, { threshold: -18, knee: 10, ratio: 6, attack: 0.004, release: 0.25 });
  const sala = new ConvolverNode(ctx, { buffer: banco.impulso });
  mesa.mistura = ganho();
  mesa.eco = filtro('highpass', 220);
  mesa.saida = new WaveShaperNode(ctx, { curve: curvaDoTeto() });
  mesa.eco.connect(sala).connect(mesa.mistura);
  mesa.mistura.connect(compressor).connect(ganho(db(-6.83))).connect(mesa.saida);

  mesa.laco = (buffer, tom = 1, de = 0) => {
    const fonte = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: tom });
    fonte.start(0, de);
    return fonte;
  };

  mesa.soltarNoFim = (fonte, nos) => {
    mesa.vivos += 1;
    fonte.onended = () => {
      nos.forEach((no) => no.disconnect());
      mesa.vivos -= 1;
    };
  };

  mesa.tocar = (buffer, destino, quando, { volume = 1, pan = 0, tom = 1, eco = 0 } = {}) => {
    const fonte = new AudioBufferSourceNode(ctx, { buffer, playbackRate: tom });
    const forca = ganho(volume);
    const saida = lado(pan);
    const nos = [fonte, forca, saida];
    fonte.connect(forca).connect(saida).connect(destino);
    if (eco) {
      const envio = ganho(eco);
      nos.push(envio);
      saida.connect(envio).connect(mesa.eco);
    }
    mesa.soltarNoFim(fonte, nos);
    fonte.start(quando);
  };

  // Leva um parâmetro até o valor sem degrau. Na primeira vez ele já nasce no lugar.
  mesa.mirar = (param, valor, tempo = 0.35) => {
    const antes = ultimo.get(param);
    if (antes !== undefined && Math.abs(antes - valor) <= Math.abs(valor) * 0.002 + 1e-6) return;
    ultimo.set(param, valor);
    if (antes === undefined) param.value = valor;
    else param.setTargetAtTime(valor, ctx.currentTime, tempo);
  };

  // Uma voz é qualquer coisa que acontece de vez em quando. `tocar(t)` marca um evento
  // para o instante t e devolve quantos segundos faltam para o próximo.
  mesa.voz = (nivel, tocar, demora = 0.3) => vozes.push({ nivel, tocar, demora, em: 0 });

  mesa.agendar = () => {
    const agora = ctx.currentTime;
    for (const v of vozes) {
      if (v.nivel() < 0.02) {
        v.em = 0;
        continue;
      }
      // Voz que acabou de acordar, ou página que travou: recomeça daqui, sem despejar o atraso.
      if (v.em < agora) v.em = agora + 0.03 + r() * v.demora;
      while (v.em < agora + ADIANTE) v.em += Math.max(0.004, v.tocar(v.em));
    }
  };

  return mesa;
}

// Barramento com volume e reverberação próprios. Em silêncio ele se solta da mesa, e o
// navegador para de calcular tudo o que está ligado nele.
function criarCanal(mesa, envio, destino = mesa.mistura) {
  const { ctx, ganho, mirar } = mesa;
  const entrada = ganho(0);
  const reverbera = ganho(envio);
  let ouvindo = false;
  let dorme = 0;
  entrada.connect(reverbera);
  const nivel = (v) => {
    const agora = ctx.currentTime;
    mirar(entrada.gain, v, 0.3);
    if (v > 0.001) dorme = agora + 3;
    const deve = agora < dorme;
    if (deve === ouvindo) return;
    ouvindo = deve;
    if (ouvindo) {
      entrada.connect(destino);
      reverbera.connect(mesa.eco);
    } else {
      entrada.disconnect(destino);
      reverbera.disconnect(mesa.eco);
    }
  };
  return { entrada, nivel };
}

/* ---------- a noite ---------- */

// Múltiplos de 60 Hz e volume de cada voz. A terça menor some até as 3h, sobra um acorde
// oco, e a terça maior chega com os pássaros.
const ACORDE = {
  base: [[1, 0.5], [1.5, 0.3], [2, 1], [3, 0.5], [4, 0.26]],
  menor: [[2.4, 0.6], [4.8, 0.26]],
  maior: [[2.5, 0.5], [5, 0.42]],
  aberto: [[4.5, 0.26], [6, 0.32], [7.5, 0.15], [9, 0.13], [10, 0.12]],
};

const criarOnda = (ctx, harmonicos) => new PeriodicWave(ctx, {
  real: new Float32Array(harmonicos.length + 1),
  imag: Float32Array.from([0, ...harmonicos]),
});

function montarAcorde(mesa, destino) {
  const { ctx, r, ganho, filtro, lado, mirar, voz } = mesa;
  const onda = criarOnda(ctx, [1, 0.42, 0.2, 0.11, 0.06, 0.035]);
  const brilho = filtro('lowpass', 500);
  const respiros = [];
  const grupos = {};
  Object.entries(ACORDE).forEach(([nome, notas], g) => {
    const grupo = ganho(0);
    grupo.connect(brilho);
    notas.forEach(([n, nivel], i) => {
      const lugar = (i + g) % 2 ? 1 : -1;
      const nota = new OscillatorNode(ctx, { periodicWave: onda, frequency: REDE * n, detune: lugar * 2.5 });
      const volume = ganho(nivel);
      nota.connect(volume).connect(lado(lugar * 0.5 * Math.min(1, n / 4))).connect(grupo);
      nota.start();
      respiros.push({ volume, nivel });
    });
    grupos[nome] = grupo.gain;
  });
  brilho.connect(destino);

  // O acorde respira: a cada segundo uma das vozes, ao acaso, cresce ou recua.
  voz(() => 1, (t) => {
    const { volume, nivel } = sortear(r, respiros);
    volume.gain.setTargetAtTime(nivel * entre(r, 0.5, 1.1), t, 1.8);
    return entre(r, 0.5, 1.5);
  });

  return (p) => {
    const tudo = db(-23);
    mirar(grupos.base, tudo * misturar(1, 0.8, rampa(p, 0.2, 0.5)));
    mirar(grupos.menor, tudo * (1 - rampa(p, 0.3, 0.62)));
    mirar(grupos.maior, tudo * rampa(p, 0.7, 0.92));
    mirar(grupos.aberto, tudo * rampa(p, 0.8, 1));
    mirar(brilho.frequency, misturar(misturar(560, 300, rampa(p, 0, 0.5)), 1500, rampa(p, 0.72, 1)));
  };
}

function montarAr({ banco, laco, filtro, ganho, mirar }, destino) {
  const corte = filtro('lowpass', 400);
  const volume = ganho(0);
  laco(banco.rosa, 0.8).connect(corte).connect(volume).connect(destino);
  return (p) => {
    mirar(volume.gain, db(misturar(misturar(-15, -20, rampa(p, 0.1, 0.5)), -16, rampa(p, 0.75, 1))));
    mirar(corte.frequency, misturar(misturar(420, 190, rampa(p, 0, 0.5)), 1100, rampa(p, 0.75, 1)));
  };
}

// Grilo canta mais devagar, e um pouco mais grave, conforme a noite esfria.
const frio = (p) => rampa(p, 0, 0.55);

function montarGrilos(mesa, destino) {
  const { banco, estado, r, laco, ganho, lado, filtro, mirar, tocar, voz } = mesa;
  const longe = criarCanal(mesa, 0.4, destino);
  const coro = laco(banco.coro);
  coro.connect(filtro('lowpass', 5600)).connect(longe.entrada);

  GRILOS.forEach((g, i) => {
    const saida = lado(g.lado);
    saida.connect(destino);
    saida.connect(ganho(g.eco)).connect(mesa.eco);
    const some = () => 1 - rampa(estado.noite, g.cala - 0.12, g.cala);
    let cantos = 8;
    voz(some, (t) => {
      const tom = misturar(1, 0.95, frio(estado.noite)) * entre(r, 0.996, 1.004);
      tocar(banco.grilos[i], saida, t, { volume: db(g.volume) * some() * entre(r, 0.75, 1), tom });
      cantos -= 1;
      if (cantos >= 0) return g.canto * entre(r, 0.96, 1.05) * misturar(1, 1.7, frio(estado.noite));
      cantos = 7 + Math.floor(r() * 22);
      return entre(r, 1.6, 4.5);
    }, 1.2);
  });

  return (p) => {
    longe.nivel(db(-33) * (1 - rampa(p, 0.12, 0.5)) ** 1.5);
    mirar(coro.playbackRate, misturar(1, 0.93, frio(p)), 2);
  };
}

// `chega` é o ponto da madrugada em que o pássaro começa a cantar; `pausa`, os segundos de
// silêncio entre duas frases. Os de perto esperam a vez um do outro.
const PASSAROS = [
  { nome: 'sabia', chega: 0.77, volume: -24, lado: -0.45, eco: 0.35, pausa: [2.2, 5.5], tom: 1, perto: true },
  { nome: 'sabia', chega: 0.83, volume: -33, lado: 0.72, eco: 0.6, pausa: [3, 7], tom: 0.93 },
  { nome: 'rolinha', chega: 0.88, volume: -29, lado: 0.4, eco: 0.6, pausa: [5, 10], tom: 1, repete: 7 },
  { nome: 'ticoTico', chega: 0.9, volume: -31, lado: 0.2, eco: 0.5, pausa: [4.5, 9], tom: 1, perto: true },
  { nome: 'bemTeVi', chega: 0.94, volume: -31, lado: -0.8, eco: 0.7, pausa: [6, 13], tom: 1, perto: true },
];

function montarPassaros(mesa, destino) {
  const { banco, estado, r, ganho, lado, laco, tocar, voz } = mesa;
  for (const ave of PASSAROS) {
    const saida = lado(ave.lado);
    const nivel = () => rampa(estado.noite, ave.chega, ave.chega + 0.07);
    saida.connect(destino);
    saida.connect(ganho(ave.eco)).connect(mesa.eco);
    let resta = ave.repete || 0;
    voz(nivel, (t) => {
      if (ave.perto && t < mesa.vez && r() < 0.85) return mesa.vez - t + entre(r, 0.15, 0.6);
      const canto = sortear(r, banco[ave.nome]);
      const tom = ave.tom * entre(r, 0.985, 1.015);
      tocar(canto, saida, t, { volume: db(ave.volume) * nivel() * entre(r, 0.6, 1), tom });
      if (ave.perto) mesa.vez = Math.max(mesa.vez, t + canto.duration / tom);
      resta -= 1;
      if (resta > 0) return 0.66 * entre(r, 0.97, 1.03);
      resta = ave.repete ? ave.repete + Math.floor(r() * 4) : 0;
      return canto.duration + entre(r, ...ave.pausa) * misturar(1.5, 0.65, rampa(estado.noite, 0.8, 1));
    }, 2);
  }
  const longe = criarCanal(mesa, 0.5, destino);
  laco(banco.passarada).connect(longe.entrada);
  return (p) => longe.nivel(db(-29) * rampa(p, 0.88, 1));
}

// Às três da manhã, de vez em quando, um carro passa na rodovia lá longe.
function montarEstrada(mesa, destino) {
  const { banco, estado, r, laco, lado, ganho, voz } = mesa;
  const canal = criarCanal(mesa, 0.6, destino);
  const pneus = laco(banco.vento, 1, 4);
  const passagem = lado(0);
  const perto = ganho(0);
  pneus.connect(passagem).connect(perto).connect(canal.entrada);
  const hora = () => rampa(estado.noite, 0.25, 0.38) * (1 - rampa(estado.noite, 0.68, 0.8));
  voz(hora, (t) => {
    const vem = r() < 0.5 ? -1 : 1;
    const dura = entre(r, 7, 11);
    passagem.pan.setValueAtTime(vem * 0.8, t);
    passagem.pan.linearRampToValueAtTime(-vem * 0.8, t + dura);
    pneus.playbackRate.setTargetAtTime(1.3, t, dura * 0.3);
    pneus.playbackRate.setTargetAtTime(0.8, t + dura * 0.5, dura * 0.25);
    perto.gain.setTargetAtTime(db(entre(r, -29, -23)), t, dura * 0.3);
    perto.gain.setTargetAtTime(0, t + dura * 0.6, dura * 0.13);
    return entre(r, 26, 50);
  }, 6);
  return () => canal.nivel(hora());
}

function montarNoite(mesa) {
  const canal = criarCanal(mesa, 0.05);
  const acorde = montarAcorde(mesa, canal.entrada);
  const ar = montarAr(mesa, canal.entrada);
  const grilos = montarGrilos(mesa, canal.entrada);
  const passaros = montarPassaros(mesa, canal.entrada);
  const estrada = montarEstrada(mesa, canal.entrada);
  return (p, cenaMaisForte) => {
    canal.nivel(1 - 0.55 * cenaMaisForte);
    acorde(p);
    ar(p);
    grilos(p);
    passaros(p);
    estrada(p);
  };
}

/* ---------- as cenas ---------- */

function montarLata(mesa) {
  const { ctx, banco, estado, r, laco, ganho, filtro, lado, tocar, voz } = mesa;
  const canal = criarCanal(mesa, 0.12);

  // O motor da geladeira gira um pouco abaixo dos 60 Hz da rede. A diferença entre os dois
  // é que faz o zumbido ir e vir.
  const cozinha = filtro('lowpass', 480);
  const ondas = [[REDE, [0.3, 1, 0.18, 0.42, 0.1, 0.24, 0, 0.14]], [58.6, [0.6, 0.36, 0.3, 0.12, 0.1, 0.08]]];
  for (const [frequency, harmonicos] of ondas) {
    const motor = new OscillatorNode(ctx, { periodicWave: criarOnda(ctx, harmonicos), frequency });
    motor.connect(cozinha);
    motor.start();
  }
  cozinha.connect(ganho(db(-26))).connect(lado(0.4)).connect(canal.entrada);
  laco(banco.rosa, 0.6, 2).connect(filtro('lowpass', 260)).connect(ganho(db(-14))).connect(canal.entrada);

  const gas = ganho(db(-24));
  laco(banco.fervura).connect(gas).connect(canal.entrada);
  voz(() => estado.cenas.lata, (t) => {
    gas.gain.setTargetAtTime(db(entre(r, -24, -17)), t, 0.8);
    return entre(r, 0.8, 2.2);
  });
  voz(() => estado.cenas.lata, (t) => {
    const volume = db(entre(r, -44, -34));
    tocar(banco.goteiras[1], canal.entrada, t, { volume, pan: entre(r, -0.4, 0.2), tom: escala(r, 1.8, 4) });
    return espera(r, 2.6);
  });
  return canal.nivel;
}

function montarChuva(mesa) {
  const { banco, estado, r, laco, ganho, filtro, tocar, voz } = mesa;
  const canal = criarCanal(mesa, 0.1);
  const forca = () => estado.cenas.chuva;

  const veu = ganho(db(-6));
  laco(banco.rosa, 1, 1).connect(filtro('highpass', 420)).connect(filtro('lowpass', 5200)).connect(veu).connect(canal.entrada);
  laco(banco.rosa, 0.5, 5).connect(filtro('lowpass', 210)).connect(ganho(db(-20))).connect(canal.entrada);
  laco(banco.chuvisco).connect(ganho(db(-17))).connect(canal.entrada);

  // A chuva aperta e afrouxa.
  voz(forca, (t) => {
    veu.gain.setTargetAtTime(db(entre(r, -10, -6)), t, 1.2);
    return entre(r, 1.5, 4);
  });
  voz(forca, (t) => {
    const volume = db(-29 + 17 * r() ** 2.5);
    tocar(sortear(r, banco.pingos), canal.entrada, t, { volume, pan: entre(r, -0.9, 0.9), tom: escala(r, 0.7, 1.4) });
    return espera(r, 8);
  });
  voz(forca, (t) => {
    tocar(sortear(r, banco.goteiras), canal.entrada, t, { volume: db(entre(r, -26, -21)), pan: 0.55, tom: entre(r, 0.92, 1.08), eco: 0.3 });
    return entre(r, 1.1, 2.6);
  }, 1.5);
  return canal.nivel;
}

function montarWestern(mesa) {
  const { banco, estado, r, laco, ganho, filtro, lado, tocar, voz } = mesa;
  const canal = criarCanal(mesa, 0.08);
  const forca = () => estado.cenas.western;

  const corpo = laco(banco.vento, 1, 3);
  const uivo = laco(banco.uivo, 1, 1);
  const capim = filtro('bandpass', 4200, 0.8);
  const volumes = { corpo: ganho(0), uivo: ganho(0), capim: ganho(0) };
  corpo.connect(volumes.corpo).connect(canal.entrada);
  uivo.connect(volumes.uivo).connect(lado(0.35)).connect(canal.entrada);
  laco(banco.rosa, 1.15, 0).connect(capim).connect(volumes.capim).connect(canal.entrada);

  // Vento de campo aberto: entre uma rajada e outra quase calmaria. Ar mais rápido soa
  // mais agudo, então a rajada acelera o laço. O uivo e o capim só aparecem nas fortes.
  voz(forca, (t) => {
    const v = r() ** 1.2;
    const demora = entre(r, 0.7, 2);
    corpo.playbackRate.setTargetAtTime(0.72 + 1.2 * v, t, demora);
    uivo.playbackRate.setTargetAtTime(0.77 + 0.86 * v, t, demora * 1.3);
    volumes.corpo.gain.setTargetAtTime(db(-22 + 22 * v), t, demora);
    volumes.uivo.gain.setTargetAtTime(db(-7.5) * v ** 2.5, t, demora);
    volumes.capim.gain.setTargetAtTime(db(-20) * v * v, t, demora);
    return entre(r, 1.6, 4.5);
  }, 0.1);

  // A fogueira: um ronco baixo que tremula, estalinhos em cachos e, às vezes, uma tora.
  const brasa = ganho(0);
  laco(banco.rosa, 0.45, 2).connect(filtro('lowpass', 170)).connect(brasa).connect(canal.entrada);
  voz(forca, (t) => {
    brasa.gain.setTargetAtTime(db(entre(r, -21, -14)), t, 0.05);
    return entre(r, 0.07, 0.18);
  }, 0.05);
  voz(forca, (t) => {
    const volume = db(-29 + 19 * r() ** 2.5);
    tocar(sortear(r, banco.estalos), canal.entrada, t, { volume, pan: entre(r, -0.6, -0.1), tom: escala(r, 0.7, 1.4) });
    return r() < 0.8 ? espera(r, 16) : entre(r, 0.2, 0.9);
  });
  voz(forca, (t) => {
    tocar(sortear(r, banco.toras), canal.entrada, t, { volume: db(entre(r, -24, -16)), pan: -0.35, tom: escala(r, 0.75, 1.2), eco: 0.25 });
    return entre(r, 2.5, 7);
  }, 1);
  return canal.nivel;
}

function montarServidor(mesa) {
  const { ctx, banco, estado, r, laco, ganho, filtro, lado, tocar, voz } = mesa;
  const canal = criarCanal(mesa, 0.1);

  // Duas ventoinhas quase iguais: a diferença de nove centésimos de semitom faz o "uom" lento.
  const gabinete = filtro('lowpass', 900);
  for (const [frequency, detune] of [[REDE * 3, 0], [REDE * 3, 9], [REDE * 2, 0]]) {
    const pas = new OscillatorNode(ctx, { periodicWave: criarOnda(ctx, [1, 0.5, 0.22, 0.12, 0.05]), frequency, detune });
    pas.connect(gabinete);
    pas.start();
  }
  gabinete.connect(ganho(db(-32))).connect(lado(0.25)).connect(canal.entrada);
  const ar = filtro('lowpass', 700);
  laco(banco.rosa, 1.1, 2).connect(ar).connect(filtro('lowpass', 700)).connect(ganho(db(-9))).connect(canal.entrada);
  laco(banco.rosa, 1, 5).connect(filtro('bandpass', 430, 1.4)).connect(ganho(db(-10))).connect(canal.entrada);
  laco(banco.rosa, 1.2, 6).connect(filtro('bandpass', 3600, 0.8)).connect(ganho(db(-30))).connect(canal.entrada);

  // Alguém digitando na sala ao lado: palavras, barra de espaço e pausas para pensar.
  const parede = filtro('lowpass', 2400);
  parede.connect(canal.entrada);
  const barra = banco.teclas.length - 1;
  let resta = 5;
  voz(() => estado.cenas.servidor, (t) => {
    const fim = resta <= 0;
    const qual = fim ? barra : Math.floor(r() * barra);
    const volume = db(entre(r, -18, -12) + (fim ? 1.5 : 0));
    tocar(banco.teclas[qual], parede, t, { volume, pan: entre(r, -0.45, -0.15), tom: entre(r, 0.94, 1.07), eco: 0.15 });
    resta -= 1;
    if (!fim) return entre(r, 0.085, 0.19);
    resta = 2 + Math.floor(r() * 7);
    return r() < 0.3 ? entre(r, 0.9, 2.6) : entre(r, 0.14, 0.34);
  }, 0.6);
  return canal.nivel;
}

/* ---------- efeitos ---------- */

// `intervalo` é o menor espaço entre dois disparos, em segundos; `varia`, o quanto a altura
// muda de um para o outro. Os que disparam em rajada cansam: cada repetição sai mais baixa.
const EFEITOS = {
  faixa: { intervalo: 0.09, volume: -24, eco: 0.1, varia: 0.1, cansa: true },
  letra: { intervalo: 0.05, volume: -19, eco: 0.02, varia: 0.07, cansa: true },
  clique: { intervalo: 0.05, volume: -17, eco: 0.08, varia: 0.02 },
  relogio: { intervalo: 0.2, volume: -22, eco: 0.25, varia: 0 },
  'lata-abrir': { intervalo: 0.7, volume: -4, eco: 0.14, varia: 0.02 },
  flecha: { intervalo: 0.12, volume: -14, eco: 0.2, varia: 0.05 },
  acerto: { intervalo: 0.12, volume: -11, eco: 0.3, varia: 0 },
  erro: { intervalo: 0.12, volume: -13, eco: 0.25, varia: 0 },
  cartao: { intervalo: 0.07, volume: -17, eco: 0.1, varia: 0.06, cansa: true },
  laco: { intervalo: 0.6, volume: -8, eco: 0.3, varia: 0.03 },
  sol: { intervalo: 5, volume: -21 },
};

// O acorde do sol é a série harmônica dos 60 Hz, montada de baixo para cima.
const SOL = [1, 2, 3, 5, 6, 8, 9, 10, 12, 15, 20];

function nascerDoSol(mesa, destino, quando, volume) {
  const { ctx, ganho, filtro, lado } = mesa;
  const onda = criarOnda(ctx, [1, 0.5, 0.28, 0.17, 0.11, 0.07, 0.045]);
  const luz = filtro('lowpass', 320);
  const eco = ganho(0.45);
  luz.frequency.setValueAtTime(320, quando);
  luz.frequency.exponentialRampToValueAtTime(4200, quando + 4.2);
  luz.frequency.setTargetAtTime(700, quando + 5, 1.8);
  luz.connect(destino);
  luz.connect(eco).connect(mesa.eco);

  SOL.forEach((n, i) => {
    const entra = quando + i * 0.24;
    const nivel = (volume * (i ? 1 : 0.5)) / (1 + i * 0.16);
    const nota = new OscillatorNode(ctx, { periodicWave: onda, frequency: REDE * n * 0.97, detune: i % 2 ? 3 : -3 });
    const forca = ganho(0);
    const nos = [nota, forca, lado((i % 2 ? 0.8 : -0.8) * (i / SOL.length))];
    nota.frequency.setTargetAtTime(REDE * n, entra, 0.4);
    forca.gain.setValueAtTime(0, entra);
    forca.gain.linearRampToValueAtTime(nivel, entra + 1.7);
    forca.gain.setTargetAtTime(0, quando + 5.2 + i * 0.1, 1.2);
    nota.connect(forca).connect(nos[2]).connect(luz);
    // A última nota a parar leva junto o filtro e o envio, que eram de todas.
    if (i === SOL.length - 1) nos.push(luz, eco);
    mesa.soltarNoFim(nota, nos);
    nota.start(entra);
    nota.stop(quando + 12 + i * 0.05);
  });
}

function montarEfeitos(mesa) {
  const { ctx, banco, r, mistura, tocar } = mesa;
  const uso = {};
  return (nome, { forca = 1, pan = 0, quando = ctx.currentTime } = {}) => {
    const feito = EFEITOS[nome];
    if (!feito) return;
    const u = (uso[nome] ??= { antes: -Infinity, vez: -1, cansaco: 0 });
    const passou = quando - u.antes;
    if (passou < feito.intervalo) return;
    u.antes = quando;
    u.vez += 1;
    u.cansaco = feito.cansa ? (u.cansaco + 1) * Math.exp(-passou / 0.8) : 0;
    const volume = (db(feito.volume) * limitar(+forca || 0)) / Math.sqrt(1 + 0.25 * u.cansaco);
    if (!volume) return;
    if (nome === 'sol') return nascerDoSol(mesa, mistura, quando, volume);
    const tomadas = banco[nome];
    const tom = 1 + (r() * 2 - 1) * feito.varia;
    tocar(tomadas[u.vez % tomadas.length], mistura, quando, { volume, pan: limitar(+pan || 0, -1, 1), tom, eco: feito.eco });
  };
}

/* ---------- motor ---------- */

// Monta o grafo inteiro em qualquer contexto, o de verdade ou um OfflineAudioContext de
// teste. Quem chama liga `saida` onde quiser e chama `passo()` a cada 250 ms.
export function montar(ctx, banco, estado, semente = 1 + Math.floor(Math.random() * 1e9)) {
  const mesa = criarMesa(ctx, banco, estado, semente);
  const noite = montarNoite(mesa);
  const cenas = {
    lata: montarLata(mesa),
    chuva: montarChuva(mesa),
    western: montarWestern(mesa),
    servidor: montarServidor(mesa),
  };
  const efeito = montarEfeitos(mesa);
  const passo = () => {
    noite(estado.noite, Math.max(...Object.values(estado.cenas)));
    for (const nome of CENAS) cenas[nome](estado.cenas[nome]);
    mesa.agendar();
  };
  return { saida: mesa.saida, passo, efeito, vivos: () => mesa.vivos };
}

/* ---------- o módulo ---------- */

const GESTOS = ['pointerup', 'touchend', 'keydown'];

// Um som por página: dois cliques rápidos antes do import terminar não abrem dois contextos.
let vigente = null;

export function criarSom() {
  if (vigente) return vigente;
  const estado = { noite: 0, cenas: Object.fromEntries(CENAS.map((c) => [c, 0])) };
  let ctx = null;
  let motor = null;
  let volume = null;
  let preparo = null;
  let ligado = false;
  let tocando = false;
  let acabou = false;
  let relogio = 0;
  let descanso = 0;
  let curva = { de: 0, para: 0, em: 0, dura: 1 };

  async function preparar() {
    const banco = await gravarBanco(Math.min(48000, ctx.sampleRate));
    if (acabou) return;
    volume = new GainNode(ctx, { gain: 0 });
    motor = montar(ctx, banco, estado);
    motor.saida.connect(volume).connect(ctx.destination);
  }

  const acordar = () => ctx.resume().catch(() => {});

  // Parte sempre de onde o volume está, mesmo no meio de outra subida ou descida.
  function levarVolume(para, dura) {
    const em = ctx.currentTime;
    const de = misturar(curva.de, curva.para, limitar((em - curva.em) / curva.dura));
    volume.gain.cancelScheduledValues(0);
    volume.gain.setValueAtTime(de, em);
    volume.gain.linearRampToValueAtTime(para, em + dura);
    curva = { de, para, em, dura };
  }

  function dormir() {
    clearInterval(relogio);
    ctx.suspend().catch(() => {});
  }

  // Um lugar só decide se o som corre: ligado e com a aba à vista.
  function acertar() {
    const deve = ligado && !document.hidden;
    if (!motor) return;
    if (deve && ctx.state !== 'running') acordar();
    if (deve === tocando) return;
    tocando = deve;
    clearTimeout(descanso);
    clearInterval(relogio);
    if (tocando) {
      motor.passo();
      relogio = setInterval(motor.passo, PASSO * 1000);
      levarVolume(1, 1.5);
    } else {
      levarVolume(0, 0.6);
      descanso = setTimeout(dormir, 700);
    }
  }

  // No iPhone o áudio só destrava dentro de um gesto, e o clique pode já ter passado quando o
  // contexto nasce. Uma ligação telefônica também o interrompe. O próximo toque resolve.
  function destravar() {
    if (tocando && ctx.state !== 'running') acordar();
  }

  async function ligar() {
    if (acabou || ligado || !window.AudioContext) return ligado;
    ligado = true;
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'balanced' });
      GESTOS.forEach((g) => addEventListener(g, destravar, { capture: true, passive: true }));
    }
    // O navegador só libera o áudio dentro do clique, então isto vem antes de qualquer espera.
    acordar();
    await (preparo ||= preparar());
    acertar();
    return ligado;
  }

  function desligar() {
    ligado = false;
    acertar();
  }

  function noite(p) {
    estado.noite = limitar(+p || 0);
  }

  function cena(nome, forca) {
    if (nome in estado.cenas) estado.cenas[nome] = limitar(+forca || 0);
  }

  function efeito(nome, opcoes) {
    if (tocando) motor.efeito(nome, opcoes);
  }

  function destruir() {
    if (acabou) return;
    ligado = false;
    acertar();
    acabou = true;
    vigente = null;
    clearTimeout(descanso);
    clearInterval(relogio);
    document.removeEventListener('visibilitychange', acertar);
    GESTOS.forEach((g) => removeEventListener(g, destravar, true));
    if (ctx) setTimeout(() => ctx.close().catch(() => {}), 650);
  }

  document.addEventListener('visibilitychange', acertar);

  vigente = { get ligado() { return ligado; }, ligar, desligar, noite, cena, efeito, destruir };
  return vigente;
}

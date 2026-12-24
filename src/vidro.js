// A loja vista por uma vidraça molhada. A água é simulada na CPU (criarAgua) e vira um
// mapa de inclinações na GPU (criarPintor). A tela só cobre o que está embaçado ou debaixo
// d'água: onde o vidro está limpo ela fica transparente e quem aparece é a própria <img>.
const FAIXAS = 5;
const ALCANCE = 1.45;
const LIMIAR = (1 - 1 / ALCANCE ** 2) ** 2;
const LADO_GRAO = 256;
const LADO = 36;
const CRITICO = 8.6;
const DEDO = 15;
const MAX_GOTAS = 2600;
const MAX_RISCOS = 256;
const AQUECER = 130;

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => v * v * (3 - 2 * v);
const juntar = (a, b) => Math.cbrt(a ** 3 + b ** 3);
const sorte = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const ceder = () => new Promise((pronto) => { setTimeout(pronto, 0); });

// O vidro seca em faixas alternadas, de cima para baixo, como quem passa um rodo. O progresso
// de cada faixa vai de 0 a 1; a frente começa um pouco antes da borda e termina um pouco depois.
const frente = (v, i) => suave(limitar((v - 0.05 - i * 0.13) / 0.36));
const posicao = (p) => p * 1.08 - 0.04;
const nevoa = (v) => 0.95 * (1 - 0.3 * v);

/* ---------- água ---------- */

function criarAgua() {
  const r = sorte(11);
  const entre = (a, b) => a + r() * (b - a);
  const gotas = [], novas = [], riscos = [];
  const frentes = new Float32Array(FAIXAS);
  // Fileira de gotinhas que o rodo deixa na emenda entre uma faixa e a seguinte.
  const sobras = Array.from({ length: (FAIXAS - 1) * 34 }, (_, n) => ({
    i: n % (FAIXAS - 1),
    k: r(),
    dy: entre(-2.5, 3),
    r: 1.1 + 2.6 * r() ** 2,
    f: r() * 6.28,
  }));
  const dedo = { trilho: 0, conta: 0 };
  let larg = 1, alt = 1, esc = 1, cols = 1, lins = 1, celulas = [], cheia = 0;
  let chuva = 1, t = 0, fila = 0, proxima = 0;

  function medir(w, h) {
    gotas.forEach((g) => {
      g.x *= w / larg;
      g.y *= h / alt;
    });
    larg = w;
    alt = h;
    esc = limitar(w / 860, 0.62, 1.3);
    cols = Math.ceil(w / LADO);
    lins = Math.ceil(h / LADO);
    celulas = Array.from({ length: cols * lins }, () => []);
    cheia = Math.round(((w * h) / (520 * esc * esc)) * (w < 480 ? 0.5 : 1));
  }

  function clima(v) {
    chuva = 1 - v;
    for (let i = 0; i < FAIXAS; i++) frentes[i] = frente(v, i);
  }

  const seco = (x, y) => {
    const i = limitar(Math.floor((y / alt) * FAIXAS), 0, FAIXAS - 1);
    return posicao(frentes[i]) + (9 * esc) / larg > (i % 2 ? 1 - x / larg : x / larg);
  };
  const enxuto = () => !gotas.length && frentes.every((p) => p === 1);

  const nova = (x, y, alvo, mais) => {
    const g = {
      x, y, r: 0, alvo, pressa: 14, f: r() * 6.28, e: 1, ve: 0, vx: 0, vy: 0,
      cresce: 0, teto: 0, desce: false, dono: null, de: null, ...mais,
    };
    novas.push(g);
    return g;
  };
  const riscar = (x0, y0, x1, y1, raio, forca) => riscos.push(x0, y0, x1, y1, raio, forca);
  const celula = (x, y) => celulas[limitar(Math.floor(y / LADO), 0, lins - 1) * cols + limitar(Math.floor(x / LADO), 0, cols - 1)];

  function organizar() {
    celulas.forEach((c) => { c.length = 0; });
    gotas.forEach((g) => celula(g.x, g.y).push(g));
  }

  function vizinhas(x, y, faz) {
    const cx = Math.floor(x / LADO), cy = Math.floor(y / LADO);
    for (let j = Math.max(0, cy - 1); j <= Math.min(lins - 1, cy + 1); j++) {
      for (let i = Math.max(0, cx - 1); i <= Math.min(cols - 1, cx + 1); i++) celulas[j * cols + i].forEach(faz);
    }
  }

  function pousar() {
    const x = r() * larg, y = r() * alt;
    const media = r() < 0.11;
    const alvo = esc * (media ? entre(3.4, 7) : 1.25 + 2.5 * r() ** 2.6);
    let livre = !seco(x, y);
    vizinhas(x, y, (o) => { if (Math.hypot(o.x - x, o.y - y) < (o.r + alvo) * 1.35) livre = false; });
    if (!livre) return;
    const g = nova(x, y, alvo, media ? { cresce: entre(0.04, 0.3) * esc, teto: entre(4.5, 9.2) * esc } : {});
    celula(x, y).push(g);
  }

  function chover(dt) {
    fila += Math.max(0, cheia * (0.4 + 0.6 * chuva) - gotas.length) * dt * 0.7;
    for (; fila > 1; fila--) pousar();
    proxima -= dt * chuva * (larg < 480 ? 0.55 : 1);
    if (proxima > 0) return;
    proxima = entre(0.9, 2.4);
    const x = r() * larg, y = r() * alt * 0.6 - 8;
    if (!seco(x, y)) nova(x, y, esc * (9.5 + 7 * r() ** 2), { desce: true, pausa: entre(0.05, 0.8), trecho: 0, falta: 0 });
  }

  // Gota de verdade não desce reta: ela hesita e desvia para a água que já está no vidro.
  function virar(g) {
    const torto = r() < 0.38;
    g.trecho = (torto ? entre(3, 11) : entre(10, 48)) * esc;
    g.rumo = torto ? entre(-0.75, 0.75) : entre(-0.05, 0.05);
    g.animo = entre(0.3, 1.3);
    if (r() < 0.1) g.pausa = entre(0.1, 0.6);
    let maior = g.r * 0.24;
    vizinhas(g.x, g.y + g.r * 2, (o) => {
      const dy = o.y - g.y, dx = o.x - g.x;
      if (o.r < maior || o.desce || dy < g.r || dy > g.r * 3.4 || Math.abs(dx) > g.r * 1.5) return;
      maior = o.r;
      g.rumo = dx / dy;
      g.trecho = dy * 0.7;
    });
  }

  function engolir(g) {
    vizinhas(g.x, g.y, (o) => {
      if (o === g || o.dono || o.de === g || o.r > g.r || !o.alvo) return;
      const dx = o.x - g.x, dy = o.y - g.y, perto = g.r * 0.95 + o.r * 0.8;
      if (dx * dx + dy * dy > perto * perto) return;
      o.dono = g;
      g.alvo = Math.min(juntar(g.alvo, o.r), 18 * esc);
      g.ve += (o.r / g.r) * 5;
    });
  }

  // A cauda nasce contínua e, ao afinar, se parte em contas, como o fio d'água de verdade.
  function rastro(g, x0, y0, passo) {
    for (g.falta -= passo; g.falta < 0; g.falta += g.r * entre(0.4, 0.6)) {
      const k = limitar(-g.falta / passo);
      const fica = r() < 0.36 ? g.r * entre(0.1, 0.27) : 0;
      nova(g.x + (x0 - g.x) * k + entre(-0.16, 0.16) * g.r, g.y + (y0 - g.y) * k - g.r * 0.55, fica, { r: g.r * 0.6, pressa: entre(3, 6), de: g });
    }
  }

  function escorrer(g, dt) {
    g.pausa -= dt;
    if (g.trecho <= 0) virar(g);
    const peso = g.r / (CRITICO * esc);
    const alvo = g.pausa > 0 ? 0 : 92 * esc * peso ** 2 * g.animo;
    g.vy += (alvo - g.vy) * (1 - Math.exp(-dt * (alvo > g.vy ? 3 : 9)));
    g.vx += (g.rumo * g.vy - g.vx) * (1 - Math.exp(-dt * 13));
    const x0 = g.x, y0 = g.y;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    const passo = Math.hypot(g.x - x0, g.y - y0);
    g.trecho -= passo;
    g.alvo *= 1 - (passo * 0.0011) / esc;
    if (passo > 0.01) rastro(g, x0, y0, passo);
    riscar(x0, y0, g.x, g.y, g.r * 0.66, 2.6);
    engolir(g);
    g.ve += ((1.06 + Math.min(0.95, g.vy / (230 * esc)) - g.e) * 260 - g.ve * 11) * dt;
    g.e += g.ve * dt;
    if (g.alvo < CRITICO * esc * 0.62) {
      g.desce = false;
      g.teto = 0;
    }
  }

  function esperar(g, dt) {
    if (g.alvo >= g.teto) return;
    g.alvo += g.cresce * dt;
    engolir(g);
    if (g.alvo > CRITICO * esc) Object.assign(g, { desce: true, pausa: 0, trecho: 0, falta: 0 });
  }

  function viver(g, dt) {
    if (g.dono) {
      const k = 1 - Math.exp(-dt * 20);
      g.x += (g.dono.x - g.x) * k;
      g.y += (g.dono.y - g.y) * k;
      g.alvo = 0;
      g.pressa = 13;
    } else if (seco(g.x, g.y)) {
      g.alvo = 0;
      g.pressa = 24;
    } else if (g.desce) escorrer(g, dt);
    else esperar(g, dt);
    g.r += (g.alvo - g.r) * (1 - Math.exp(-dt * g.pressa));
    return (g.alvo > 0 || g.r > 0.4) && g.y < alt + g.r * 3;
  }

  function passo(dt) {
    t += dt;
    organizar();
    chover(dt);
    let n = 0;
    for (const g of gotas) if (viver(g, dt)) gotas[n++] = g;
    gotas.length = n;
    for (const g of novas) if (gotas.length < MAX_GOTAS - 400) gotas.push(g);
    novas.length = 0;
  }

  // Completa o vidro até a lotação, sem animar: na partida e quando a chuva volta.
  function encher() {
    organizar();
    for (let i = gotas.length; i < cheia; i++) pousar();
    for (const g of novas) g.r = g.alvo;
    gotas.push(...novas);
    novas.length = 0;
  }

  // A ponta do dedo empurra a água para a borda do risco; o que junta ali depois escorre.
  function passarDedo(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, comp = Math.hypot(dx, dy) || 1;
    const raio = DEDO * esc * limitar(1.1 - comp / 260, 0.72, 1.1);
    riscar(x0, y0, x1, y1, raio * 1.1, 6);
    for (const g of gotas) {
      const k = limitar(((g.x - x0) * dx + (g.y - y0) * dy) / (comp * comp));
      if (Math.hypot(x0 + dx * k - g.x, y0 + dy * k - g.y) > raio + g.r * 0.3) continue;
      g.alvo = 0;
      g.pressa = 26;
      g.desce = false;
      g.teto = 0;
    }
    const nx = -dy / comp, ny = dx / comp;
    for (dedo.conta -= comp; dedo.conta < 0; dedo.conta += entre(4, 13) * esc) {
      const k = r(), longe = raio * entre(1.02, 1.2) * (r() < 0.5 ? 1 : -1);
      nova(x0 + dx * k + nx * longe, y0 + dy * k + ny * longe, esc * entre(0.8, 2.1));
    }
    dedo.trilho -= comp;
    if (dedo.trilho > 0) return;
    dedo.trilho = entre(60, 130) * esc;
    nova(x1, y1 + raio * 1.05, esc * entre(3, 4.6), { cresce: entre(1.4, 4) * esc, teto: 20 * esc, pressa: 5 });
  }

  // O rodo não é uma gota da simulação: ele é função só das frentes, para a rolagem poder ir e voltar.
  function rodo(poe) {
    const h = alt / FAIXAS;
    for (let i = 0; i < FAIXAS; i++) {
      const p = frentes[i], f = posicao(p), raio = esc * (4 + 4.5 * p);
      if (p > 0 && p < 1) poe((i % 2 ? 1 - f : f) * larg, (i + 0.5) * h, raio, t * 1.3 + i, 1, h / 2 / raio - 0.8);
    }
    for (const s of sobras) {
      const passou = limitar((posicao(frentes[s.i]) - s.k) * 14);
      const resta = 1 - limitar((posicao(frentes[s.i + 1]) - (1 - s.k)) * 30);
      if (passou * resta > 0) poe((s.i % 2 ? 1 - s.k : s.k) * larg, (s.i + 1) * h + s.dy * esc, s.r * esc * passou * resta, s.f, 1, 0);
    }
  }

  return { gotas, riscos, frentes, medir, clima, enxuto, encher, passo, passarDedo, rodo };
}

/* ---------- pintura ---------- */

const TELA = `#version 300 es
uniform float uVira;
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(uv.x * 2. - 1., (uv.y * 2. - 1.) * uVira, 0., 1.);
}`;

const GOTA_V = `#version 300 es
layout(location = 0) in vec4 aGota;
layout(location = 1) in vec2 aForma;
uniform vec2 uTam;
out vec2 p;
flat out vec4 g;
flat out vec4 giro;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  p = c * ${(ALCANCE * 1.2).toFixed(3)} * vec2(1., c.y < 0. ? aForma.x : 1.) + vec2(0., c.y * aForma.y);
  g = vec4(aGota.zw, aForma);
  giro = vec4(cos(aGota.w * 3.), sin(aGota.w * 3.), cos(aGota.w * 7.), sin(aGota.w * 7.));
  gl_Position = vec4((aGota.xy + p * aGota.z) / uTam * 2. - 1., 0., 1.);
}`;

// Cada gota soma no mapa: inclinação e raio, pesados pelo campo, e o próprio campo no alfa.
// Somando os campos, duas gotas próximas criam um pescoço e se fundem como água.
const GOTA_F = `#version 300 es
precision highp float;
in vec2 p;
flat in vec4 g;
flat in vec4 giro;
out vec4 mapa;
void main() {
  vec2 q = p;
  if (g.w > 0.) q.x = (q.x + .1 * sin(q.y * .7 + g.y)) / (1. + .26 * sin(q.y * .93 - g.y) + .2 * sin(q.y * 2.1 + g.y * 1.7));
  q.y -= clamp(q.y, -g.w, g.w);
  float alto = q.y < 0. ? g.z : 1.;
  q.y /= alto;
  float d2 = max(dot(q, q), 1e-6);
  float dois = ((q.x * q.x - q.y * q.y) * giro.x - 2. * q.x * q.y * giro.y) / d2;
  float tres = (q.x * (q.x * q.x - 3. * q.y * q.y) * giro.z + q.y * (3. * q.x * q.x - q.y * q.y) * giro.w) / (d2 * sqrt(d2));
  d2 *= 1. + .17 * dois + .09 * tres;
  float peso = 1. - d2 / ${(ALCANCE ** 2).toFixed(4)};
  if (peso <= 0.) discard;
  peso *= peso;
  float dentro = min(sqrt(max(d2, 0.)), 1.), altura = sqrt(1.3 - dentro * dentro);
  float barriga = .42 * smoothstep(3., 11., g.x);
  vec2 s = normalize(q + 1e-5) * dentro / altura * (1. + barriga * q.y);
  s.y = s.y / alto - barriga * (altura - .548);
  mapa = vec4(s, g.x, 1.) * peso;
}`;

const RISCO_V = `#version 300 es
layout(location = 0) in vec4 aPontas;
layout(location = 1) in vec2 aTraco;
uniform vec2 uTam;
out vec2 p;
flat out vec4 pontas;
flat out vec2 traco;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 menor = min(aPontas.xy, aPontas.zw) - aTraco.x * 1.4, maior = max(aPontas.xy, aPontas.zw) + aTraco.x * 1.4;
  p = mix(menor, maior, c);
  pontas = aPontas;
  traco = aTraco;
  gl_Position = vec4(p / uTam * 2. - 1., 0., 1.);
}`;

const RISCO_F = `#version 300 es
precision highp float;
in vec2 p;
flat in vec4 pontas;
flat in vec2 traco;
out vec4 limpo;
void main() {
  vec2 a = p - pontas.xy, b = pontas.zw - pontas.xy;
  float k = clamp(dot(a, b) / max(dot(b, b), 1e-4), 0., 1.);
  limpo = vec4(traco.y * (1. - smoothstep(.6, 1.35, length(a - b * k) / traco.x)));
}`;

const APAGAR_F = `#version 300 es
precision mediump float;
out vec4 cor;
void main() { cor = vec4(1.); }`;

const BORRAR_F = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D uDe;
uniform vec2 uPasso;
uniform float uNivel;
out vec4 cor;
// A primeira passada lê a imagem sRGB, que já chega linear; ela grava a raiz, e a segunda eleva ao quadrado.
void main() {
  vec4 soma = vec4(0.);
  for (int i = -12; i <= 12; i++) {
    float f = float(i) / 5.;
    vec3 c = textureLod(uDe, uv + uPasso * f, uNivel).rgb;
    soma += vec4(uNivel > 0. ? c : c * c, 1.) * exp(-.5 * f * f);
  }
  cor = vec4(sqrt(soma.rgb / soma.a), 1.);
}`;

// A gota mostra a loja de ponta-cabeça, como uma lente; o que ela pega de fora da loja é palco escuro.
const COMPOR_F = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D uCena, uBorrada, uGrao, uMapa, uLimpo;
uniform vec2 uTam;
uniform float uNevoa, uFaixa[${FAIXAS}];
out vec4 cor;
const vec2 LUZ = vec2(-.42, -.907);

vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }

float seco() {
  int i = int(clamp(uv.y * ${FAIXAS}., 0., ${FAIXAS - 1}.));
  float x = (i & 1) == 0 ? uv.x : 1. - uv.x;
  return smoothstep(-.005, .005, uFaixa[i] * 1.08 - .04 - x);
}

vec3 lente(vec2 s, float raio) {
  vec3 n = normalize(vec3(s, 1.));
  vec2 alvo = mix(vec2(.5), uv, .5) - n.xy * .68 * vec2(uTam.y / uTam.x, 1.);
  float nivel = log2(.68 * uTam.y / raio / uTam.x * float(textureSize(uCena, 0).x)) - 1.;
  vec3 c = textureLod(uCena, alvo, nivel).rgb;
  vec2 b = smoothstep(vec2(-.04), vec2(.05), alvo) * smoothstep(vec2(1.04), vec2(.95), alvo);
  c = mix(vec3(.02, .06, .06), c, b.x * b.y);
  float borda = length(n.xy), lado = dot(n.xy, LUZ) / max(borda, 1e-3), corpo = mix(.5, 1., smoothstep(1.5, 7., raio));
  c *= .94 - smoothstep(.4, .88, borda) * (.48 + .42 * lado) * corpo;
  c += vec3(.75, .95, 1.) * smoothstep(.55, .82, borda) * max(-lado, 0.) * .5;
  float brilho = dot(n, normalize(vec3(LUZ * .95, 1.)));
  return c + vec3(.95, 1., 1.) * smoothstep(.972, .995, brilho) * .85;
}

void main() {
  vec4 grao = texture(uGrao, uv * uTam / ${LADO_GRAO}.);
  vec4 m = texture(uMapa, uv);
  float limpo = texture(uLimpo, uv).r * (1.2 - grao.a * .7);
  float nevoa = uNevoa * (1. - smoothstep(.05, 1.45, limpo)) * (1. - seco());
  vec3 veu = texture(uBorrada, uv + grao.xy * .006).rgb;
  float longe = smoothstep(0., 1.15, dot(uv, vec2(.3, .8)));
  vec3 passa = mix(vec3(.76, .85, .88), vec3(.35, .49, .5), longe);
  vec3 palco = mix(vec3(.07, .105, .115), vec3(0., .035, .035), longe);
  veu = veu * veu * passa + palco;
  veu *= 1. - .22 * dot(grao.xy, LUZ);
  vec2 relevo = vec2(dFdx(limpo), -dFdy(limpo)) * nevoa;
  veu *= 1. + clamp(dot(relevo, LUZ) * 1.6, -.22, .22);
  vec2 fora = m.rg / max(m.a, 1e-3);
  float sombra = .24 * smoothstep(0., ${LIMIAR.toFixed(4)}, m.a) * max(-dot(fora, LUZ), 0.) / max(length(fora), 1e-3);
  cor = vec4(srgb(veu) * nevoa * (1. - sombra), nevoa + sombra * (1. - nevoa));
  float beira = clamp(length(vec2(dFdx(m.a), dFdy(m.a))), 1e-4, .5);
  float gota = clamp((m.a - ${LIMIAR.toFixed(4)}) / beira + .5, 0., 1.);
  if (gota > 0. && m.a > .02) cor = mix(cor, vec4(srgb(lente(m.rg / m.a, m.b / m.a)), 1.), gota);
}`;

const PROGRAMAS = {
  gota: [GOTA_V, GOTA_F],
  risco: [RISCO_V, RISCO_F],
  apagar: [TELA, APAGAR_F],
  borrar: [TELA, BORRAR_F],
  compor: [TELA, COMPOR_F],
};

function uniformes(gl, p) {
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const nome = gl.getActiveUniform(p, i).name;
    u[nome.replace('[0]', '')] = gl.getUniformLocation(p, nome);
  }
  return u;
}

// Pede a compilação de tudo de uma vez e só confere quando o driver avisa que acabou:
// perguntar antes faria a página esperar a compilação inteira.
function compilar(gl) {
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');
  const obras = Object.entries(PROGRAMAS).map(([nome, fontes]) => {
    const p = gl.createProgram();
    const shaders = fontes.map((fonte, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(s, fonte);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    return { nome, p, shaders };
  });
  let quadros = 0;
  const feito = () => (paralelo ? obras.every(({ p }) => gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)) : ++quadros > 2);

  function acabar() {
    const prog = {};
    for (const { nome, p, shaders } of obras) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.warn('Vidro sem shader:', gl.getProgramInfoLog(p) || shaders.map((s) => gl.getShaderInfoLog(s)).join(' '));
        obras.forEach((o) => gl.deleteProgram(o.p));
        return null;
      }
      shaders.forEach((s) => gl.deleteShader(s));
      prog[nome] = { p, u: uniformes(gl, p) };
    }
    return prog;
  }

  return new Promise((fim) => {
    const ver = () => {
      if (gl.isContextLost()) fim(null);
      else if (feito()) fim(acabar());
      else requestAnimationFrame(ver);
    };
    requestAnimationFrame(ver);
  });
}

// Só as gotas e o embaçado leem esta cópia de 1024 px. Decodificar o arquivo de novo, vindo do
// cache, faz a redução fora do fio principal; reduzir a própria <img> num canvas trava a GPU.
function encolher(img) {
  const w = 1024, h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  return fetch(img.currentSrc || img.src)
    .then((resposta) => resposta.blob())
    .then((arquivo) => createImageBitmap(arquivo, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }))
    .catch(() => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, w, h);
      return c;
    });
}

function alvo(gl, w, h, repete) {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer(), borda = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, repete ? 1 + Math.floor(Math.log2(w)) : 1, gl.RGBA16F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repete ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borda);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borda);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return {
    tex,
    fbo,
    w,
    h,
    soltar() {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
    },
  };
}

function lote(gl, max, partes) {
  const passo = partes.reduce((a, b) => a + b, 0), dados = new Float32Array(max * passo);
  const buf = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, dados.byteLength, gl.DYNAMIC_DRAW);
  let onde = 0;
  partes.forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, passo * 4, onde * 4);
    gl.vertexAttribDivisor(i, 1);
    onde += n;
  });
  gl.bindVertexArray(null);
  return {
    dados,
    desenhar(n) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dados, 0, n * passo);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    },
    soltar() {
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
    },
  };
}

function criarPintor(gl, imagem, prog) {
  const { gota, risco, apagar, borrar, compor } = prog;
  const lg = lote(gl, MAX_GOTAS, [4, 2]), lr = lote(gl, MAX_RISCOS, [4, 2]);
  const vazio = gl.createVertexArray();
  let mapa = null, limpo = null, larg = 1, alt = 1, n = 0;

  const mirar = (a) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, a ? a.fbo : null);
    gl.viewport(0, 0, a ? a.w : gl.drawingBufferWidth, a ? a.h : gl.drawingBufferHeight);
  };
  const usar = (pr, vira = 1) => {
    gl.useProgram(pr.p);
    if (pr.u.uVira) gl.uniform1f(pr.u.uVira, vira);
    if (pr.u.uTam) gl.uniform2f(pr.u.uTam, larg, alt);
  };
  const cobrir = () => {
    gl.bindVertexArray(vazio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // As texturas da composição moram cada uma na sua unidade; a 0 fica livre para o resto.
  const prender = (unidade, tex) => {
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE0);
  };
  const poe = (x, y, raio, f, e, tronco) => {
    const d = lg.dados, o = n++ * 6;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = raio;
    d[o + 3] = f;
    d[o + 4] = e;
    d[o + 5] = tronco;
  };

  function subir() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  // Desfoque feito uma vez só, na luz linear, para o embaçado clarear sem lavar a cor.
  function embacar(cena) {
    const w = 400, h = Math.round((w * imagem.height) / imagem.width), a = alvo(gl, w, h), b = alvo(gl, w, h);
    const passar = (de, para, px, py, nivel) => {
      mirar(para);
      usar(borrar);
      gl.bindTexture(gl.TEXTURE_2D, de);
      gl.uniform2f(borrar.u.uPasso, px, py);
      gl.uniform1f(borrar.u.uNivel, nivel);
      cobrir();
    };
    passar(cena, a, 0.0068, 0, 1);
    passar(a.tex, b, 0, (0.0068 * w) / h, 0);
    a.soltar();
    return b;
  }

  // Azulejo de gotículas para o embaçado não parecer um desfoque de CSS.
  function granular() {
    const a = alvo(gl, 512, 512, true), r = sorte(5);
    n = 0;
    for (let i = 0; i < 2400; i++) {
      const x = r() * LADO_GRAO, y = r() * LADO_GRAO, raio = 0.55 + 1.05 * r() ** 3, f = r() * 6.28;
      const xs = x < 4 ? [x, x + LADO_GRAO] : x > LADO_GRAO - 4 ? [x, x - LADO_GRAO] : [x];
      const ys = y < 4 ? [y, y + LADO_GRAO] : y > LADO_GRAO - 4 ? [y, y - LADO_GRAO] : [y];
      xs.forEach((px) => ys.forEach((py) => poe(px, py, raio, f, 1, 0)));
    }
    mirar(a);
    usar(gota);
    gl.uniform2f(gota.u.uTam, LADO_GRAO, LADO_GRAO);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    lg.desenhar(n);
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, a.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    return a;
  }

  const cena = subir(), borrada = embacar(cena), grao = granular();
  prender(1, cena);
  prender(2, borrada.tex);
  prender(3, grao.tex);
  gl.useProgram(compor.p);
  ['uCena', 'uBorrada', 'uGrao', 'uMapa', 'uLimpo'].forEach((nome, i) => gl.uniform1i(compor.u[nome], i + 1));

  function medir(w, h) {
    larg = w;
    alt = h;
    const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight;
    if (mapa?.w === bw && mapa?.h === bh) return false;
    mapa?.soltar();
    limpo?.soltar();
    mapa = alvo(gl, bw, bh);
    limpo = alvo(gl, Math.ceil(bw / 3), Math.ceil(bh / 3));
    prender(4, mapa.tex);
    prender(5, limpo.tex);
    return true;
  }

  // O que foi limpo volta a embaçar devagar: a cada quadro o mapa encolhe um pouco, e os riscos novos entram por cima.
  function riscar(riscos, dt) {
    mirar(limpo);
    gl.enable(gl.BLEND);
    const k = Math.exp(-dt / 3.4);
    gl.blendColor(k, k, k, k);
    gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
    usar(apagar);
    cobrir();
    const total = Math.min(MAX_RISCOS * 6, riscos.length);
    if (total) {
      for (let i = 0; i < total; i++) lr.dados[i] = riscos[i];
      gl.blendEquation(gl.MAX);
      usar(risco);
      lr.desenhar(total / 6);
      gl.blendEquation(gl.FUNC_ADD);
    }
    gl.disable(gl.BLEND);
    riscos.length = 0;
  }

  function pintar(agua, forca, chegada) {
    n = 0;
    for (const g of agua.gotas) {
      const r = g.r * suave(limitar(chegada * 2.2 - g.f / 6.28));
      if (r > 0.3) poe(g.x, g.y, r, g.f, g.e, 0);
    }
    agua.rodo(poe);
    mirar(mapa);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    usar(gota);
    lg.desenhar(n);
    gl.disable(gl.BLEND);

    mirar(null);
    usar(compor, -1);
    gl.uniform1f(compor.u.uNevoa, forca * suave(chegada));
    gl.uniform1fv(compor.u.uFaixa, agua.frentes);
    cobrir();
  }

  function soltar() {
    [mapa, limpo, borrada, grao, lg, lr].forEach((a) => a?.soltar());
    gl.deleteTexture(cena);
    gl.deleteVertexArray(vazio);
    Object.values(prog).forEach(({ p }) => gl.deleteProgram(p));
  }

  return { medir, riscar, pintar, soltar };
}

/* ---------- módulo ---------- */

export function criarVidro(canvas, img, { reduzir = false } = {}) {
  const ajustar = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(devicePixelRatio, 1.5, 1400 / w);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    return true;
  };
  // Medir antes de pedir o contexto evita alocar a tela duas vezes.
  ajustar();
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
  // Um contexto devolvido depois de perdido volta sem extensões: elas são pedidas a cada partida.
  const flutuar = () => gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (!gl || !flutuar()) return null;

  const agua = criarAgua();
  const ponta = { x: 0, y: 0, dentro: false, arrasto: 0 };
  const elo = canvas.closest('a');
  let pintor = null, pronto = false, visivel = false, morto = false, vez = 0;
  let alvoV = 0, v = 0, chegada = reduzir ? 1 : 0, pedido = 0, antes = 0;
  canvas.style.visibility = 'hidden';
  canvas.style.touchAction = 'pan-y pinch-zoom';

  function medir() {
    if (!ajustar()) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    agua.medir(w, h);
    const mudou = pintor?.medir(w, h);
    if (!mudou || !pronto) return;
    agua.encher();
    // Trocar o tamanho apaga a tela; redesenhar já evita um quadro vazio.
    if (reduzir) pintarParado();
    else if (visivel) pintor.pintar(agua, nevoa(v), chegada);
  }

  function quadro(agora) {
    pedido = 0;
    const dt = Math.min((agora - antes) / 1000, 0.05);
    antes = agora;
    v += (alvoV - v) * (1 - Math.exp(-dt * 10));
    if (Math.abs(alvoV - v) < 0.0008) v = alvoV;
    agua.clima(v);
    agua.passo(dt);
    if (agua.enxuto()) {
      canvas.style.visibility = 'hidden';
      return;
    }
    chegada = Math.min(1, chegada + dt / 1.2);
    pintor.riscar(agua.riscos, dt);
    pintor.pintar(agua, nevoa(v), chegada);
    pedir();
  }

  function pedir() {
    if (pedido || !pronto || !pintor || !visivel || document.hidden || reduzir) return;
    if (agua.enxuto() && frente(alvoV, FAIXAS - 1) === 1) return;
    canvas.style.visibility = '';
    pedido = requestAnimationFrame(quadro);
  }

  async function aquecer(valendo) {
    agua.clima(0);
    agua.encher();
    for (let i = 0; i < AQUECER; i++) {
      agua.passo(1 / 15);
      pintor.riscar(agua.riscos, 1 / 15);
      if (i % 10 < 9) continue;
      await ceder();
      if (!valendo()) return false;
    }
    // Quem chega com a página já rolada encontra o vidro no ponto certo, sem ver gotas sumindo.
    agua.clima(v);
    for (let i = 0; i < 8; i++) {
      agua.passo(1 / 20);
      pintor.riscar(agua.riscos, 1 / 20);
    }
    return true;
  }

  // Parado, o vidro fica quase todo limpo: as gotas ficam e só as bordas guardam o embaçado.
  function pintarParado() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    agua.riscos.push(w * 0.14, h * 0.36, w * 0.86, h * 0.36, h * 0.3, 3);
    agua.riscos.push(w * 0.2, h * 0.7, w * 0.8, h * 0.7, h * 0.26, 3);
    pintor.riscar(agua.riscos, 0);
    pintor.pintar(agua, 0.8, 1);
    canvas.style.visibility = '';
  }

  // Tudo que custa caro fica fora do caminho da página: a compilação corre no driver, a imagem
  // encolhe fora do fio principal e a chuva de partida é simulada em pedaços.
  async function comecar() {
    const minha = ++vez;
    const valendo = () => minha === vez && !morto && !gl.isContextLost();
    await img.decode().catch(() => {});
    if (!valendo() || !img.naturalWidth || !flutuar()) return;
    const [imagem, prog] = await Promise.all([encolher(img), compilar(gl)]);
    if (valendo() && prog) pintor = criarPintor(gl, imagem, prog);
    else if (prog) Object.values(prog).forEach(({ p }) => gl.deleteProgram(p));
    imagem.close?.();
    while (valendo() && !ajustar()) await new Promise(requestAnimationFrame);
    if (!pintor || !valendo()) return;
    medir();
    if (!pronto && !(await aquecer(valendo))) return;
    pronto = true;
    if (reduzir) pintarParado();
    else pedir();
  }

  const riscarVidro = (e) => {
    if (!pronto) return;
    if (e.type === 'pointerdown') ponta.arrasto = 0;
    const juntos = e.getCoalescedEvents?.() ?? [];
    for (const p of juntos.length ? juntos : [e]) {
      if (!ponta.dentro) Object.assign(ponta, { x: p.offsetX, y: p.offsetY, dentro: true });
      if (e.buttons) ponta.arrasto += Math.hypot(p.offsetX - ponta.x, p.offsetY - ponta.y);
      agua.passarDedo(ponta.x, ponta.y, p.offsetX, p.offsetY);
      ponta.x = p.offsetX;
      ponta.y = p.offsetY;
    }
    pedir();
  };
  const tirar = () => { ponta.dentro = false; };
  // Riscar com o botão apertado não pode abrir nem arrastar o link que está por baixo.
  const segurar = (e) => { if (ponta.arrasto > 12) e.preventDefault(); };
  const naoArrastar = (e) => e.preventDefault();
  const perder = (e) => {
    e.preventDefault();
    cancelAnimationFrame(pedido);
    pedido = 0;
    pintor = null;
    canvas.style.visibility = 'hidden';
  };

  const olho = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel && pronto && !reduzir) {
      agua.clima(v);
      agua.encher();
    }
    pedir();
  });
  const regua = new ResizeObserver(medir);
  if (!reduzir) {
    canvas.addEventListener('pointerdown', riscarVidro);
    canvas.addEventListener('pointermove', riscarVidro);
    canvas.addEventListener('pointerleave', tirar);
    canvas.addEventListener('click', segurar);
    elo?.addEventListener('dragstart', naoArrastar);
  }
  canvas.addEventListener('webglcontextlost', perder);
  canvas.addEventListener('webglcontextrestored', comecar);
  document.addEventListener('visibilitychange', pedir);
  olho.observe(canvas);
  regua.observe(canvas);
  comecar();

  return {
    secar(novo) {
      alvoV = limitar(novo);
      if (!visivel) v = alvoV;
      pedir();
    },
    destruir() {
      morto = true;
      vez++;
      cancelAnimationFrame(pedido);
      olho.disconnect();
      regua.disconnect();
      canvas.removeEventListener('pointerdown', riscarVidro);
      canvas.removeEventListener('pointermove', riscarVidro);
      canvas.removeEventListener('pointerleave', tirar);
      canvas.removeEventListener('click', segurar);
      canvas.removeEventListener('webglcontextlost', perder);
      canvas.removeEventListener('webglcontextrestored', comecar);
      elo?.removeEventListener('dragstart', naoArrastar);
      document.removeEventListener('visibilitychange', pedir);
      pintor?.soltar();
      pintor = null;
      canvas.style.visibility = 'hidden';
    },
  };
}

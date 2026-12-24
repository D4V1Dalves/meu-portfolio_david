import { FONTES } from './base.js';

const novo = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const VOZES = [0, 1, 2, 3, 4];

// Escreve DAVID ocupando a caixa inteira, uma tipografia por letra, com o corte em faixas.
export function letreiro(x, cx, cy, w, h, { tiras = 6, desvio = 0, cor = '#05080b', vao = 0.016 } = {}) {
  const pesos = [1, 1.08, 1.08, 0.5, 1], total = 4.66, folga = w * vao, folha = novo(Math.ceil(w), Math.ceil(h)), f = folha.getContext('2d');
  f.fillStyle = cor;
  let px = 0;
  [...'DAVID'].forEach((ch, i) => {
    const lw = ((w - folga * 4) * pesos[i]) / total;
    f.font = FONTES[VOZES[i]];
    const m = f.measureText(ch), e = m.actualBoundingBoxLeft, c = m.actualBoundingBoxAscent;
    f.save();
    f.translate(px, 0);
    f.scale(lw / (e + m.actualBoundingBoxRight), h / (c + m.actualBoundingBoxDescent));
    f.fillText(ch, e, c);
    f.restore();
    px += lw + folga;
  });
  const t = h / tiras;
  for (let i = 0; i < tiras; i++) x.drawImage(folha, 0, i * t, w, t, cx + (i % 2 ? desvio : -desvio), cy + i * t, w, t + 0.5);
}

// Code 128 de verdade: qualquer leitor devolve o usuário do GitHub.
const C128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232';
export function barras(texto) {
  const v = [...texto].map((c) => c.charCodeAt(0) - 32);
  const soma = v.reduce((s, n, i) => s + n * (i + 1), 104) % 103;
  return [104, ...v, soma].map((n) => C128.slice(n * 6, n * 6 + 6)).join('') + '2331112';
}
export function barrasSvg(texto) {
  let x = 0, d = '';
  [...barras(texto)].forEach((n, i) => { if (i % 2 === 0) d += `M${x} 0h${n}v40h-${n}z`; x += +n; });
  return `<svg viewBox="0 0 ${x} 40" preserveAspectRatio="none"><path d="${d}"/></svg>`;
}

function encaixar(x, txt, cx, y, larg, fonte, estica) {
  x.save();
  x.font = fonte;
  if (estica && 'fontStretch' in x) x.fontStretch = estica;
  x.textAlign = 'left';
  const m = x.measureText(txt).width;
  x.translate(cx, y);
  x.scale(larg / m, 1);
  x.fillText(txt, 0, 0);
  x.restore();
}
function paragrafo(x, txt, cx, y, larg, linha) {
  let atual = '';
  for (const p of txt.split(' ')) {
    if (x.measureText(atual + p).width > larg) { x.fillText(atual.trim(), cx, y); y += linha; atual = ''; }
    atual += p + ' ';
  }
  x.fillText(atual.trim(), cx, y);
  return y + linha;
}

// O rótulo que toma o lugar do original quando a lata gira. A frente fica em 46% da largura.
export function desenharRotulo(escala = 1) {
  const W = 2060, H = 1680, cv = novo(W * escala, H * escala), x = cv.getContext('2d');
  x.scale(escala, escala);
  const ener = (p, t) => `${p} ${t}px "Anybody Variable"`, corpo = (p, t) => `${p} ${t}px "Instrument Sans Variable"`;
  x.fillStyle = '#f1f4f7'; x.fillRect(0, 0, W, H);
  letreiro(x, -90, -60, W * 0.62, H + 120, { tiras: 11, desvio: 42, cor: '#dfe6ec' });
  letreiro(x, W * 0.55, -60, W * 0.62, H + 120, { tiras: 11, desvio: 42, cor: '#dfe6ec' });

  x.fillStyle = '#05080b';
  for (let i = 0; i < 2; i++) encaixar(x, '+ FRONT-END + BACK-END + INSISTENTE + FÉ', (i * W) / 2 + 12, 98, W / 2 - 24, ener(900, 60), 'expanded');
  x.fillStyle = '#5cc8ef'; x.fillRect(0, 132, W, 12);

  const f = W * 0.46, L = 640;
  x.fillStyle = '#f1f4f7'; x.fillRect(f - L / 2 - 26, 200, L + 52, 1250);
  letreiro(x, f - L / 2, 220, L, 860, { tiras: 6, desvio: 6 });
  x.fillStyle = '#05080b'; encaixar(x, 'ZERO ENROLAÇÃO', f - L / 2, 1196, L, ener(900, 92), 'expanded');
  x.fillStyle = '#1b9fd0'; encaixar(x, 'FRONT-END E BACK-END', f - L / 2, 1272, L, ener(800, 56), 'expanded');
  x.fillStyle = '#05080b'; encaixar(x, 'Conteúdo: 1 dev', f - L / 2, 1400, L * 0.62, corpo(700, 60));
  letreiro(x, f + L * 0.2, 1330, L * 0.3, 92, { tiras: 3, desvio: 4 });

  const n = 1420, nl = 560;
  x.fillStyle = '#fff'; x.fillRect(n - 24, 240, nl + 48, 1180); x.strokeStyle = '#05080b'; x.lineWidth = 7; x.strokeRect(n - 24, 240, nl + 48, 1180);
  x.fillStyle = '#05080b'; encaixar(x, 'INFORMAÇÃO', n, 330, nl, ener(900, 86)); encaixar(x, 'NUTRICIONAL', n, 418, nl, ener(900, 86));
  x.fillRect(n, 446, nl, 16);
  const linhas = [['Interface', 'JavaScript, Three.js'], ['Sistema', 'Laravel, MySQL, Redis'], ['Servidor', 'Docker, Nginx, Linux'], ['Loja', 'Shopify, Tray'], ['Dia a dia', 'Git, Sentry, Postman'], ['IA', 'do rascunho à revisão'], ['Inglês', 'interm. superior'], ['Enrolação', '0 g']];
  linhas.forEach(([a, b], i) => {
    const y = 536 + i * 108;
    x.font = corpo(750, 42); x.textAlign = 'left'; x.fillText(a, n, y);
    x.font = corpo(450, 36); x.textAlign = 'right'; x.fillText(b, n + nl, y);
    x.fillRect(n, y + 32, nl, 4);
  });
  x.textAlign = 'left';

  x.font = ener(900, 62); x.fillText('Modo de usar', 60, 300);
  x.font = corpo(520, 40);
  let y = paragrafo(x, 'Conte o problema do seu jeito. Eu pergunto até entender. Você acompanha num link. Só paro quando fica bom.', 60, 372, 460, 54);
  x.font = ener(900, 62); x.fillText('Ingredientes', 60, y + 74);
  x.font = corpo(520, 40);
  paragrafo(x, 'Curiosidade, cafeína, insistente, fé e muita aba aberta. Pode conter traços de madrugada.', 60, y + 146, 460, 54);
  const cod = barras('D4V1Dalves'), mod = 460 / [...cod].reduce((s, c) => s + +c, 0);
  x.fillStyle = '#fff'; x.fillRect(40, 1080, 500, 330); x.fillStyle = '#05080b';
  let bx = 60; [...cod].forEach((c, i) => { if (i % 2 === 0) x.fillRect(bx, 1104, c * mod, 230); bx += c * mod; });
  x.font = corpo(650, 44); x.textAlign = 'center'; x.fillText('D4V1Dalves', 290, 1388);
  return cv;
}

// O que tem dentro da lata: código que sobe, desenhado em branco para o shader tingir.
export function desenharCodigo() {
  const cv = novo(1024, 1024), x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
  x.font = '700 31px Consolas, Menlo, monospace'; x.textBaseline = 'top';
  const linhas = ["Route::middleware('auth')->group(function () {", "    Route::apiResource('pedidos', PedidoController::class);", '});', '', 'class Pedido extends Model', '{', '    public function itens(): HasMany', '    {', '        return $this->hasMany(Item::class);', '    }', '}', '', 'SELECT cliente_id, SUM(total)', '  FROM pedidos', ' GROUP BY cliente_id;', '', "Cache::remember('vitrine', 600, fn () =>", '    Produto::destaque()->get());', '', 'server {', '    listen 443 ssl;', '    try_files $uri /index.php?$query_string;', '}', '', 'docker compose up -d --build', 'php artisan queue:work --tries=3', ''];
  linhas.forEach((l, i) => { x.globalAlpha = i % 5 === 2 ? 0.55 : 1; x.fillStyle = '#fff'; x.fillText(l, 18, 8 + i * 37.9); });
  return cv;
}

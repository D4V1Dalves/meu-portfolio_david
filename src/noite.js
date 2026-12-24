import { $, faixa, mistura, prende, suave } from './base.js';
import { aoMedir, caixa, estado, tela } from './secoes.js';
import { palco } from './palco.js';

// Presidente Prudente, no horário de Brasília.
const LAT = (-22.1256 * Math.PI) / 180, LON = -51.3889, FUSO = -180, INICIO = -60;

const naCidade = (opcoes, data) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', hourCycle: 'h23', ...opcoes }).format(data);
export const horaNaCidade = (data = new Date()) => naCidade({ hour: '2-digit', minute: '2-digit' }, data);

// Minutos depois da meia-noite em que o sol nasce (equações solares da NOAA).
export function nascerDoSol(data = new Date()) {
  const [a, m, d] = naCidade({ year: 'numeric', month: '2-digit', day: '2-digit' }, data).split('-').map(Number);
  const { sin, cos, tan, acos, PI } = Math, dia = (Date.UTC(a, m - 1, d) - Date.UTC(a, 0, 1)) / 864e5, g = ((2 * PI) / 365) * (dia - 0.25);
  const equacao = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const dec = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g);
  const ha = (acos(cos((90.833 * PI) / 180) / (cos(LAT) * cos(dec)) - tan(LAT) * tan(dec)) * 180) / PI;
  return 720 - 4 * (LON + ha) - equacao + FUSO;
}

export function relogio(min) {
  const m = Math.floor(((min % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// [seção, fração da noite, avanço dentro da seção]. O 1 é o instante em que o sol aparece.
const MARCOS = [
  ['inicio', 0, 0], ['energia', 0.03, 0], ['sobre', 0.19, 0], ['projetos', 0.25, 0], ['irriga', 0.28, 0], ['nogueira', 0.37, 0], ['fuel', 0.46, 0],
  ['quadro', 0.55, 0], ['laboratorio', 0.59, 0], ['ferramentas', 0.75, 0], ['contato', 0.9, 0], ['contato', 1, 0.36], ['bomdia', 1.13, 0],
];
let pontos = [];
aoMedir(() => {
  pontos = MARCOS.flatMap(([id, f, p]) => {
    const c = caixa(id);
    return c ? [[c.topo + p * Math.max(0, c.alt - tela.h), f]] : [];
  });
});

function pixel(f) {
  if (pontos.length < 2) return 0;
  let i = 0;
  while (i < pontos.length - 2 && f > pontos[i + 1][1]) i++;
  const [ya, a] = pontos[i], [yb, b] = pontos[i + 1];
  return mistura(ya, yb, faixa(f, a, b));
}

function fracao(y) {
  if (pontos.length < 2) return 0;
  let i = 0;
  while (i < pontos.length - 2 && y > pontos[i + 1][0]) i++;
  const [ya, a] = pontos[i], [yb, b] = pontos[i + 1];
  return mistura(a, b, faixa(y, ya, yb));
}

// Cor da barra do navegador no celular, da noite ao dia.
const CEU = [[0, 0, 0], [18, 22, 58], [58, 74, 130], [138, 182, 220]];

export function criarNoite() {
  const mostrador = $('.relogio'), raiz = document.documentElement, tema = $('meta[name=theme-color]'), fim = nascerDoSol();
  const rolos = [0, 1, 2, 3].map((n) => {
    const el = document.createElement('span');
    el.className = 'rolo';
    el.innerHTML = `<span>${[...'0123456789'].map((d) => `<i>${d}</i>`).join('')}</span>`;
    if (n === 2) mostrador.append(Object.assign(document.createElement('b'), { textContent: ':' }));
    mostrador.append(el);
    return el.firstElementChild;
  });
  let ultimo = '', tom = -1;

  // A régua da noite: uma marca por quarto de hora, o número em cada hora cheia e o sol no fim.
  const regua = document.createElement('div'), marca = document.createElement('i'), dur = fim - INICIO;
  regua.className = 'regua';
  regua.setAttribute('aria-hidden', 'true');
  const horas = [];
  for (let m = 0; m <= dur; m += 15) {
    const cheia = (m + INICIO) % 60 === 0, el = document.createElement(cheia ? 'button' : 'span');
    el.className = cheia ? 'regua__hora' : 'regua__traco';
    el.style.top = `${(m / dur) * 100}%`;
    if (cheia) {
      el.type = 'button'; el.tabIndex = -1; el.textContent = String(Math.round(((m + INICIO) / 60 + 24) % 24)).padStart(2, '0');
      el.addEventListener('click', () => irPara(pixel(m / dur)));
      horas.push(el);
    }
    regua.append(el);
  }
  const sol = Object.assign(document.createElement('button'), { type: 'button', tabIndex: -1, className: 'regua__sol', title: `O sol nasce às ${relogio(fim)}` });
  sol.style.top = '100%';
  sol.addEventListener('click', () => irPara(pixel(1)));
  marca.className = 'regua__agora';
  regua.append(sol, marca);
  document.body.append(regua);
  let irPara = (y) => scrollTo(0, y);

  function quadro() {
    const f = fracao(tela.y), ct = estado('contato'), bd = estado('bomdia'), hora = relogio(mistura(INICIO, fim, f));
    if (hora !== ultimo) {
      ultimo = hora;
      [...hora.replace(':', '')].forEach((d, i) => { rolos[i].style.transform = `translateY(${-d}em)`; });
    }

    const manha = suave(faixa(ct.p, 0.3, 0.94)), sobe = faixa(ct.p, 0.27, 0.96);
    palco.manha = manha;
    palco.sol.y = mistura(-0.2, tela.w < 760 ? 0.66 : 0.62, 1 - (1 - sobe) ** 1.7) + bd.e * 0.22;
    raiz.classList.toggle('dia', manha > 0.74);

    const t = Math.round(manha * 12);
    if (t !== tom) {
      tom = t;
      const q = (t / 12) * 3, i = Math.min(2, Math.floor(q));
      tema.content = `rgb(${CEU[i].map((v, k) => Math.round(mistura(v, CEU[i + 1][k], q - i))).join(',')})`;
    }
    const k = prende(f).toFixed(4);
    if (marca._k !== k) { marca._k = k; marca.style.transform = `translateY(${(k * regua.clientHeight).toFixed(1)}px)`; }
    return prende(f);
  };
  quadro.aoIr = (f) => { irPara = f; };
  return quadro;
}

import gsap from 'gsap';
import { $, mistura, prende, reduzir } from './base.js';

// O carregamento é o último minuto antes das 23h: os segundos são o progresso de verdade.
const N = 7, CHAVE = 'madrugada';

export function criarAbertura() {
  const caixa = $('.abertura');
  if (reduzir) { caixa.remove(); return { avanco() {}, abrir: async () => {} }; }
  let voltou = false;
  try { voltou = !!sessionStorage.getItem(CHAVE); sessionStorage.setItem(CHAVE, '1'); } catch { /* navegação privada */ }

  let mostrada = '';
  const escrever = (s) => {
    const txt = s >= 60 ? '23:00' : `22:59:${String(Math.floor(s)).padStart(2, '0')}`;
    if (txt === mostrada) return;
    mostrada = txt;
    const letras = [...txt].map((c) => `<i class="${c === ':' ? 'dois' : ''}">${c}</i>`).join('');
    tiras.forEach((t) => { t.firstElementChild.innerHTML = letras; });
  };
  const tiras = Array.from({ length: N }, (_, i) => {
    const t = document.createElement('div');
    t.className = 'abertura__tira';
    t.style.cssText = `top:${(i * 100) / N}%;height:calc(${100 / N}% + 1px)`;
    t.innerHTML = `<p class="abertura__hora" style="top:${-i * 100}%;height:${N * 100}%"></p>`;
    return t;
  });
  caixa.replaceChildren(...tiras);
  caixa.classList.add('viva');
  escrever(0);

  const minimo = voltou ? 0.45 : 1.5, inicio = performance.now();
  let alvo = 0, visto = 0, fim;
  const cheio = new Promise((r) => { fim = r; });
  const passo = () => {
    const tempo = prende((performance.now() - inicio) / 1000 / minimo);
    visto = mistura(visto, Math.min(alvo, tempo), 0.16);
    if (visto > 0.985 && alvo >= 1 && tempo >= 1) { gsap.ticker.remove(passo); escrever(60); fim(); return; }
    escrever(visto * 60);
  };
  gsap.ticker.add(passo);

  return {
    avanco: (v) => { alvo = Math.max(alvo, v); },
    async abrir(aoAbrir) {
      await cheio;
      await gsap.delayedCall(voltou ? 0.05 : 0.38, () => {});
      gsap.delayedCall(0.28, aoAbrir);
      await gsap.to(tiras, { xPercent: (i) => (i % 2 ? 101 : -101), duration: 0.95, ease: 'expo.inOut', stagger: 0.035 });
      caixa.remove();
    },
  };
}

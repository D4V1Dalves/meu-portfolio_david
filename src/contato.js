import { $, $$, reduzir } from './base.js';
import { estado } from './secoes.js';
import { tocar } from './faixas.js';
import { palco } from './palco.js';
import { horaNaCidade, nascerDoSol, relogio } from './noite.js';

const EMAIL = 'daviaze0484@gmail.com';

export function criarContato(aoSoar) {
  const sec = $('#contato'), chamada = $('.chamada', sec), titulo = $$('.titulo [data-faixas]', sec), aviso = $('.contato__aviso', sec), agora = $('.bomdia__agora');

  let some = 0;
  async function abrirLata() {
    palco.abrir();
    aoSoar?.('lata-abrir');
    try {
      await navigator.clipboard.writeText(EMAIL);
      aviso.textContent = 'E-mail copiado. Agora é com você.';
    } catch {
      aviso.textContent = `Não consegui copiar. O e-mail é ${EMAIL}`;
    }
    clearTimeout(some);
    some = setTimeout(() => { aviso.textContent = ''; }, 6000);
  }
  $('.botao--copiar', sec).addEventListener('click', abrirLata);
  $('.contato__lata', sec).addEventListener('click', abrirLata);

  const contar = () => {
    const hora = horaNaCidade(), sol = relogio(nascerDoSol());
    $('.contato__sol', sec).textContent = `Hoje o sol ${hora > sol ? 'nasceu' : 'nasce'} às ${sol} em Presidente Prudente`;
    agora.textContent = `Em Presidente Prudente são ${hora} agora.`;
  };
  contar();
  setInterval(contar, 15000);

  let tocouSol = false;
  return () => {
    const { e, v } = estado('contato');
    titulo.forEach((t, i) => tocar(t, e > 0.62 + i * 0.12));
    if (!v) return;
    // O título só aparece por inteiro onde a luz bate; de manhã, aparece todo.
    if (!reduzir) {
      chamada.style.setProperty('--lx', `${palco.luz.x.toFixed(1)}px`);
      chamada.style.setProperty('--ly', `${palco.luz.y.toFixed(1)}px`);
    }
    chamada.style.setProperty('--resto', (0.5 + 0.5 * Math.min(1, palco.manha * 2.5)).toFixed(3));
    if (palco.manha > 0.12 && !tocouSol) { tocouSol = true; aoSoar?.('sol'); }
    if (palco.manha === 0) tocouSol = false;
  };
}

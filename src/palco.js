// O que a página escreve e a cena 3D lê. Um objeto só, para os dois andarem no mesmo quadro.
export const palco = {
  neon: 0,                     // brilho da placa "no ar"
  experimento: null,           // experimento aberto no laboratório
  rolo: null,                  // { x, y, alt, k } em pixels: a lata desenrolando o rótulo
  manha: 0,                    // 0 noite, 1 dia
  sol: { x: 0.5, y: -0.25 },   // posição do sol na tela, de 0 a 1
  luz: { x: 0.5, y: 0.8 },     // onde está a luz do ponteiro, em pixels
  abrir: () => {},             // abre a lata no contato
};

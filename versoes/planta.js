// A planta da máquina: onde fica cada peça, em milímetros, com o zero no canto de cima à esquerda do corpo.
// O 3D e o CSS montam a calculadora a partir daqui, e os botões HTML também: por isso os três sempre batem.
//
//   planta('definitiva', { deitada: true })   → a de mesa, com funções à esquerda e números à direita
//   planta('definitiva', { altura: 176 })     → a de mão, esticada para caber em 176 mm de tela

import { VERSOES } from './teclados.js';

const entre = (a, b, t) => a + (b - a) * t;
const peca = (x, y, w, h, r = 1) => ({ x, y, w, h, r }); // x e y são o centro da peça
const larga = (t) => t.alt - 1; // quantas linhas a mais a tecla ocupa

function deitada(teclas) {
  return {
    L: 199, A: 123, raio: 12, esp: 15, papel: 82,
    fenda: peca(141.5, 5.4, 86, 2.2, 1.1), vidro: peca(141.5, 29, 95, 33, 3.2), lcd: peca(141.5, 29, 88.4, 26.4),
    solar: peca(67, 18.7, 38, 12.4, 1.6), marca: { x: 10, y: 17.6, corpo: 5.4, linhas: 2 },
    chave: peca(48, 41.6, 76, 7.4, 2.4), rotulo: 32, ano: 35.7, etiqueta: peca(99.5, 61.5, 116, 78, 3),
    teclas: teclas.map((t) => {
      const y = 58.7 + 16 * (t.lin % 4);
      if (t.lin > 3) return { ...t, ...peca(102.5 + 19.5 * t.col, y + 8 * larga(t), 17, 13.4 + 16 * larga(t), 3.2) };
      const h = t.id === 'on' ? 12.4 : t.cor === 'amarela' ? 8.2 : 9.8;
      return { ...t, ...peca(16.6 + 15.7 * t.col, y, 13.2, h, t.cor === 'clara' ? 2.7 : h / 2) };
    }),
  };
}

// De baixo (152 mm) a alto (184 mm): tela curta aperta as teclas de número até 44 px, tela comprida dá folga ao polegar.
function emPe(teclas, altura) {
  const t = Math.min(1, Math.max(0, (altura - 152) / 32)), topo = 8.2, cristal = entre(18.8, 24.8, t), vidro = 7.8 + cristal + 2.8;
  const f = entre(11.7, 12.2, t), d = entre(11.9, 16.8, t), base = topo + vidro, y0 = base + 14.7 + entre(2.6, 3.6, t) + (f - 2.3) / 2, y1 = y0 + 3 * f + (f - 2.3) / 2 + entre(3, 4, t) + (d - 2.4) / 2, A = y1 + 3 * d + (d - 2.4) / 2 + entre(4.7, 6.5, t);
  return {
    L: 92, A, raio: 9, esp: 15, papel: 64,
    fenda: peca(52.2, 4.6, 68, 2, 1), vidro: peca(46, topo + vidro / 2, 78.6, vidro, 2.8), lcd: peca(46, topo + 7.8 + cristal / 2, 73, cristal),
    solar: peca(26.8, topo + 4.1, 34, 4.6, 0.8), marca: { x: 82.2, y: topo + 5.3, corpo: 3.4, linhas: 1 },
    chave: peca(46, base + 11.6, 78.6, 6.6, 2.2), rotulo: base + 3.7, ano: base + 6.9, etiqueta: peca(46, A / 2, 78, 120, 3),
    teclas: teclas.map((k) => {
      const x = 13.6 + 16.2 * k.col;
      if (k.lin > 3) return { ...k, ...peca(x, y1 + d * (k.lin - 4) + (d / 2) * larga(k), 13.8, d - 2.4 + d * larga(k), 3) };
      const h = k.id === 'on' ? f - 1.2 : k.cor === 'amarela' ? f - 3.4 : f - 2.3;
      return { ...k, ...peca(x, y0 + f * k.lin, 13.8, h, k.cor === 'clara' ? 2.6 : h / 2) };
    }),
  };
}

const antiga = (teclas) => ({
  L: 89, A: 125, raio: 5, esp: 12, papel: 0, vidro: peca(44.5, 13.4, 78, 15, 2), lcd: peca(44.5, 13.4, 77.2, 14.2),
  chave: peca(44.5, 33.3, 78, 6.8, 1.4), rotulo: 24.7, ano: 28, etiqueta: peca(44.5, 62.5, 80, 100, 2),
  teclas: teclas.map((t) => ({ ...t, ...peca(14.1 + 20.27 * t.col, 49 + 20.4 * t.lin, 17.2, 17.6, 1.6) })),
});

const realista = (teclas) => ({
  L: 84, A: 156, raio: 13, esp: 14.5, papel: 0, vidro: peca(42, 35.6, 69, 20.6, 7), lcd: peca(42, 35.6, 55, 12.8), solar: peca(27, 14.2, 33, 11.6, 2),
  marca: { x: 73, y: 14.2, corpo: 4.6, linhas: 2 }, chave: peca(42, 58.2, 72, 6.6, 2.2), rotulo: 49.7, ano: 52.9, etiqueta: peca(42, 78, 74, 128, 3),
  teclas: teclas.map((t) => {
    const x = 15.4 + 17.73 * t.col, y = 88 + 14.1 * (t.lin - 1);
    if (t.id === 'on') return { ...t, ...peca(x, 71.6, 14.4, 14.4, 7.2) };
    if (t.cor === 'amarela') return { ...t, ...peca(x, 75.4, 14.4, 6.8, 3.4) };
    return { ...t, ...peca(x, y + 7.05 * larga(t), 14.4, 11.6 + 14.1 * larga(t), 3.2) };
  }),
});

/** @returns a planta: L e A (corpo), teclas, vidro, lcd, chave e, quando existem, solar, fenda, papel, marca e etiqueta */
export function planta(versao, { deitada: mesa = false, altura = 180 } = {}) {
  const { teclas } = VERSOES[versao];
  const p = { original: antiga, otimizada: antiga, realista, definitiva: mesa ? deitada : (t) => emPe(t, altura) }[versao](teclas);
  return { versao, deitada: mesa && versao === 'definitiva', solar: null, fenda: null, marca: null, ...p, chave: { ...p.chave, passo: p.chave.w / 4 } };
}

/** O rótulo acompanha o tamanho da tecla: cheio na de mesa, um pouco menor na de mão. */
export function escala({ id, cor, w, h }) {
  const cheia = cor === 'amarela' ? [13.2, 8.2] : cor === 'clara' ? [13.2, 9.8] : id === 'on' ? [13.2, 12.4] : [17, 13.4];
  return Math.min(1, h / cheia[1], (w / cheia[0]) * 1.16) * (id === 'apaga' ? 1.25 : 1);
}

/** Quanto sobra em volta de cada tecla: a área de toque vai até o meio do vão, para o dedo nunca cair no vazio. */
export const FOLGA = 1.2;
/** A área de toque. A tecla baixinha de memória ganha a altura das vizinhas (na realista, o nome acima dela também vale). */
export function toque(p, t) {
  if (t.cor === 'amarela' && p.versao === 'realista') return peca(t.x, t.y - 2.4, t.w + 2 * FOLGA, 14);
  return peca(t.x, t.y, t.w + 2 * FOLGA, (t.cor === 'amarela' ? p.teclas.find((x) => x.cor === 'clara').h : t.h) + 2 * FOLGA);
}

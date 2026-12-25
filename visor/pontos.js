// As letras do visor: matriz de 5 × 7 pontos, como nos visores de cristal líquido com texto.
//
// Cada letra são cinco colunas; cada coluna é um número em que o bit 0 é o ponto de cima. O acento não tem desenho
// próprio para cada letra: a letra vem sem ele (normalize) e os pontos do acento entram por cima.

const ASCII = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649552250 0005030000 001C224100 0041221C00 14083E0814 08083E0808 0050300000 0808080808 0060600000 2010080402 '
  + '3E4141413E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 '
  + '324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090901 3E4149497A 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F020C027F 7F0408107F 3E4141413E '
  + '7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 3F4038403F 6314081463 0708700807 6151494543 007F414100 0204081020 0041417F00 0402010204 4040404040 '
  + '0001020400 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 0C5252523E 7F08040478 00447D4000 2040443D00 7F10284400 00417F4000 7C04180478 7C08040478 3844444438 '
  + '7C14141408 081414187C 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 0C5050503C 4464544C44 0008364100 00007F0000 0041360800 1008081008';
const OUTRAS = {
  '×': '2214081422', '÷': '08082A0808', '−': '0808080808', '√': '1020780701', π: '047C047C44', '°': '0002050200', º: '0002050200', '·': '0000080000', '•': '0018180000', '≈': '2412362412', µ: '7C2020103C',
  '⁰': '000E110E00', '¹': '00121F1000', '²': '0019151200', '³': '0011150A00', '⁴': '0007041F00', '⁵': '0017150900', '⁶': '001E150800', '⁷': '0001190700', '⁸': '001F151F00', '⁹': '0002150F00', '⁻': '0004040400',
  '“': '0007000700', '”': '0007000700', '…': '4000400040', ı: '00447C4000',
};
const ACENTOS = { '\u0301': '0000020100', '\u0300': '0001020000', '\u0302': '0002010200', '\u0303': '0201020100', '\u0308': '0001000100', '\u0327': '0000C00000' };

const colunas = (h) => h.match(/../g).map((x) => parseInt(x, 16));
const LETRAS = new Map(ASCII.split(' ').map((h, i) => [String.fromCharCode(32 + i), colunas(h)]));
for (const [c, h] of Object.entries(OUTRAS)) LETRAS.set(c, colunas(h));
for (const c of 'áàâãäéêíóôõöúüç') {
  const [base, ...marcas] = c.normalize('NFD');
  LETRAS.set(c, LETRAS.get(base === 'i' ? 'ı' : base).map((v, i) => marcas.reduce((s, m) => s | colunas(ACENTOS[m])[i], v)));
}
const FALTA = colunas('7F4141417F');
/** Cinco colunas de pontos para a letra; maiúscula acentuada sai sem o acento, como nos visores de verdade. */
export const letra = (c) => LETRAS.get(c) ?? LETRAS.get(c.normalize('NFD')[0]) ?? FALTA;

/** Largura do texto quando cada ponto mede `p`. */
export const largura = (texto, p) => Math.max(0, [...texto].length * 6 - 1) * p;

/** Escreve com a base em y. `p` é o lado do ponto com o vão; ele é arredondado para o pixel da tela, senão os pontos borram. */
export function escrever(ctx, texto, x, y, p, cor, lado = 'left') {
  const k = ctx.getTransform().a || 1;
  p = Math.max(1, Math.round(p * k)) / k;
  if (lado === 'right') x -= largura(texto, p);
  x = Math.round(x * k) / k; y = Math.round((y - 7 * p) * k) / k;
  const cheio = p * k > 2 ? p - 1 / k * Math.max(0.6, p * k * 0.14) : p;
  ctx.fillStyle = cor;
  [...texto].forEach((c, i) => letra(c).forEach((v, col) => { for (let lin = 0; lin < 8; lin++) if ((v >> lin) & 1) ctx.fillRect(x + (i * 6 + col) * p, y + lin * p, cheio, cheio); }));
}
/** O tamanho de ponto que `escrever` vai usar de fato. */
export const ponto = (ctx, p) => { const k = ctx.getTransform().a || 1; return Math.max(1, Math.round(p * k)) / k; };

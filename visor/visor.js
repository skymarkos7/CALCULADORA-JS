// O visor, pintado num canvas 2D. Serve para a página em CSS e serve de textura para o 3D.
//
//   pintarVisor(ctx, largura, altura, aparelho.visor, { tipo: 'cristal', luz: 1, varredura: 0 })
//
// O número grande tem sete traços por algarismo; a conta e os avisos saem em pontinhos (veja pontos.js).
// tipo 'cinza' é o das duas primeiras versões (algarismo branco em Times); 'cristal' é cristal líquido de verdade:
// cada algarismo tem sete traços, e os apagados ficam de leve no fundo, como no visor de plástico.
// luz (0 a 1) é a célula solar; varredura (0 a 1) acende todos os traços ao ligar.

import { escrever, largura, ponto } from './pontos.js';

//   aaa
//  f   b
//   ggg
//  e   c
//   ddd
const TRACOS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '−': 'g', '-': 'g', ' ': '',
  A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', F: 'aefg', N: 'ceg', a: 'abcdeg', r: 'eg', o: 'cdeg', I: 'ef', n: 'ceg', f: 'aefg', i: 'c', t: 'defg', y: 'bcdfg',
};

function traco(ctx, s, w, h, e) {
  const m = h / 2, espelhaX = 'bc'.includes(s), espelhaY = 'dec'.includes(s);
  const forma = 'ad'.includes(s) ? [[0.35 * e, 0], [w - 0.35 * e, 0], [w - 1.3 * e, e], [1.3 * e, e]]
    : s === 'g' ? [[0.6 * e, m], [1.15 * e, m - e / 2], [w - 1.15 * e, m - e / 2], [w - 0.6 * e, m], [w - 1.15 * e, m + e / 2], [1.15 * e, m + e / 2]]
      : [[0, 0.5 * e], [e, 1.45 * e], [e, m - 0.72 * e], [0.45 * e, m - 0.17 * e], [0, m - 0.5 * e]];
  ctx.beginPath();
  for (const [x, y] of forma) ctx.lineTo(espelhaX ? w - x : x, espelhaY ? h - y : y);
  ctx.closePath();
  ctx.fill();
}

/** Separa "1.234,5" em casas: ponto e vírgula moram no rodapé da casa anterior, não ocupam casa própria. */
function casas(texto) {
  const r = [];
  for (const c of texto) {
    if ('.,'.includes(c) && r.length) r.at(-1).sinal = c;
    else if (c in TRACOS || ':/'.includes(c)) r.push({ c }); else return null; // tem letra que sete traços não escrevem
  }
  return r;
}

function algarismos(ctx, texto, x, y, w, h, tinta, fundo, minimo) {
  const cs = casas(texto);
  if (!cs) { // "MCMXCIV", "sim"
    let p = h / 8.5; while (largura(texto, ponto(ctx, p)) > w && p > h / 30) p *= 0.92;
    escrever(ctx, texto, x + w, y + h * 0.95, p, tinta, 'right');
    return;
  }
  const n = Math.max(minimo, cs.length), passo = w / n, larg = passo * 0.72, alt = Math.min(h, larg * 1.95), e = larg * 0.2;
  for (let k = 0; k < n; k++) {
    const casa = cs[cs.length - 1 - k];
    ctx.save();
    ctx.translate(x + w - (k + 1) * passo + passo * 0.12, y + h - alt);
    ctx.transform(1, 0, -0.06, 1, alt * 0.06, 0); // a inclinação de sempre
    const acesos = casa ? TRACOS[casa.c] ?? '' : '', px = larg + e * 0.45;
    ctx.fillStyle = fundo;
    for (const s of 'abcdefg') if (!acesos.includes(s)) traco(ctx, s, larg, alt, e);
    if (!casa?.sinal) ctx.fillRect(px, alt - e, e, e);
    ctx.fillStyle = tinta;
    for (const s of acesos) traco(ctx, s, larg, alt, e);
    if (casa?.sinal) { ctx.fillRect(px, alt - e, e, e); if (casa.sinal === ',') { ctx.beginPath(); ctx.moveTo(px, alt - 0.1 * e); ctx.lineTo(px + e, alt - 0.1 * e); ctx.lineTo(px + 0.1 * e, alt + 1.1 * e); ctx.fill(); } }
    if (casa?.c === ':') for (const q of [0.3, 0.65]) ctx.fillRect(larg / 2 - e / 2, alt * q, e, e);
    if (casa?.c === '/') { ctx.beginPath(); ctx.moveTo(larg * 0.62, alt * 0.08); ctx.lineTo(larg * 0.62 + e, alt * 0.08); ctx.lineTo(larg * 0.3 + e, alt * 0.92); ctx.lineTo(larg * 0.3, alt * 0.92); ctx.fill(); }
    ctx.restore();
  }
}

export function pintarVisor(ctx, L, A, v, { tipo = 'cristal', luz = 1, varredura = 0 } = {}) {
  ctx.clearRect(0, 0, L, A);
  if (tipo === 'cinza') {
    ctx.fillStyle = 'rgb(154,154,154)'; ctx.fillRect(0, 0, L, A);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    let t = A * 0.92; do ctx.font = `bold ${t}px "Times New Roman", Times, serif`; while (ctx.measureText(v.texto).width > L * 0.97 && (t *= 0.95) > 8);
    ctx.fillText(v.texto, L * 0.99, A * 0.54);
    return;
  }
  const fundo = ctx.createLinearGradient(0, 0, 0, A);
  fundo.addColorStop(0, '#9fac97'); fundo.addColorStop(1, '#b3bea9');
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, L, A);
  const cor = (a) => `rgba(20,27,24,${a})`, tinta = cor(0.92 * luz * (v.previa ? 0.8 : 1)), forte = cor(0.92 * luz), fraco = cor(0.045 + 0.85 * varredura);
  const M = L * 0.035;
  if (v.angulo === null) return void algarismos(ctx, v.texto, M, A * 0.14, L - 2 * M, A * 0.72, tinta, fraco, 8); // realista: só os algarismos

  if (v.grafico) {
    const { pontos, colunas, linhas, x0, x1 } = v.grafico, px = L / colunas, py = A / linhas;
    pontos.forEach((q, i) => { if (q) { ctx.fillStyle = q === 2 ? forte : cor(0.34 * luz); ctx.fillRect((i % colunas) * px, Math.floor(i / colunas) * py, px * 0.88, py * 0.88); } });
    const etiqueta = (t, p, y) => { // apaga os pontos por baixo, para a letra não brigar com a curva
      p = ponto(ctx, p); ctx.fillStyle = fundo; ctx.fillRect(0, y - 9 * p, M + largura(t, p) + 3 * p, 12 * p);
      escrever(ctx, t, M, y, p, forte);
    };
    etiqueta(`y = ${v.expressao}`, A * 0.0125, A * 0.13); etiqueta(`x de ${x0} a ${x1}`.replaceAll('-', '−'), A * 0.0105, A * 0.955);
    return;
  }
  // linha dos avisos
  const aviso = (t, ligado, x) => escrever(ctx, t, x, A * 0.125, A * 0.0105, ligado ? forte : fraco);
  aviso('M', v.memoria, M); aviso('GRAU', v.ligada && v.angulo === 'grau', M + L * 0.06); aviso('RAD', v.ligada && v.angulo === 'rad', M + L * 0.16); aviso('≈', v.aprox, M + L * 0.24);
  // a conta, com o cursor; se não couber, encolhe e depois corre para acompanhar quem digita
  let p = ponto(ctx, A * 0.0205); const cabe = L - 2 * M;
  for (const menor of [0.0165, 0.0135]) if (largura(v.expressao, p) > cabe) p = ponto(ctx, A * menor);
  const cur = v.cursor ?? 0, corre = Math.max(0, Math.min(largura(v.expressao, p) + p - cabe, cur * 6 * p - cabe * 0.8)), base = A * 0.325;
  ctx.save(); ctx.beginPath(); ctx.rect(M - p, 0, cabe + 2 * p, A); ctx.clip();
  escrever(ctx, v.expressao, M - corre, base, p, forte);
  if (v.cursor !== null) { ctx.fillStyle = forte; ctx.fillRect(M - corre + (cur * 6 - 1) * p, base - 8 * p, Math.max(p * 0.7, 1), 9 * p); }
  ctx.restore();
  // o resultado; unidade e expoente dividem a largura com ele
  let direita = L - M;
  if (v.unidade) { let u = A * 0.021; while (largura(v.unidade, ponto(ctx, u)) > L * 0.26 && u > A * 0.009) u *= 0.9; escrever(ctx, v.unidade, direita, A * 0.81, u, forte, 'right'); direita -= largura(v.unidade, ponto(ctx, u)) + L * 0.022; }
  if (v.expoente !== null) { const n = String(v.expoente).replace('-', '−'), lar = L * 0.045 * n.length; algarismos(ctx, n, direita - lar, A * 0.41, lar, A * 0.2, tinta, 'transparent', 1); escrever(ctx, '×10', direita - lar - L * 0.004, A * 0.81, A * 0.0125, forte, 'right'); direita -= lar + L * 0.075; }
  algarismos(ctx, v.texto, M, A * 0.41, direita - M, A * 0.4, tinta, fraco, v.unidade || v.expoente !== null ? 9 : 12);
  if (v.detalhe) { let d = A * 0.0125; while (largura(v.detalhe, ponto(ctx, d)) > cabe && d > A * 0.006) d *= 0.9; escrever(ctx, v.detalhe, L - M, A * 0.955, d, forte, 'right'); }
}

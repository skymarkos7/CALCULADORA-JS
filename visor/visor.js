// O visor, pintado num canvas 2D. Serve para a página em CSS e serve de textura para o 3D.
//
//   pintarVisor(ctx, largura, altura, aparelho.visor, { tipo: 'cristal', luz: 1, varredura: 0 })
//
// tipo 'cinza' é o das duas primeiras versões (algarismo branco em Times); 'cristal' é cristal líquido de verdade:
// cada algarismo tem sete traços, e os apagados ficam de leve no fundo, como no visor de plástico.
// luz (0 a 1) é a célula solar; varredura (0 a 1) acende todos os traços ao ligar.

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
    ctx.fillStyle = tinta; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    let t = h; do ctx.font = `600 ${t}px ui-monospace, Menlo, Consolas, monospace`; while (ctx.measureText(texto).width > w && (t *= 0.92) > 6);
    ctx.fillText(texto, x + w, y + h * 0.9);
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

  const letra = (t, px, x, y, c = forte, lado = 'left', peso = 500) => { ctx.font = `${peso} ${px}px ui-monospace, Menlo, Consolas, monospace`; ctx.fillStyle = c; ctx.textAlign = lado; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); };
  if (v.grafico) {
    const { pontos, colunas, linhas, x0, x1 } = v.grafico, px = L / colunas, py = A / linhas;
    pontos.forEach((q, i) => { if (q) { ctx.fillStyle = q === 2 ? forte : cor(0.34 * luz); ctx.fillRect((i % colunas) * px, Math.floor(i / colunas) * py, px * 0.88, py * 0.88); } });
    const etiqueta = (t, px, y) => { // apaga os pontos por baixo, para a letra não brigar com a curva
      ctx.font = `600 ${px}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillStyle = fundo; ctx.fillRect(0, y - px, M + ctx.measureText(t).width + px * 0.6, px * 1.35);
      letra(t, px, M, y, forte, 'left', 600);
    };
    etiqueta(`y = ${v.expressao}`, A * 0.105, A * 0.13); etiqueta(`x de ${x0} a ${x1}`.replaceAll('-', '−'), A * 0.085, A * 0.955);
    return;
  }
  // linha dos avisos
  const aviso = (t, ligado, x) => letra(t, A * 0.088, x, A * 0.13, ligado ? forte : fraco, 'left', 700);
  aviso('M', v.memoria, M); aviso('GRAU', v.ligada && v.angulo === 'grau', M + L * 0.07); aviso('RAD', v.ligada && v.angulo === 'rad', M + L * 0.19); aviso('≈', v.aprox, M + L * 0.29);
  // a conta, com o cursor; se não couber, encolhe e depois corre para acompanhar quem digita
  let px = A * 0.17; const cabe = L - 2 * M;
  do ctx.font = `500 ${px}px ui-monospace, Menlo, Consolas, monospace`; while (ctx.measureText(v.expressao).width > cabe && (px *= 0.94) > A * 0.11);
  const um = ctx.measureText('0').width, cur = v.cursor ?? 0, total = v.expressao.length * um, corre = Math.max(0, Math.min(total - cabe, cur * um - cabe * 0.8));
  ctx.save(); ctx.beginPath(); ctx.rect(M, 0, cabe, A); ctx.clip();
  letra(v.expressao, px, M - corre, A * 0.33);
  if (v.cursor !== null) { ctx.fillStyle = forte; ctx.fillRect(M - corre + cur * um + 0.5, A * 0.33 - px * 0.82, Math.max(1.5, px * 0.09), px); }
  ctx.restore();
  // o resultado; unidade e expoente dividem a largura com ele
  let direita = L - M;
  if (v.unidade) { let u = A * 0.15; do ctx.font = `600 ${u}px ui-monospace, Menlo, Consolas, monospace`; while (ctx.measureText(v.unidade).width > L * 0.26 && (u *= 0.93) > 6); const lu = ctx.measureText(v.unidade).width; letra(v.unidade, u, direita, A * 0.8, forte, 'right', 600); direita -= lu + L * 0.02; }
  if (v.expoente !== null) { const lar = L * 0.13; algarismos(ctx, String(v.expoente).replace('-', '−'), direita - lar, A * 0.42, lar, A * 0.17, tinta, 'transparent', 1); letra('×10', A * 0.1, direita - lar - L * 0.005, A * 0.8, forte, 'right', 600); direita -= lar + L * 0.085; }
  algarismos(ctx, v.texto, M, A * 0.41, direita - M, A * 0.4, tinta, fraco, v.unidade || v.expoente !== null ? 9 : 12);
  if (v.detalhe) { let d = A * 0.1; do ctx.font = `500 ${d}px ui-monospace, Menlo, Consolas, monospace`; while (ctx.measureText(v.detalhe).width > cabe && (d *= 0.94) > 6); letra(v.detalhe, d, L - M, A * 0.95, forte, 'right'); }
}

// O gráfico: a mesma árvore da conta, só que com número comum (rápido) e x variando de coluna em coluna.

const G = Math.PI / 180;
const MAT = {
  asen: Math.asin, acos: Math.acos, atan: Math.atan, senh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log2: Math.log2,
  exp: Math.exp, cbrt: Math.cbrt, abs: Math.abs, piso: Math.floor, teto: Math.ceil, trunc: Math.trunc, max: Math.max, min_: Math.min,
  log: (a, b) => (b === undefined ? Math.log10(a) : Math.log(a) / Math.log(b)), raiz: (a, n = 2) => (n % 2 && a < 0 ? -((-a) ** (1 / n)) : a ** (1 / n)),
  arred: (a, c = 0) => Math.round(a * 10 ** c) / 10 ** c, soma: (...v) => v.reduce((a, b) => a + b), media: (...v) => v.reduce((a, b) => a + b) / v.length,
  fat: (n) => { if (n < 0 || n > 170 || n % 1) return NaN; let r = 1; while (n > 1) r *= n--; return r; },
};
const CONTAS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '^': (a, b) => a ** b, mod: (a, b) => a - b * Math.floor(a / b) };

/** Transforma a árvore numa função comum: compilar(arvore, contexto)(2) → número. */
export function compilar(no, c) {
  const vai = (n) => compilar(n, c);
  switch (no.no) {
    case 'x': return (x) => x;
    case 'num': { const v = no.v.paraNumber(); return () => v; }
    case 'const': { const v = no.nome === 'pi' ? Math.PI : Math.E; return () => v; }
    case 'ref': { const v = c.linhas.get(no.id)?.paraNumber?.() ?? NaN; return () => v; }
    case 'neg': { const a = vai(no.a); return (x) => -a(x); }
    case 'porcento': { const a = vai(no.a); return (x) => a(x) / 100; }
    case 'fatorial': { const a = vai(no.a); return (x) => MAT.fat(a(x)); }
    case 'bin': {
      const a = vai(no.a), b = vai(no.b), f = CONTAS[no.op];
      if ('+-'.includes(no.op) && no.b.no === 'porcento' && no.a.no !== 'porcento' && !no.b.par) return (x) => { const v = a(x); return f(v, v * b(x)); };
      return (x) => f(a(x), b(x));
    }
    case 'fn': {
      const v = no.args.map(vai), k = c.angulo === 'rad' ? 1 : G;
      if (['sen', 'cos', 'tan'].includes(no.nome)) { const f = { sen: Math.sin, cos: Math.cos, tan: Math.tan }[no.nome]; return (x) => f(v[0](x) * k); }
      const f = MAT[no.nome], volta = ['asen', 'acos', 'atan'].includes(no.nome) ? 1 / k : 1;
      return f ? (x) => f(...v.map((a) => a(x))) * volta : () => NaN;
    }
    default: return () => NaN;
  }
}

const redondo = (v) => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };

/**
 * Desenha f em pontos de cristal líquido.
 * @returns {{pontos: Uint8Array, colunas, linhas, x0, x1, y0, y1}} pontos[linha*colunas+coluna]: 0 apagado, 1 eixo, 2 curva
 */
export function desenhar(f, { colunas = 150, linhas = 60, x0 = -10, x1 = 10 } = {}) {
  const n = colunas * 4, xs = (i) => x0 + ((x1 - x0) * (i + 0.5)) / n, ys = Array.from({ length: n }, (_, i) => f(xs(i)));
  // a altura se ajusta à curva; se ela dispara para o infinito (tan x, 1/x), vale o miolo
  const bons = ys.filter(Number.isFinite).sort((a, b) => a - b), q = (p) => bons[Math.min(bons.length - 1, Math.floor(p * bons.length))] ?? 0;
  let y0 = q(0), y1 = q(1);
  if (y1 - y0 > 5 * (q(0.9) - q(0.1))) { y0 = q(0.08); y1 = q(0.92); }
  if (y0 > 0 && y0 < y1 - y0) y0 = 0;
  if (y1 < 0 && -y1 < y1 - y0) y1 = 0;
  if (!(y1 - y0 > 1e-12)) { y0 -= 1; y1 += 1; }
  const folga = (y1 - y0) * 0.06; y0 -= folga; y1 += folga;

  const pontos = new Uint8Array(colunas * linhas);
  const lin = (y) => Math.round(((y1 - y) / (y1 - y0)) * (linhas - 1)), col = (x) => Math.round(((x - x0) / (x1 - x0)) * (colunas - 1));
  const poe = (c, l, v) => { if (c >= 0 && c < colunas && l >= 0 && l < linhas) pontos[l * colunas + c] = Math.max(v, pontos[l * colunas + c]); };
  const ex = lin(0), ey = col(0), px = redondo((x1 - x0) / 8), py = redondo((y1 - y0) / 5);
  for (let c = 0; c < colunas; c++) poe(c, ex, 1);
  for (let l = 0; l < linhas; l++) poe(ey, l, 1);
  for (let x = Math.ceil(x0 / px) * px; x <= x1; x += px) { poe(col(x), ex - 1, 1); poe(col(x), ex + 1, 1); }
  for (let y = Math.ceil(y0 / py) * py; y <= y1; y += py) { poe(ey - 1, lin(y), 1); poe(ey + 1, lin(y), 1); }

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(ys[i])) continue;
    const c = Math.floor(i / 4), l = lin(ys[i]);
    poe(c, l, 2);
    // liga ao ponto anterior, menos quando a curva pulou de um lado para o outro (assíntota)
    if (i && Number.isFinite(ys[i - 1])) {
      const antes = lin(ys[i - 1]), pulou = (antes < 0 && l >= linhas) || (l < 0 && antes >= linhas) || Math.abs(l - antes) > linhas * 1.5;
      if (!pulou) for (let k = Math.max(0, Math.min(l, antes)); k <= Math.min(linhas - 1, Math.max(l, antes)); k++) poe(c, k, 2);
    }
  }
  return { pontos, colunas, linhas, x0, x1, y0, y1 };
}

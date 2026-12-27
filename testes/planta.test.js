import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLGA, planta, toque } from '../versoes/planta.js';
import { VERSOES } from '../versoes/teclados.js';

const todas = Object.keys(VERSOES).flatMap((v) => (v === 'definitiva' ? [planta(v, { deitada: true }), ...[152, 165, 184].map((altura) => planta(v, { altura }))] : [planta(v)]));
const lados = ({ x, y, w, h }, s = 0) => [x - w / 2 - s, y - h / 2 - s, x + w / 2 + s, y + h / 2 + s];
const cruza = (a, b, s = 0) => { const [ax, ay, aX, aY] = lados(a, s), [bx, by, bX, bY] = lados(b, s); return ax < bX && bx < aX && ay < bY && by < aY; };

test('toda planta tem todas as teclas da versão, dentro do corpo e sem uma em cima da outra', () => {
  for (const p of todas) {
    assert.deepEqual(p.teclas.map((t) => t.id).sort(), VERSOES[p.versao].teclas.map((t) => t.id).sort());
    const pecas = [...p.teclas, p.vidro, p.chave, ...(p.deitada || p.versao === 'realista' ? [p.solar] : [])];
    for (const a of pecas) { const [x, y, X, Y] = lados(a); assert.ok(x > 1 && y > 1 && X < p.L - 1 && Y < p.A - 1, `${p.versao}: ${a.id ?? 'peça'} fora do corpo`); }
    pecas.forEach((a, i) => pecas.slice(i + 1).forEach((b) => assert.ok(!cruza(a, b), `${p.versao}: ${a.id} e ${b.id} se cruzam`)));
    p.teclas.forEach((a, i) => p.teclas.slice(i + 1).forEach((b) => assert.ok(!cruza(a, b, FOLGA - 0.35), `${p.versao}: a área de toque de ${a.id} invade ${b.id}`)));
  }
});

test('as quatro versões trazem versão e ano embaixo do nome, com folga até a chave', () => {
  for (const v of Object.values(VERSOES)) assert.match(v.ano, /^v\d\.\d, 20\d\d$/, v.nome);
  for (const p of todas) {
    const ate = p.chave.y - p.chave.h / 2 - p.ano, linha = p.ano - p.rotulo;
    assert.ok(linha >= 3 && ate >= 1.3, `${p.versao}: ${linha.toFixed(1)} mm entre as linhas e ${ate.toFixed(1)} mm até a chave`);
    if (!p.deitada) assert.ok(p.rotulo - (p.vidro.y + p.vidro.h / 2) >= 3, `${p.versao}: o nome encosta no visor`);
  }
});

test('no celular toda tecla tem pelo menos 44 pixels para o dedo', () => {
  for (const [w, h] of [[390, 844], [360, 640]]) for (const v of Object.keys(VERSOES)) {
    const mm = (w - 14) / 92, p = planta(v, { altura: Math.min(184, Math.max(152, (h - 122) / mm)) }), k = v === 'definitiva' ? mm : (w - 28) / p.L;
    for (const t of p.teclas) { const q = toque(p, t); assert.ok(q.w * k >= 44 && q.h * k >= 44, `${v}: ${t.id} com ${(q.w * k).toFixed(1)} × ${(q.h * k).toFixed(1)} em ${w}×${h}`); }
  }
});

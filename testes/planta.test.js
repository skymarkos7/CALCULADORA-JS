import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLGA, planta } from '../versoes/planta.js';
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

test('no celular toda tecla tem pelo menos 44 pixels para o dedo', () => {
  for (const [w, h] of [[390, 844], [360, 640]]) {
    const mm = (w - 14) / 92, p = planta('definitiva', { altura: Math.min(184, Math.max(152, (h - 122) / mm)) });
    for (const t of p.teclas.filter((x) => x.lin > 3)) assert.ok((t.w + 2 * FOLGA) * mm >= 44 && (t.h + 2 * FOLGA) * mm >= 44, `${t.id} pequena em ${w}×${h}`);
    for (const v of ['original', 'otimizada', 'realista']) { const q = planta(v), k = (w - 28) / q.L; for (const t of q.teclas) assert.ok((t.w + 2 * FOLGA) * k >= 44, `${v} ${t.id}`); }
  }
});

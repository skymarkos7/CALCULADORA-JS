// Os originais continuam intactos, e o código antigo continua dando as respostas que sempre deu.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Aparelho } from '../versoes/aparelho.js';
import { abrirVersao, ondeFica } from '../versoes/porao.js';
import { VERSOES } from '../versoes/teclados.js';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url));
// assinatura de cada arquivo no git (git ls-tree origin/<branch>)
const ASSINATURAS = {
  'original/index.html': '37063c16793bcaf87c4f5a8c5f3eedc67ff23422', 'original/js/calculo.js': '295970a55ed57cdbf733150a6911c2a7593f26cd',
  'original/css/estilo.css': 'a6e9c16ff8f898b409983948dad671396ef7ef68', 'original/img/calculator.png': 'af4c9084eb356a0cf2c144be4dc1b43870cd2e69',
  'legado-otimizado/index.html': 'd83f30186ed009557920740b95bed36eb861b408', 'legado-otimizado/js/calc.js': '070c1c171fb84cdb4fc6e3dd4a746d1f82a40902',
  'legado-otimizado/css/style.css': '1b467cfe81bc6fc88e63a14f67e2853a1e251dd8', 'legado-otimizado/img/calculator.png': 'af4c9084eb356a0cf2c144be4dc1b43870cd2e69',
  'realista/index.html': 'cc8fdd7534686ca4adb3859faa701f339d06ce24', 'realista/assets/js/calc.js': '46257d1f5286df04649dddb1c82658d3e24aca50',
  'realista/assets/css/style.css': '832ff6e21634d3e8d1fc6d92ed62425f39347bd5', 'realista/assets/img/calculator.png': 'dff5adf4c98c57bacf83d11f1ea1c297e8ff7afa',
  'realista/assets/img/calc.png': '0885e292513cadcb2875c7076e61a2f588d48fee', 'realista/assets/img/fundo.png': '0fe3361204df0bf5f513073c2acd4540504a12ee',
  'realista/assets/ds_digital/DS-DIGIB.TTF': '064ad478a510a9c581bb16d295f659256e1f920a', 'realista/assets/ds_digital/DIGITAL.TXT': '484dd477566450c16c4872cbe5839325895f2935',
};
test('os arquivos de origem são os mesmos das branches, byte a byte', () => {
  for (const [f, esperado] of Object.entries(ASSINATURAS)) {
    const b = ler(`origem/${f}`);
    assert.equal(createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'), esperado, f);
  }
});

const ligar = (id) => abrirVersao(id, ler(VERSOES[id].arquivo).toString());
const conta = (id, teclas) => { const v = ligar(id); for (const t of teclas.split(' ')) v.apertar(t); return v.visor; };

test('cada tecla chama exatamente o que o HTML antigo chamava', () => {
  for (const id of ['original', 'otimizada', 'realista']) {
    const html = [...ler(VERSOES[id].pagina).toString().matchAll(/onclick="([^"]+)"/g)].map((m) => m[1]).sort();
    assert.deepEqual(VERSOES[id].teclas.map((t) => t.onclick).sort(), html, id);
  }
});

test('manias e acertos de cada versão', () => {
  const casos = [
    ['original', '1 2 + 3 =', '15'], ['original', '2 + 3 + 4 =', '7'], ['original', '2 + 3 = =', '2'], ['original', '2 + 3 = + 4 =', '9'], ['original', '1 / 3 =', '0.3333333333333333'],
    ['original', '6 / 0 =', 'Infinity'], ['original', '5 +', '5+'], ['original', '0 7', '07'], ['original', '9 ac', '0'],
    ['otimizada', '2 + 3 + 4 =', '9'], ['otimizada', '2 + 3 = 4', '54'], ['otimizada', '=', '0'], ['otimizada', '5 + =', 'NaN'], ['otimizada', '7 ac', '0'],
    ['realista', '1 . 5 * 4 =', '6'], ['realista', '9 raiz =', '0'], ['realista', '5 0 % 2 =', '0'], ['realista', '8 mrc m+ m-', '8'], ['realista', '8 off', ''], ['realista', '8 off 3', '3'], ['realista', '8 on', '0'],
  ];
  for (const [id, teclas, esperado] of casos) assert.equal(conta(id, teclas), esperado, `${id}: ${teclas}`);
  assert.match(ligar('realista').apertar('m+').falhou, /madd is not defined/);
});

test('teclado físico da realista passa pelo keyup dela, bipe incluído', () => {
  const v = ligar('realista');
  for (const k of [50, 187, 51, 13]) assert.equal(v.teclar(k).bipe, true); // 2 = 3 Enter: o "=" do teclado soma
  assert.equal(v.visor, '5');
  assert.equal(v.teclar(97), null);
});

test('na realista, Shift+8 é vezes, e não 8', async () => {
  const a = new Aparelho({ buscar: async (f) => ler(f).toString() });
  await a.trocar('realista');
  for (const t of [{ key: '3', keyCode: 51 }, { key: '*', keyCode: 56, shiftKey: true }, { key: '4', keyCode: 52 }, { key: 'Enter', keyCode: 13 }]) a.teclado(t);
  assert.equal(a.visor.texto, '12');
  assert.equal(a.teclado({ key: '(', keyCode: 57, shiftKey: true }), false);
  assert.equal(a.visor.texto, '12');
});

test('o verso sabe onde mora cada função, e as versões não se misturam nem vazam', () => {
  const o = ligar('original'), codigo = o.codigo.split('\n'), { linhas, funcao } = o.apertar('7');
  assert.equal(funcao, 'num7');
  assert.match(codigo[linhas.inicio - 1], /function num7/); assert.equal(codigo[linhas.fim - 1].trim(), '}');
  assert.equal(ondeFica(o.codigo, 'nada'), null);
  const p = ligar('original'); p.apertar('1'); o.apertar('+');
  assert.equal(p.visor, '1'); assert.equal(o.espiar().op, '+'); assert.equal(globalThis.mostradorPessistente, undefined); assert.equal(globalThis.n1, undefined);
});

test('o aparelho troca de versão e guarda cada visor', async () => {
  const a = new Aparelho({ buscar: async (f) => ler(f).toString() }), ouviu = [];
  a.aoApertar(({ id }) => ouviu.push(id));
  for (const key of ['7', '*', '6', 'Enter']) a.teclado({ key });
  assert.equal(a.visor.texto, '42');
  await a.trocar('original');
  a.teclado({ key: '9' }); assert.equal(a.visor.texto, '9'); assert.equal(a.ultimo.funcao, 'num9');
  await a.trocar('definitiva'); assert.equal(a.visor.texto, '42');
  assert.deepEqual(ouviu, ['7', '*', '6', '=', '9']);
});

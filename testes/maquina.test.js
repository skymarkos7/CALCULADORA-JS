// A máquina: sequências de teclas, como a pessoa faz.
import assert from 'node:assert/strict';
import test from 'node:test';
import { doLink } from '../motor/fita.js';
import { Maquina } from '../motor/maquina.js';

const agora = () => new Date(2026, 11, 25, 10);
const nova = (o) => new Maquina({ agora, ...o });
const toca = (teclas, m = nova()) => { for (const t of teclas.split(' ')) assert.equal(m.apertar(t), true, t); return m; };
const v = (teclas) => toca(teclas).visor.texto;

test('contas, "=" repetido e troca de ideia no operador', () => {
  const casos = { '1 2 + 3 =': '15', '5 + 3 = = =': '14', '2 * 3 = =': '18', '1 0 0 + 1 0 % = =': '121', '5 + 3 = * 2 =': '16', '5 + 3 = 9': '9', '5 + * 2 =': '10', '5 * - 2 =': '−10',
    '1 , 5 + , 5 =': '2', 'raiz 9 =': '3', 'sen 3 0 =': '0,5', '( 2 + 3 =': '5', '5 sinal + 2 =': '−3', '2 + 3 sinal =': '−1', '2 + 3 sinal sinal =': '5', '1 2 apaga': '1', 'sen apaga': '0',
    '1 2 + 3 4 on': '12', '7 ac': '0', '8 off': '', '8 off on': '0', '= = =': '0', '+ 5': '5', '5 !': '120', '2 ^ 1 0': '1.024', '5 / 0 =': 'Erro' };
  for (const [t, esperado] of Object.entries(casos)) assert.equal(v(t), esperado, t);
  assert.equal(toca('5 / 0 =').visor.detalhe, 'não dá para dividir por zero');
  assert.equal(toca('2 +').visor.texto, '2'); assert.equal(toca('2 + 3').visor.previa, true);
});

test('memória', () => {
  assert.equal(v('5 m+ 3 m+ mrc'), '8'); assert.equal(v('5 m+ 2 m- mrc * 2 ='), '6'); assert.equal(v('5 m+ mrc mrc ac mrc'), '0');
  assert.equal(v('1 / 3 = m+ ac mrc * 3 ='), '1'); assert.equal(toca('5 m+').visor.memoria, true); assert.equal(toca('5 m+ m-').visor.memoria, false);
});

test('texto digitado, colado e a vírgula de quem digita 1.500,50', () => {
  const m = nova(); m.escrever('10 pol em cm'); m.apertar('='); assert.equal(`${m.visor.texto} ${m.visor.unidade}`, '25,4 cm');
  const n = nova(); for (const c of '1.500,50*2') n.escrever(c); n.apertar('='); assert.equal(n.visor.texto, '3.001');
  const p = nova(); p.escrever('R$ 1.234,56\n+ 1'); p.apertar('='); assert.equal(p.visor.texto, '1.235,56');
  const c = toca('1 2 3'); c.moverCursor(-1); c.apertar('9'); assert.equal(c.visor.expressao, '1293'); assert.equal(c.visor.cursor, 3);
});

test('fita: mexer no meio recalcula tudo abaixo', () => {
  const m = toca('1 0 0 + 1 0 % = - 3 0 = * 2 ='), r = () => m.fita.linhas.map((l) => m.valores.porId.get(l.id).descricao.texto);
  assert.deepEqual(r(), ['110', '80', '160']);
  m.editarLinha(1, '200+10%'); assert.deepEqual(r(), ['220', '190', '380']); assert.equal(m.visor.texto, '380');
  m.batizarLinha(2, 'aluguel'); m.escrever('aluguel×12'); m.apertar('='); assert.equal(m.visor.texto, '2.280');
  m.apagarLinha(2); assert.deepEqual(r(), ['220', '380', '2.280']); // quem usava a linha 2 ficou com o valor dela
  m.editarLinha(1, '5÷0'); assert.equal(m.valores.porId.get(1).ok, false); assert.equal(m.visor.texto, '2.280');
  assert.throws(() => m.batizarLinha(1, 'sen'), /não serve de nome/);
  assert.match(toca('2 + 3 = * 4 =').textoDaFita(), /^2\+3 = 5\n5×4 = 20$/);
});

test('desfazer, rasgar, histórico, guardar no aparelho e link', () => {
  const caixa = new Map(), armazem = { getItem: (k) => caixa.get(k) ?? null, setItem: (k, x) => caixa.set(k, x) };
  const m = toca('2 + 3 = desfazer', nova({ armazem })); assert.equal(m.visor.expressao, '2+3'); assert.equal(m.fita.linhas.length, 0);
  toca('refazer * 4 =', m); assert.equal(m.visor.texto, '20');
  const link = m.link(); assert.equal(decodeURIComponent(link), '#c=2+3\n@1*4');
  m.rasgar(); assert.equal(m.fita.linhas.length, 0); assert.equal(m.historico.length, 1);
  const outra = nova({ armazem }); assert.equal(outra.historico.length, 1); outra.recuperar(0); assert.equal(outra.visor.texto, '20'); assert.equal(outra.historico.length, 0);
  const z = nova(); assert.equal(z.abrirLink(link), true); assert.equal(z.visor.texto, '20'); assert.equal(z.abrirLink('#c=%E0%A4%A'), false); assert.equal(doLink('#outra'), null);
  assert.equal(nova({ armazem: { getItem: () => '{quebrado', setItem() { throw new Error('cheio'); } } }).apertar('1'), true);
});

test('com x o visor vira gráfico; em graus a janela é a volta inteira', () => {
  assert.equal(toca('x ^ 2').visor.grafico.x1, 10); assert.equal(toca('sen x').visor.grafico.x1, 360); assert.equal(toca('sen x angulo').visor.grafico.x1, 10);
});

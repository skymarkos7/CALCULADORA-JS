// O motor: tabela de contas com a resposta que o visor mostra, e propriedades que valem para qualquer número.
import assert from 'node:assert/strict';
import test from 'node:test';
import { avaliar } from '../motor/avaliar.js';
import { Data } from '../motor/datas.js';
import { descrever, literal, mostrar } from '../motor/formato.js';
import * as F from '../motor/funcoes.js';
import { compilar, desenhar } from '../motor/grafico.js';
import { Numero } from '../motor/numero.js';

const hoje = Data.de(25, 12, 2026);
const visor = (t, c) => { const d = descrever(avaliar(t, { hoje, ...c })); return (d.aprox ? '≈' : '') + d.texto + (d.expoente === null ? '' : `E${d.expoente}`) + (d.unidade && ` ${d.unidade}`) + (d.detalhe && ` [${d.detalhe}]`); };

const TABELA = {
  exatidao: { '0,1+0,2': '0,3 [3/10]', '1÷3×3': '1', '1÷3': '≈0,33333333333 [1/3]', '2^200': '≈1,606938044E60 [61 algarismos]', '√2×√2': '2', '√2×√2−2': '0', '0,1×3−0,3': '0', '1−0,9−0,1': '0', '999999999999+1': '1E12 [13 algarismos]', '2^-3': '0,125 [1/8]', '20!': '≈2,432902008E18 [19 algarismos]' },
  ordem: { '2+3×4': '14', '(2+3)×4': '20', '6÷2(1+2)': '9', '-2²': '−4', '(-2)²': '4', '2^3^2': '512', '10−4−3': '3', '100÷10÷5': '2', '2(3+4)5': '70', '3!!': '720', '√16+9': '13', '5--3': '8', '2×-3': '−6', '10 mod 3': '1', '-1 mod 7': '6' },
  porcentagem: { '100+10%': '110', '100−10%': '90', '100−10%−5%': '85,5 [171/2]', '20% de 350': '70', '350×20%': '70', '10%+5%': '0,15 [3/20]', '100+(10%)': '100,1 [1001/10]', '50%': '0,5 [1/2]', '0,25 em %': '25 %', '30÷120 em %': '25 %' },
  escrita: { '1.234,56+1': '1.235,56 [30889/25]', '1,234.56+1': '1.235,56 [30889/25]', '1.500×2': '3.000', '0.125×2': '0,25 [1/4]', '1.234.567': '1.234.567', '3x4': '12', '2e3': '2.000', '1,5E-3': '0,0015 [3/2000]', '2**10': '1.024', '12 mais 3 vezes 2': '18', 'raiz quadrada de 144': '12', 'quanto é 15% de 80?': '12', '|−3|': '3', '0xFF': '255', '2+2=4': 'sim [é igual]', '{1/3}×3': '1' },
  funcoes: { 'sen(30)': '0,5 [1/2]', 'cos 60': '0,5 [1/2]', 'tan(45)': '1', 'sen²(37)+cos²(37)': '1', 'sen⁻¹(0,5)': '30', 'atan(1)': '45', 'ln(ℯ)': '1', 'log(1000)': '3', 'log(8;2)': '3', '27^(1/3)': '3', '(-8)^(1/3)': '−2', '∛27': '3', '2π': '≈6,28318530718', 'mdc(12;18)': '6', 'mmc(4;6)': '12', 'comb(6;2)': '15', 'arred(3,14159;2)': '3,14 [157/50]', 'max(3;7;5)': '7', 'media(1;2;6)': '3', 'sen(π rad)': '0' },
  medidas: { '10 pol em cm': '25,4 cm', '36 °C em °F': '96,8 °F', '100 km ÷ 2 h': '50 km/h', '5 pés 3 pol em cm': '160,02 cm', '1 GB ÷ 100 Mbps': '80 s', '12 km/l em l/100km': '≈8,33333333333 L/100 km', '5500 W × 2 h em kWh': '11 kWh', '15 m² em cm²': '150.000 cm²', '8:30+9:15': '17:45', '150 min em h:min': '2:30', '5 km ÷ 2 m': '2.500', '100 km+10%': '110 km' },
  datas: { 'hoje+45 dias': '08/02/2027 [segunda-feira]', '31/01/2027+1 mês': '28/02/2027 [domingo]', 'dias até 31/12/2026': '6 dias [6 dias]', '25/12/2026−15/03/1990': '13.434 dias [36 anos, 9 meses e 10 dias]', 'hoje+10 dias úteis': '08/01/2027 [sexta-feira]', '25 de dezembro': '25/12/2026 [sexta-feira]' },
  dinheiro: { '1200 em 10x': '120,00 [10 × 120,00]', '1200 em 10x a 2%': '133,59 [total 1.335,90, juros 135,90]', '1000 a 2% por 12 meses': '1.268,24 [juros 268,24]' },
  formas: { '255 em hex': 'FF hex', '10 em binário': '1010 bin', '1994 em romano': 'MCMXCIV', '0,75 em fração': '3/4', '123456 em científica': '1,23456E5' },
};
for (const [grupo, casos] of Object.entries(TABELA)) test(grupo, () => { for (const [t, esperado] of Object.entries(casos)) assert.equal(visor(t), esperado, t); });

test('erros explicados em português', () => {
  const casos = { '5÷0': 'não dá para dividir por zero', '√(-4)': 'não existe raiz real de número negativo', 'tan 90': 'não existe tangente de 90°', 'ln 0': 'não existe logaritmo de zero', '2)': 'tem um parêntese fechando a mais', '×3': 'falta um número antes de ×', '9^9^9': 'esse número é grande demais para mim', '2,5!': 'fatorial só existe para inteiros de 0 para cima', '31/02/2026': 'o dia 31/02/2026 não existe', '10 pol em litros': 'não dá para passar pol para L', '2x=4': 'com = e x eu ainda não sei resolver', '0^0': '0 elevado a 0 não tem valor definido' };
  for (const [t, m] of Object.entries(casos)) assert.throws(() => avaliar(t, { hoje }), { message: m }, t);
  for (const t of ['5+', '(2+3', 'sen(', '2E', '']) assert.throws(() => avaliar(t), (e) => e.incompleto, t); // ainda digitando
});

test('propriedades com números sorteados', () => {
  let s = 2017; const sorte = (n) => (s = (s * 48271) % 2147483647) % n; // mesmo sorteio toda vez
  const N = () => new Numero(BigInt(sorte(20001) - 10000), BigInt(sorte(999) + 1));
  for (let i = 0; i < 300; i++) {
    const a = N(), b = N(), c = N();
    assert.ok(a.vezes(b.mais(c)).igual(a.vezes(b).mais(a.vezes(c))));
    if (!b.zero) assert.ok(a.dividido(b).vezes(b).igual(a));
    assert.ok(avaliar(literal(a)).valor.igual(a), literal(a)); // o que se guarda volta igual
    const x = a.modulo().mais(Numero.de('0.01')), v = x.paraNumber();
    const perto = (y, z) => assert.ok(Math.abs(y.paraNumber() - z) <= 1e-9 * Math.max(1, Math.abs(z)), `${v}: ${y.paraNumber()} ${z}`);
    perto(F.raiz(x), Math.sqrt(v)); perto(F.ln(x), Math.log(v)); perto(F.seno(x, 'rad'), Math.sin(v)); perto(F.cosseno(x, 'rad'), Math.cos(v)); perto(F.arcoTangente(x, 'rad'), Math.atan(v));
    if (v < 500) { perto(F.expoente(x), Math.exp(v)); assert.ok(F.expoente(F.ln(x)).menos(x).modulo().compara(Numero.de('1e-40')) < 0); }
  }
});

test('gráfico: reta, parábola e tangente sem risco na assíntota', () => {
  const g = (t) => { const r = avaliar(t); return desenhar(compilar(r.arvore, r.contexto), { colunas: 41, linhas: 21 }); };
  const reta = g('x'), em = (d, c, l) => d.pontos[l * d.colunas + c];
  assert.equal(em(reta, 20, 10), 2); assert.equal(em(reta, 0, 0), 0); assert.ok(em(reta, 40, 1) === 2 || em(reta, 40, 0) === 2);
  const p = g('x²'); assert.equal(em(p, 20, 19), 2); assert.notEqual(em(p, 20, 0), 2); // a boca para cima
  const inversa = g('1/x'), coluna = Array.from({ length: 21 }, (_, l) => em(inversa, 20, l)).filter((v) => v === 2).length;
  assert.ok(coluna < 21);
});

test('conta escrita como no caderno', () => {
  assert.equal(mostrar('@1*-2/3', () => Numero.de(1234.5)), '1.234,5×−2÷3');
  assert.equal(mostrar('25/12/2026-3 dias'), '25/12/2026−3 dias'); assert.equal(mostrar('80 km/h*2'), '80 km/h×2');
});

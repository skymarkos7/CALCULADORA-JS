// Terceiro passo: descer a árvore fazendo as contas.

import { Numero, ZERO, UM, DOIS, CEM, mdc } from './numero.js';
import * as F from './funcoes.js';
import { Data, porExtenso } from './datas.js';
import { Grandeza, acharUnidade } from './unidades.js';
import { analisar, temNo } from './sintaxe.js';
import { erro, divisaoPorZero, grandeDemais } from './erros.js';

const un = (s) => [{ u: acharUnidade(s), p: 1 }];
const DIAS = un('dias');
const numero = (v, oque = 'essa conta') => {
  if (v?.tipo === 'numero') return v;
  throw erro('tipo', v?.tipo === 'data' ? `${oque} não funciona com data` : `${oque} só funciona com número, sem unidade`);
};
const inteiroJs = (v, oque) => {
  numero(v, oque);
  if (!v.inteiro) throw erro('inteiro', `${oque} precisa de número inteiro`);
  if (v.modulo().n > 10n ** 9n) throw grandeDemais();
  return Number(v.n);
};

// nome da função → conta. Todas recebem os argumentos já calculados e o contexto.
const FUNCOES = {
  sen: ([a], c) => F.seno(...angulo(a, c)), cos: ([a], c) => F.cosseno(...angulo(a, c)), tan: ([a], c) => F.tangente(...angulo(a, c)),
  asen: ([a], c) => F.arcoSeno(numero(a), c.angulo), acos: ([a], c) => F.arcoCosseno(numero(a), c.angulo), atan: ([a], c) => F.arcoTangente(numero(a), c.angulo),
  senh: ([a]) => F.expoente(numero(a)).menos(F.expoente(a.negado())).dividido(DOIS),
  cosh: ([a]) => F.expoente(numero(a)).mais(F.expoente(a.negado())).dividido(DOIS),
  tanh: ([a]) => { const p = F.expoente(numero(a)), q = F.expoente(a.negado()); return p.menos(q).dividido(p.mais(q)); },
  ln: ([a]) => F.ln(numero(a, 'logaritmo')), log: ([a, b]) => F.log(numero(a, 'logaritmo'), b && numero(b)), log2: ([a]) => F.log(numero(a, 'logaritmo'), DOIS),
  exp: ([a]) => F.expoente(numero(a)), raiz: ([a, n]) => raiz(a, n ? inteiroJs(n, 'o índice da raiz') : 2), cbrt: ([a]) => raiz(a, 3),
  abs: ([a]) => (a.tipo === 'grandeza' ? (a.valor.sinal < 0 ? a.negado() : a) : numero(a).modulo()), fat: ([a]) => F.fatorial(numero(a, 'fatorial')),
  mdc: (v) => v.map((x) => (inteiroJs(x, 'o MDC'), x)).reduce((a, b) => new Numero(mdc(a.n, b.n))),
  mmc: (v) => v.map((x) => (inteiroJs(x, 'o MMC'), x)).reduce((a, b) => (a.zero || b.zero ? ZERO : new Numero((a.n * b.n) / mdc(a.n, b.n)).modulo())),
  arred: ([a, casas]) => mexe(a, (v) => v.arredondado(casas ? inteiroJs(casas, 'as casas decimais') : 0)),
  piso: ([a]) => mexe(a, (v) => v.piso()), teto: ([a]) => mexe(a, (v) => v.teto()), trunc: ([a]) => mexe(a, (v) => (v.sinal < 0 ? v.teto() : v.piso())),
  max: (v) => v.reduce((a, b) => (compara(a, b) >= 0 ? a : b)), min_: (v) => v.reduce((a, b) => (compara(a, b) <= 0 ? a : b)),
  soma: (v) => v.reduce(mais), media: (v) => dividido(v.reduce(mais), Numero.de(v.length)),
  comb: ([n, k]) => combinacoes(n, k, true), arranjo: ([n, k]) => combinacoes(n, k, false),
};
const DOIS_ARGUMENTOS = new Set(['comb', 'arranjo']), VARIOS = new Set(['mdc', 'mmc', 'max', 'min_', 'soma', 'media']), OPCIONAL = new Set(['log', 'raiz', 'arred']);

const mexe = (a, f) => (a.tipo === 'grandeza' ? a.com(f(a.valor)) : f(numero(a)));
function angulo(a, c) { // sen(30°) é em graus mesmo com a chave em RAD
  if (a.tipo === 'grandeza' && a.dim.grau === 1 && Object.keys(a.dim).length === 1) return a.simbolo === 'rad' ? [a.valor, 'rad'] : [a.base, 'grau'];
  return [numero(a, 'seno, cosseno e tangente'), c.angulo];
}
function combinacoes(n, k, dividir) {
  const N = inteiroJs(n, 'a combinação'), K = inteiroJs(k, 'a combinação');
  if (N < 0 || K < 0) throw erro('combinacao', 'combinação só aceita inteiros de 0 para cima');
  if (K > N) return ZERO;
  if (N > 6000) throw grandeDemais();
  let r = 1n;
  const vezes = dividir ? Math.min(K, N - K) : K;
  for (let i = 0; i < vezes; i++) { r *= BigInt(N - i); if (dividir) r /= BigInt(i + 1); }
  return new Numero(r);
}
function raiz(a, k) {
  if (a.tipo !== 'grandeza') return F.raiz(numero(a, 'raiz'), k);
  if (a.unidade.some(({ p }) => p % k)) throw erro('raiz-de-medida', `não dá para tirar essa raiz de ${a.simbolo}`);
  return new Grandeza(F.raiz(a.base, k), a.unidade.map(({ u, p }) => ({ u, p: p / k })));
}
function compara(a, b) {
  if (a.tipo !== b.tipo) throw erro('tipo', 'não dá para comparar coisas diferentes');
  return a.tipo === 'data' ? a.dia - b.dia : a.compara(b);
}

// ---------------------------------------------------------------- as quatro operações, com datas e medidas

const mesesEm = (g) => { // devolve a duração em meses quando ela foi escrita em meses ou anos
  const s = g.simbolo;
  return s === 'meses' ? g.valor : s === 'anos' ? g.valor.vezes(Numero.de(12)) : null;
};
function andar(data, g, sentido) {
  if (g.tipo === 'numero') return data.maisDias(sentido * inteiroJs(g, 'data'));
  if (g.tipo !== 'grandeza') throw erro('tipo', 'data só soma com tempo');
  if (g.dim.util) return data.maisDiasUteis(sentido * inteiroJs(g.valor, 'dias úteis'));
  if (g.dim.s !== 1 || Object.keys(g.dim).length > 1) throw erro('tipo', 'data só soma com tempo');
  const meses = mesesEm(g);
  if (meses) return data.maisMeses(sentido * inteiroJs(meses, 'data'));
  return data.maisDias(sentido * inteiroJs(g.em(DIAS).valor, 'data'));
}
function mais(a, b) {
  if (a.tipo === 'data' && b.tipo === 'data') throw erro('tipo', 'não dá para somar duas datas');
  if (a.tipo === 'data') return andar(a, b, 1);
  if (b.tipo === 'data') return andar(b, a, 1);
  return juntos(a, b, 'mais');
}
function menos(a, b) {
  if (a.tipo === 'data' && b.tipo === 'data') return Grandeza.de(Numero.de(a.dia - b.dia), DIAS);
  if (a.tipo === 'data') return andar(a, b, -1);
  if (b.tipo === 'data') throw erro('tipo', 'não dá para tirar uma data disso');
  return juntos(a, b, 'menos');
}
function juntos(a, b, op) {
  if (a.tipo === b.tipo) return a[op](b);
  const g = a.tipo === 'grandeza' ? a : b, n = g === a ? b : a;
  if (n.zero) return op === 'menos' && g === b ? g.negado() : g; // 0 + 5 cm
  throw erro('unidades-diferentes', `falta a unidade: ${g.simbolo} só soma com ${g.simbolo}`);
}
function vezes(a, b) {
  if (a.tipo === 'data' || b.tipo === 'data') throw erro('tipo', 'não dá para multiplicar data');
  if (a.tipo === 'numero') return b.tipo === 'numero' ? a.vezes(b) : b.escala(a);
  return b.tipo === 'numero' ? a.escala(b) : a.vezes(b);
}
function dividido(a, b) {
  if (a.tipo === 'data' || b.tipo === 'data') throw erro('tipo', 'não dá para dividir data');
  if (b.tipo === 'numero') { if (b.zero) throw divisaoPorZero(); return a.tipo === 'numero' ? a.dividido(b) : a.escala(b.inverso()); }
  if (a.tipo === 'grandeza') return a.vezes(b, -1);
  return new Grandeza(a.dividido(b.base), b.unidade.map(({ u, p }) => ({ u, p: -p })));
}
function elevado(a, b) {
  numero(b, 'o expoente');
  if (a.tipo === 'grandeza') return a.elevado(inteiroJs(b, 'medida elevada'));
  return F.potencia(numero(a, 'potência'), b);
}
function resto(a, b) { // o resto acompanha o sinal do divisor: −1 mod 7 = 6
  if (b.tipo === 'numero' ? b.zero : b.valor.zero) throw divisaoPorZero();
  const q = dividido(a, b);
  return menos(a, vezes(b, numero(q, 'o resto').piso()));
}
const OPERACOES = { '+': mais, '-': menos, '*': vezes, '/': dividido, '^': elevado, mod: resto };

// ---------------------------------------------------------------- a descida

/**
 * Contexto da conta:
 *   angulo  'grau' | 'rad'
 *   hoje    Data (os testes passam uma data fixa)
 *   linhas  Map id → valor, para os @n que apontam para outra linha da fita
 *   nomes   Map nome → id, para as linhas batizadas ("aluguel × 12")
 */
export function novoContexto(c = {}) {
  return { angulo: 'grau', hoje: Data.hoje(), linhas: new Map(), nomes: new Map(), notas: [], forma: null, ...c };
}

function calcular(no, c) {
  switch (no.no) {
    case 'num': case 'data': return no.v;
    case 'hora': return Grandeza.de(no.v.dividido(Numero.de(3600)), un('h:min'));
    case 'const': return no.nome === 'pi' ? F.PI : F.NEPER;
    case 'hoje': return c.hoje.maisDias(no.passo ?? 0);
    case 'dia-do-mes': return Data.de(no.d, no.m, no.a ?? c.hoje.partes.a);
    case 'ref': {
      if (!c.linhas.has(no.id)) throw erro('linha', 'essa conta usa uma linha que não existe mais', { posicao: no.i });
      return c.linhas.get(no.id);
    }
    case 'neg': { const v = calcular(no.a, c); if (v.tipo === 'data') throw erro('tipo', 'não existe data negativa'); return v.negado(); }
    case 'porcento': return vezes(calcular(no.a, c), CEM.inverso());
    case 'fatorial': return F.fatorial(numero(calcular(no.a, c), 'fatorial'));
    case 'medida': {
      const v = calcular(no.a, c);
      return v.tipo === 'grandeza' ? v.vezes(Grandeza.de(UM, no.unidade)) : Grandeza.de(numero(v, 'unidade'), no.unidade);
    }
    case 'bin': return binaria(no, c);
    case 'fn': return funcao(no, c);
    case 'x': throw erro('tem-x', 'essa conta tem x', { posicao: no.i });
    case 'ate': {
      const a = calcular(no.a, c), b = calcular(no.b, c);
      if (a.tipo !== 'data' || b.tipo !== 'data') throw erro('tipo', '“até” precisa de duas datas');
      c.notas.push(porExtenso(a, b));
      return menos(b, a);
    }
    case 'converter': return converter(calcular(no.a, c), no.unidade);
    case 'forma': return emForma(calcular(no.a, c), no.forma, c);
    case 'parcelas': return parcelas(calcular(no.a, c), no.n, no.taxa, c);
    case 'juros': return juros(calcular(no.a, c), no, c);
    default: throw erro('sintaxe', 'não entendi essa conta');
  }
}

function binaria(no, c) {
  const a = calcular(no.a, c);
  // 100 + 10% é 110: a porcentagem solta depois de + ou − é "por cento do que veio antes".
  // (10% + 5%, com os dois lados em %, é 15%. E entre parênteses vale o número puro.)
  if ((no.op === '+' || no.op === '-') && ehPorcento(no.b) && !ehPorcento(no.a) && a.tipo !== 'data') {
    const p = calcular(no.b, c);
    return vezes(a, no.op === '+' ? UM.mais(p) : UM.menos(p));
  }
  const b = calcular(no.b, c);
  // "36 °C − 32 °F" e "8:30 + 45 min" caem nas regras de medida; data − data vira dias, com a idade por extenso
  if (no.op === '-' && a.tipo === 'data' && b.tipo === 'data') c.notas.push(porExtenso(a, b));
  return OPERACOES[no.op](a, b);
}
const ehPorcento = (n) => n.no === 'porcento' && !n.par;

function funcao(no, c) {
  const { nome, args } = no, n = args.length;
  const cabe = VARIOS.has(nome) || (DOIS_ARGUMENTOS.has(nome) ? n === 2 : n === 1 || (n === 2 && OPCIONAL.has(nome)));
  if (!cabe) throw erro('argumentos', DOIS_ARGUMENTOS.has(nome) ? 'são dois números, separados por ponto e vírgula' : 'essa função usa um número só', { posicao: no.i });
  return FUNCOES[nome](args.map((x) => calcular(x, c)), c);
}

function converter(v, unidade) {
  if (v.tipo === 'grandeza') return v.em(unidade);
  if (v.tipo === 'data') throw erro('tipo', 'data não tem unidade');
  // "3,5 em h:min" e "0,5 em °" ainda fazem sentido; o resto precisa dizer de onde vem
  if (unidade.length === 1 && unidade[0].u.relogio) return Grandeza.de(v, unidade);
  const nome = new Grandeza(UM, unidade).simbolo;
  throw erro('falta-unidade', `falta dizer a unidade de antes, como em “10 pol em ${nome}”`);
}

function emForma(v, forma, c) {
  if (forma === 'decimal') return v;
  if (forma === '%') { numero(v, 'porcentagem'); c.forma = '%'; return v; }
  numero(v.tipo === 'grandeza' ? v.valor : v);
  if (['hex', 'bin', 'oct', 'romano'].includes(forma) && !(v.tipo === 'numero' && v.inteiro)) throw erro('inteiro', 'isso só funciona com número inteiro');
  if (forma === 'romano' && (v.n < 1n || v.n > 3999n)) throw erro('romano', 'em romano só vai de 1 a 3.999');
  c.forma = forma;
  return v;
}

// ---------------------------------------------------------------- dinheiro

const centavos = (v) => v.arredondado(2);
const real = (v) => { const s = centavos(v).vezes(CEM).n.toString().padStart(3, '0'); return `${s.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${s.slice(-2)}`; };

/** Parcela fixa (tabela Price): "1200 em 10x a 2%" cobra 2% ao mês sobre o que ainda se deve. */
function parcelas(v, n, taxa, c) {
  numero(v, 'parcela');
  const vezes = inteiroJs(n, 'o número de parcelas');
  if (vezes < 1 || vezes > 1200) throw erro('parcelas', 'de 1 a 1.200 parcelas');
  c.forma = 'dinheiro';
  const i = taxa ? taxa.dividido(CEM) : ZERO;
  const p = i.zero ? v.dividido(n) : v.vezes(i).dividido(UM.menos(UM.mais(i).elevadoAoInteiro(-vezes)));
  const parcela = centavos(p), total = parcela.vezes(n);
  c.notas.push(i.zero ? `${vezes} × ${real(parcela)}` : `total ${real(total)}, juros ${real(total.menos(v))}`);
  return parcela;
}

/** Juros compostos: "1000 a 2% por 12 meses". A taxa é do mesmo período, a não ser que venha "ao mês" ou "ao ano". */
function juros(v, { taxa, porTaxa, n, periodo }, c) {
  numero(v, 'juros');
  const emMeses = { meses: UM, anos: Numero.de(12) }[periodo.simbolo];
  if (porTaxa && !emMeses) throw erro('juros', 'use meses ou anos no período');
  const cada = porTaxa === 'aa' ? Numero.de(12) : porTaxa === 'am' ? UM : emMeses ?? UM;
  const vezes = n.vezes(emMeses ?? UM).dividido(cada);
  if (vezes.paraNumber() > 12000) throw grandeDemais();
  c.forma = 'dinheiro';
  const total = centavos(v.vezes(F.potencia(UM.mais(taxa.dividido(CEM)), vezes)));
  c.notas.push(`juros ${real(total.menos(v))}`);
  return total;
}

// ---------------------------------------------------------------- porta de entrada

/** Troca nomes de linhas da fita ("aluguel") por valores antes de analisar: vira um @id, que a árvore já entende. */
export function trocarNomes(texto, nomes) {
  if (!nomes?.size) return texto;
  const ordem = [...nomes.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return texto.replace(new RegExp(`(?<![\\p{L}\\d_@])(?:${ordem.join('|')})(?![\\p{L}\\d_])`, 'giu'), (m) => `(@${nomes.get(m.toLowerCase())})`);
}

/**
 * Calcula um texto.
 * @returns {{valor, arvore, fonte: string, notas: string[], forma: string|null, funcao?: boolean}}
 *   funcao: true quando a conta tem x; aí não há valor, há gráfico (grafico.js)
 */
export function avaliar(texto, contexto) {
  const c = novoContexto(contexto);
  const fonte = trocarNomes(texto, c.nomes), arvore = analisar(fonte);
  if (temNo(arvore, 'x')) {
    if (arvore.no === 'equacao') throw erro('equacao', 'com = e x eu ainda não sei resolver');
    return { arvore, fonte, contexto: c, funcao: true, valor: null, notas: [], forma: null };
  }
  if (arvore.no === 'equacao') {
    const a = calcular(arvore.a, c), b = calcular(arvore.b, c);
    const igual = a.tipo === b.tipo && compara(a, b) === 0;
    return { arvore, fonte, valor: igual ? UM : ZERO, forma: 'verdade', notas: [igual ? 'é igual' : 'não é igual'] };
  }
  const valor = calcular(arvore, c);
  return { arvore, fonte, valor, notas: c.notas, forma: c.forma };
}

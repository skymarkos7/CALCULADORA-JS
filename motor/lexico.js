// Primeiro passo de toda conta: quebrar o texto em peças.
// "12,5×(3+x)" vira [12,5] [×] [(] [3] [+] [x] [)]. Cada peça lembra onde estava no texto (i, f).

import { Numero } from './numero.js';
import { Data, MESES } from './datas.js';
import { acharUnidade, NOMES_COMPOSTOS, semAcento } from './unidades.js';
import { erro } from './erros.js';

// nome digitado → nome oficial da função
const NOMES = {
  sen: 'sen sin', cos: 'cos', tan: 'tan tg', asen: 'asen asin arcsen arcsin', acos: 'acos arccos', atan: 'atan atg arctan arctg',
  senh: 'senh sinh', cosh: 'cosh', tanh: 'tanh tgh', ln: 'ln', log: 'log', log2: 'log2', exp: 'exp', raiz: 'raiz sqrt', cbrt: 'cbrt',
  abs: 'abs', fat: 'fat', mdc: 'mdc gcd', mmc: 'mmc lcm', arred: 'arred round', piso: 'piso floor', teto: 'teto ceil', trunc: 'trunc int',
  max: 'max', min_: 'minimo', soma: 'soma sum', media: 'media avg', comb: 'comb', arranjo: 'arranjo',
};
export const FUNCOES = new Map(Object.entries(NOMES).flatMap(([oficial, nomes]) => nomes.split(' ').map((n) => [n, oficial])));

// palavras que valem por um sinal ou ligam a frase
const PALAVRAS = new Map(Object.entries({
  mais: '+', menos: '-', vezes: '*', de: 'de', do: 'de', da: 'de', mod: 'mod', resto: 'mod',
  em: 'em', para: 'em', in: 'em', a: 'a', por: 'por', ate: 'ate', pi: 'pi',
  hoje: 'hoje', amanha: 'amanha', ontem: 'ontem',
}));

const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const FRASES = [
  [/raiz (?:quadrada )?d[eo] |raiz quadrada /y, '√'], [/raiz cubica (?:d[eo] )?/y, '∛'],
  [/dividido por(?![a-z])/y, '/'], [/elevado a(?![a-z])/y, '^'], [/ao quadrado(?![a-z])/y, '²'], [/ao cubo(?![a-z])/y, '³'],
  [/ao mes(?![a-z])|a\.?m\.?(?![a-z])/y, 'am'], [/ao ano(?![a-z])|a\.?a\.?(?![a-z])/y, 'aa'],
  [/(?:notacao )?cientifica(?![a-z])/y, 'cientifica'], [/por ?cento(?![a-z])/y, '%'],
];
const UNIDADE_COMPOSTA = new RegExp(`(?:${NOMES_COMPOSTOS.map(escapa).join('|')})(?![a-z])`, 'y');
const MES = new RegExp(`(\\d{1,2})[º°]? de (${MESES.map(semAcento).join('|')})(?: de (\\d{4}))?`, 'y');

const SINAIS = {
  '+': '+', '-': '-', '−': '-', '–': '-', '*': '*', '×': '*', '∙': '*', '·': '*', '/': '/', '÷': '/', ':': '/', '^': '^',
  '(': '(', ')': ')', '[': '(', ']': ')', '!': '!', '%': '%', '√': '√', '∛': '∛', '|': '|', ';': ';', '=': '=', '→': 'em', π: 'pi',
};
const SOBRESCRITOS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/**
 * Lê um número escrito do jeito brasileiro ou do americano.
 *   12,5   12.5   1.234,56   1,234.56   1.234.567
 * Quando há os dois sinais, o último é a vírgula. Um ponto sozinho com três casas ("1.500") é milhar, como se
 * escreve no Brasil; "0.125" e "3.14" continuam sendo decimais.
 */
export function lerNumero(s) {
  const falha = () => erro('numero-invalido', `não entendi o número ${s}`);
  const milhar = (t, sep) => {
    const g = t.split(sep);
    if (!/^\d{1,3}$/.test(g[0]) || g.slice(1).some((x) => x.length !== 3 || /\D/.test(x))) throw falha();
    return g.join('');
  };
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  let t = s;
  if (v >= 0 && p >= 0) {
    const [dec, mil] = v > p ? [',', '.'] : ['.', ','];
    const [a, b, resto] = s.split(dec);
    if (resto !== undefined || b.includes(mil)) throw falha();
    t = `${milhar(a, mil)}.${b}`;
  } else if (v >= 0) {
    t = s.indexOf(',') === v ? s.replace(',', '.') : milhar(s, ',');
  } else if (p >= 0) {
    t = s.indexOf('.') !== p || /^[1-9]\d{0,2}\.\d{3}$/.test(s) ? milhar(s, '.') : s;
  }
  return Numero.de(t);
}

/** @returns {{t: string, v?: any, i: number, f: number}[]} */
export function separar(texto) {
  const pecas = [];
  // versão minúscula e sem acento, com as mesmas posições do texto original
  const baixo = [...texto].map((c) => { const s = semAcento(c).toLowerCase(); return s.length === c.length ? s : c; }).join('');
  let i = 0;
  const casa = (re, onde = texto) => { re.lastIndex = i; return re.exec(onde); };
  const poe = (t, v, tamanho) => { pecas.push({ t, v, i, f: i + tamanho }); i += tamanho; };
  const valeNumero = () => ['num', 'uni', ')', 'ref'].includes(pecas.at(-1)?.t);

  while (i < texto.length) {
    const c = texto[i];
    let m;
    if (/\s/.test(c)) { i++; continue; }

    if ((m = casa(/@(\d+)/y))) { poe('ref', Number(m[1]), m[0].length); continue; }
    // {1/3} e {~141421/100000}: valor guardado inteiro (memória, linha rasgada); o ~ marca os aproximados
    if ((m = casa(/\{(~?)(-?\d+)(?:\/(\d+))?\}/y))) {
      poe('num', new Numero(BigInt(m[2]), BigInt(m[3] ?? 1), !m[1]), m[0].length); pecas.at(-1).guardado = true; continue;
    }

    if ((m = casa(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/y))) { poe('data', Data.de(+m[1], +m[2], +m[3]), m[0].length); continue; }
    if ((m = casa(/(\d{4})-(\d\d)-(\d\d)(?!\d)/y))) { poe('data', Data.de(+m[3], +m[2], +m[1]), m[0].length); continue; }
    if ((m = casa(MES, baixo))) {
      const mes = MESES.findIndex((x) => semAcento(x) === m[2]) + 1;
      poe('dia-do-mes', { d: +m[1], m: mes, a: m[3] ? +m[3] : null }, m[0].length); continue;
    }
    if ((m = casa(/(\d{1,3})(?::([0-5]\d)(?::([0-5]\d))?|h([0-5]\d))(?![\d:,.])/iy))) {
      poe('hora', Numero.de(+m[1] * 3600 + +(m[2] ?? m[4]) * 60 + +(m[3] ?? 0)), m[0].length); continue;
    }
    if ((m = casa(/0x[\da-f]+|0b[01]+|0o[0-7]+/iy))) { poe('num', new Numero(BigInt(m[0].toLowerCase())), m[0].length); continue; }
    if ((m = casa(/\d[\d.,]*|[.,]\d+/y))) {
      let s = m[0];
      const cru = s.replace(/[\u00a0\u202f']/g, '');
      let v = lerNumero(/[.,]$/.test(cru) ? cru.slice(0, -1) : /^[.,]/.test(cru) ? `0${cru}` : cru);
      const ini = i;
      i += s.length;
      const e = casa(/[eE]([+\-−]?\d+)/y);
      if (e) { v = v.vezes(Numero.de(`1e${e[1].replace('−', '-')}`)); s += e[0]; }
      else if ((m = casa(/E[+\-−]?$/y))) throw erro('falta-expoente', 'falta o expoente', { posicao: i, incompleto: true });
      i = ini;
      poe('num', v, s.length);
      continue;
    }

    if (SOBRESCRITOS.includes(c) || c === '⁻') {
      m = casa(/⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/y);
      if (!m) throw erro('falta-expoente', 'falta o expoente', { posicao: i, incompleto: true });
      const n = BigInt([...m[0]].map((x) => (x === '⁻' ? '-' : SOBRESCRITOS.indexOf(x))).join(''));
      poe('sup', new Numero(n), m[0].length); continue;
    }

    const frase = FRASES.map(([re, t]) => [casa(re, baixo), t]).find(([r]) => r);
    if (frase && !(['am', 'aa'].includes(frase[1]) && pecas.at(-1)?.t !== '%')) {
      const [r, t] = frase;
      if (t === '²' || t === '³') poe('sup', Numero.de(t === '²' ? 2 : 3), r[0].length); else poe(t, t, r[0].length);
      continue;
    }
    if ((valeNumero() || pecas.at(-1)?.t === 'em') && (m = casa(UNIDADE_COMPOSTA, baixo))) { poe('uni', acharUnidade(m[0]), m[0].length); continue; }
    if (c === '"' && valeNumero()) { poe('uni', acharUnidade('pol'), 1); continue; }

    if ((m = casa(/[°º]\s?[CFcf](?![a-zA-Z])/y))) { poe('uni', acharUnidade(`°${m[0].at(-1).toUpperCase()}`), m[0].length); continue; }
    if (c === '°' || c === 'º') { poe('uni', acharUnidade('°'), 1); continue; }
    if (c in SINAIS) { poe(SINAIS[c], c, 1); if (c === '*' && texto[i] === '*') { pecas.at(-1).t = '^'; i++; } continue; }
    if (c === 'ℯ') { poe('neper', 'e', 1); continue; }

    if ((m = casa(/[a-zA-ZÀ-ÿµμΩ]+\d?/y))) {
      palavra(m[0]);
      continue;
    }
    throw erro('simbolo', `não conheço o símbolo “${c}”`, { posicao: i });
  }

  function palavra(p) {
    let nome = p, k = semAcento(p).toLowerCase();
    if (/\d$/.test(nome) && k !== 'log2') { nome = nome.slice(0, -1); k = k.slice(0, -1); }
    const antes = pecas.at(-1)?.t, depoisDeValor = valeNumero(), alvo = antes === 'em' || (antes === '/' && pecas.at(-2)?.t === 'uni');
    // uma letra solta depois de "em" ou de um número é unidade; "a" e "e" têm outros usos e só entram maiúsculas
    if (k === 'x') return poe('x', p[0], nome.length);
    if (FUNCOES.has(k) && !(k === 'min' && depoisDeValor)) return poe('fn', FUNCOES.get(k), nome.length);
    if (depoisDeValor || alvo) {
      const u = acharUnidade(nome);
      if (u && !(nome === 'a') && !(nome === 'in' && antes !== 'em')) return poe('uni', u, nome.length);
    }
    if (k === 'min' ) return poe('fn', 'min_', nome.length);
    if (PALAVRAS.has(k)) return poe(PALAVRAS.get(k), k, nome.length);
    if (k === 'e') return poe('neper', 'e', nome.length);
    // colou tudo junto: "3xsen(x)", "2pi", "xx"
    if (k[0] === 'x' && k.length > 1) return poe('x', nome[0], 1);
    const u = acharUnidade(nome);
    if (u) return poe('uni', u, nome.length);
    return poe('nome', nome, nome.length);
  }
  return decidirX(pecas);
}

const TERMINA = new Set(['num', ')', 'x', 'pi', 'neper', 'sup', '%', '!', 'ref', 'uni']);
const COMECA = new Set(['num', '(', 'x', 'pi', 'neper', 'fn', '√', '∛', 'ref']);

/**
 * "3x4" é conta de vezes; "3x+4" é função de x. Um x espremido entre dois valores vale como vezes, desde que não
 * exista outro x que só possa ser variável.
 */
function decidirX(pecas) {
  const talvez = [];
  let temVariavel = false;
  pecas.forEach((p, k) => {
    if (p.t !== 'x') return;
    const a = pecas[k - 1]?.t, b = pecas[k + 1]?.t;
    if (TERMINA.has(a) && a !== 'x' && COMECA.has(b) && b !== 'x') talvez.push(p); else temVariavel = true;
  });
  if (!temVariavel) for (const p of talvez) p.t = '*';
  return pecas;
}

/** Palavras que a calculadora já usa e que não podem virar nome de linha. */
export function reservada(nome) {
  const k = semAcento(nome).toLowerCase();
  return k.length < 2 || FUNCOES.has(k) || PALAVRAS.has(k) || Boolean(acharUnidade(nome));
}

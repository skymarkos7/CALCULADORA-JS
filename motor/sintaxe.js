// Segundo passo: montar a árvore da conta.
//
// "2+3×4" vira  (+ 2 (× 3 4)): quem fica mais fundo na árvore é feito antes. Cada função aqui cuida de um andar de
// prioridade e chama a do andar de cima: frase → soma → produto → sinal → potência → sufixo → átomo.

import { separar } from './lexico.js';
import { erro } from './erros.js';

const faltaAlgo = (posicao) => erro('incompleta', 'a conta ainda não terminou', { posicao, incompleto: true });
const COMECA = new Set(['num', '(', 'x', 'pi', 'neper', 'fn', '√', '∛', 'ref', '|', 'nome', 'data', 'dia-do-mes', 'hoje', 'hora']);
const FORMAS = { fracao: 'fracao', fracoes: 'fracao', decimal: 'decimal', hex: 'hex', hexadecimal: 'hex', binario: 'bin', bin: 'bin', octal: 'oct', romano: 'romano', romanos: 'romano' };

export function analisar(texto) {
  const limpo = texto.replace(/^\s*(quanto\s+[ée]|quantos?|y\s*=|f\(x\)\s*=)\s*/i, (m) => ' '.repeat(m.length)).replace(/[=?\s]+$/, '');
  const pecas = separar(limpo);
  let k = 0, barras = 0;
  const olha = (n = 0) => pecas[k + n]?.t;
  const fim = () => pecas[k - 1]?.f ?? 0;
  const pega = (t) => (olha() === t ? pecas[k++] : null);
  const no = (tipo, i, resto) => ({ no: tipo, i, f: fim(), ...resto });

  function frase() {
    const i = pecas[k]?.i ?? 0;
    // "dias até 31/12/2026", "faltam até…"
    if (['uni', 'nome'].includes(olha()) && olha(1) === 'ate') k++;
    if (pega('ate')) return no('ate', i, { a: { no: 'hoje', i, f: i }, b: soma() });
    if (olha() === 'de' ) k++;
    let a = soma();
    if (pega('ate')) a = no('ate', i, { a, b: soma() });
    if (olha() === 'a' || olha() === 'am') { // "1000 a 2% por 12 meses"
      k++;
      const taxa = porcento(), porTaxa = pega('am')?.t ?? pega('aa')?.t;
      if (!pega('por')) throw olha() ? naoEsperava() : faltaAlgo(fim());
      const n = numeroSimples(), u = pega('uni');
      if (!u) throw faltaAlgo(fim());
      return no('juros', i, { a, taxa, porTaxa, n, periodo: u.v });
    }
    while (olha() === 'em') { k++; a = conversao(a, i); }
    return a;
  }

  function conversao(a, i) {
    if (!olha()) throw faltaAlgo(fim());
    if (olha() === 'num' && (olha(1) === 'x' || olha(1) === '*' || (olha(1) === 'nome' && /^parcelas?$/i.test(pecas[k + 1].v)))) { // "1200 em 10x a 2%"
      const n = pecas[k].v; k += 2;
      const taxa = pega('a') ? porcento() : null;
      pega('am');
      return no('parcelas', i, { a, n, taxa });
    }
    if (pega('%')) return no('forma', i, { a, forma: '%' });
    if (pega('cientifica')) return no('forma', i, { a, forma: 'cientifica' });
    if (olha() === 'nome') {
      const forma = FORMAS[pecas[k].v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()];
      if (forma) { k++; return no('forma', i, { a, forma }); }
      if (pecas.length === k + 1) throw erro('unidade', `não conheço a unidade “${pecas[k].v}”`, { posicao: pecas[k].i, incompleto: true });
      throw naoEsperava();
    }
    if (olha() !== 'uni') throw naoEsperava();
    return no('converter', i, { a, unidade: unidade() });
  }

  const porcento = () => { const n = numeroSimples(); if (!pega('%')) throw olha() ? naoEsperava() : faltaAlgo(fim()); return n; };
  const numeroSimples = () => { const n = pega('num'); if (!n) throw olha() ? naoEsperava() : faltaAlgo(fim()); return n.v; };

  function unidade() { // km/h, m², kg·m/s²
    const lista = [];
    let sinal = 1;
    do {
      const { v: u } = pega('uni');
      let p = 1;
      if (olha() === 'sup') p = Number(pecas[k++].v.n);
      else if (olha() === '^' && olha(1) === 'num') { p = Number(pecas[k + 1].v.n); k += 2; }
      else if (olha() === 'num' && pecas[k].i === pecas[k - 1].f && u.dim.m && [2n, 3n].includes(pecas[k].v.n)) p = Number(pecas[k++].v.n); // m2, cm3
      lista.push({ u, p: p * sinal });
      if ((olha() === '/' || olha() === '*') && olha(1) === 'uni') { sinal = olha() === '/' ? -1 : 1; k++; } else break;
    } while (olha() === 'uni');
    return lista;
  }

  function soma() {
    const i = pecas[k]?.i ?? 0;
    let a = produto();
    while (olha() === '+' || olha() === '-') {
      const op = pecas[k++].t;
      a = no('bin', i, { op, a, b: produto() });
      a.f = fim();
    }
    return a;
  }

  function produto() {
    const i = pecas[k]?.i ?? 0;
    let a = sinal();
    for (;;) {
      const t = olha();
      if (t === '*' || t === '/' || t === 'mod' || (t === 'de' && k > 0)) { k++; a = { ...no('bin', i, { op: t === 'de' ? '*' : t, a, b: sinal() }), f: fim() }; }
      else if (COMECA.has(t) && !(t === '|' && barras)) a = { ...no('bin', i, { op: '*', a, b: potencia(), implicito: true }), f: fim() }; // 2π, 3(4+1)
      else return a;
    }
  }

  function sinal() {
    const i = pecas[k]?.i ?? 0;
    if (pega('-')) return { ...no('neg', i, { a: sinal() }), f: fim() };
    if (pega('+')) return sinal();
    return potencia();
  }

  function potencia() {
    const i = pecas[k]?.i ?? 0;
    const base = sufixo();
    if (pega('^')) return { ...no('bin', i, { op: '^', a: base, b: sinal() }), f: fim() };
    return base;
  }

  function sufixo() {
    const i = pecas[k]?.i ?? 0;
    let a = atomo();
    for (;;) {
      if (pega('!')) a = no('fatorial', i, { a });
      else if (pega('%')) a = no('porcento', i, { a });
      else if (olha() === 'sup') { const b = pecas[k++]; a = no('bin', i, { op: '^', a, b: { no: 'num', v: b.v, i: b.i, f: b.f } }); }
      else if (olha() === 'uni') {
        a = { ...no('medida', i, { a, unidade: unidade() }), f: fim() };
        // "2 h 30 min", "5 pés 3 pol": medidas encostadas se somam
        if (olha() === 'num' && olha(1) === 'uni') { const b = sufixo(); a = { ...no('bin', i, { op: '+', a, b, junto: true }), f: fim(), par: true }; }
      } else return a;
    }
  }

  function atomo() {
    const p = pecas[k];
    if (!p) throw faltaAlgo(fim());
    k++;
    const i = p.i;
    switch (p.t) {
      case 'num': return no('num', i, { v: p.v });
      case 'x': return no('x', i);
      case 'pi': case 'neper': return no('const', i, { nome: p.t });
      case 'ref': return no('ref', i, { id: p.v });
      case 'data': return no('data', i, { v: p.v });
      case 'dia-do-mes': return no('dia-do-mes', i, p.v);
      case 'hora': return no('hora', i, { v: p.v });
      case 'hoje': case 'amanha': case 'ontem': return no('hoje', i, { passo: { hoje: 0, amanha: 1, ontem: -1 }[p.t] });
      case '√': return { ...no('fn', i, { nome: 'raiz', args: [sinal()] }), f: fim() };
      case '∛': return { ...no('fn', i, { nome: 'cbrt', args: [sinal()] }), f: fim() };
      case '(': {
        const a = frase();
        if (!pega(')')) throw olha() ? naoEsperava() : erro('falta-parentese', 'falta fechar um parêntese', { posicao: fim(), incompleto: true });
        return { ...a, i, f: fim(), par: true };
      }
      case '|': {
        barras++;
        const a = soma();
        if (!pega('|')) throw olha() ? naoEsperava() : faltaAlgo(fim());
        barras--;
        return no('fn', i, { nome: 'abs', args: [a] });
      }
      case 'fn': return funcao(p);
      case 'nome':
        throw erro('nome', `não conheço “${p.v}”`, { posicao: i, incompleto: k === pecas.length });
      default: k--; throw naoEsperava();
    }
  }

  function funcao(p) {
    // sen²(x) e sen⁻¹(x), como no caderno
    const expo = olha() === 'sup' ? pecas[k++].v : null;
    let nome = p.v;
    if (expo?.n === -1n && ['sen', 'cos', 'tan'].includes(nome)) nome = `a${nome}`;
    let args;
    if (pega('(')) {
      args = [frase()];
      while (pega(';')) args.push(frase());
      if (!pega(')')) throw olha() ? naoEsperava() : erro('falta-parentese', 'falta fechar um parêntese', { posicao: fim(), incompleto: true });
    } else {
      if (!olha()) throw faltaAlgo(fim());
      args = [potencia()]; // "sen 30", "log 100", "sen 2x"
      while (COMECA.has(olha()) && olha() !== 'fn') args[0] = { ...no('bin', args[0].i, { op: '*', a: args[0], b: potencia(), implicito: true }), f: fim() };
    }
    const a = no('fn', p.i, { nome, args });
    return expo && expo.n !== -1n ? no('bin', p.i, { op: '^', a, b: { no: 'num', v: expo } }) : a;
  }

  function naoEsperava() {
    const p = pecas[k], escrito = limpo.slice(p.i, p.f);
    if (p.t === ')') return erro('parentese-sobrando', 'tem um parêntese fechando a mais', { posicao: p.i });
    if ('*/^'.includes(p.t) || p.t === '%' || p.t === '!') return erro('falta-numero', `falta um número antes de ${escrito}`, { posicao: p.i });
    return erro('sintaxe', `não entendi a partir de “${limpo.slice(p.i).trim().slice(0, 14)}”`, { posicao: p.i });
  }

  if (!pecas.length) throw erro('vazia', 'nada para calcular ainda', { posicao: 0, incompleto: true });
  let arvore = frase();
  if (pega('=')) arvore = no('equacao', 0, { a: arvore, b: soma() });
  if (k < pecas.length) throw naoEsperava();
  return arvore;
}

/** Percorre a árvore chamando `visita` em cada nó. */
export function percorrer(no, visita) {
  if (!no) return;
  visita(no);
  for (const filho of [no.a, no.b, ...(no.args ?? [])]) if (filho?.no) percorrer(filho, visita);
}
export function temNo(arvore, tipo) {
  let achou = false;
  percorrer(arvore, (n) => { if (n.no === tipo) achou = true; });
  return achou;
}


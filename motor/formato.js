// Do número para o visor: milhar com ponto, decimal com vírgula, 12 algarismos, e potência de 10 quando não cabe.

import { Numero, CEM, algarismos, divideArredondando } from './numero.js';

const dez = (e) => (e >= 0 ? new Numero(10n ** BigInt(e)) : new Numero(1n, 10n ** BigInt(-e)));
const milhar = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Posição do primeiro algarismo: 1.234 → 3, 0,05 → −2. */
function ordem(v) {
  const m = v.modulo(), e = algarismos(m.n) - algarismos(m.d);
  return m.compara(dez(e)) < 0 ? e - 1 : e;
}
/** Quantas casas decimais o número tem de verdade; Infinity para dízima. */
function casasExatas(v) {
  for (let k = 0, p = 1n; k <= 60; k++, p *= 10n) if (p % v.d === 0n) return k;
  return Infinity;
}
function escrever(v, casas, { pontos = true, zeros = false } = {}) {
  const p = 10n ** BigInt(casas), q = divideArredondando(v.modulo().n * p, v.d);
  const inteiro = (q / p).toString(), resto = casas ? (q % p).toString().padStart(casas, '0') : '';
  const decimais = zeros ? resto : resto.replace(/0+$/, '');
  return { texto: (pontos ? milhar(inteiro) : inteiro) + (decimais && `,${decimais}`), inteiro, igual: q * v.d === v.modulo().n * p };
}

/** @returns {{texto: string, expoente: number|null, aprox: boolean}} aprox: o visor mostra menos do que o número tem */
export function formatar(v, digitos = 12, cientifica = false) {
  if (v.zero) return { texto: '0', expoente: null, aprox: false };
  const sinal = v.sinal < 0 ? '−' : '';
  let e = ordem(v);
  if (!cientifica && e < digitos && (e >= -4 || casasExatas(v) < digitos)) {
    const r = escrever(v, Math.max(0, digitos - Math.max(1, e + 1)));
    if (r.inteiro.length <= digitos) return { texto: sinal + r.texto, expoente: null, aprox: !r.igual };
  }
  let r = escrever(v.dividido(dez(e)), digitos - 3);
  if (r.inteiro === '10') r = escrever(v.dividido(dez(++e)), digitos - 3); // 9,9999… arredondou para 10
  return { texto: sinal + r.texto, expoente: e, aprox: !r.igual };
}

/** O número inteiro, sem cortar e sem ponto de milhar: é o que vai para a área de transferência. */
export function completo(v) {
  const casas = casasExatas(v);
  return (v.sinal < 0 ? '-' : '') + escrever(v, casas <= 60 ? casas : Math.max(0, 29 - ordem(v)), { pontos: false }).texto;
}

/** Escreve um valor de um jeito que o analisador lê de volta sem perder nada ({1/3} é um terço exato). */
export function literal(v) {
  if (v.tipo === 'data') return String(v);
  if (v.tipo === 'grandeza') return `(${literal(v.valor)} ${v.simbolo})`;
  const t = v.exato && casasExatas(v) <= 9 && v.modulo().n < 10n ** 15n ? completo(v) : `{${v.exato ? '' : '~'}${v}}`;
  return v.sinal < 0 ? `(${t})` : t;
}

const SINGULAR = { dias: 'dia', semanas: 'semana', meses: 'mês', anos: 'ano', 'pés': 'pé', arrobas: 'arroba', 'xícaras': 'xícara', barris: 'barril', acres: 'acre', 'dias úteis': 'dia útil' };
const ROMANOS = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const romano = (n) => ROMANOS.reduce((s, [v, l]) => { while (n >= v) { s += l; n -= v; } return s; }, '');
function relogio(h) {
  const t = Number(h.modulo().vezes(Numero.de(3600)).arredondado().n), dois = (n) => String(n).padStart(2, '0');
  return `${h.sinal < 0 ? '−' : ''}${Math.floor(t / 3600)}:${dois(Math.floor(t / 60) % 60)}${t % 60 ? `:${dois(t % 60)}` : ''}`;
}

/** Recebe o que `avaliar` devolveu e diz o que mostrar: { texto, unidade, expoente, aprox, detalhe, copia }. */
export function descrever({ valor, forma, notas = [] }, digitos = 12) {
  const detalhe = [...notas];
  const pronto = (x) => ({ unidade: '', expoente: null, aprox: false, copia: x.texto, ...x, detalhe: detalhe.join(' · ') });
  if (forma === 'verdade') return pronto({ texto: valor.zero ? 'não' : 'sim' });
  if (valor.tipo === 'data') { detalhe.unshift(valor.diaDaSemana); return pronto({ texto: String(valor) }); }
  const n = valor.tipo === 'grandeza' ? valor.valor : valor;
  let unidade = valor.tipo === 'grandeza' ? valor.simbolo : '';
  if (unidade === 'h:min') return pronto({ texto: relogio(n) });
  if (forma === 'romano') return pronto({ texto: romano(Number(n.n)) });
  if (forma === 'fracao') return pronto({ texto: String(n).replace('-', '−') });
  if (forma === 'dinheiro') return pronto({ texto: (n.sinal < 0 ? '−' : '') + escrever(n, 2, { zeros: true }).texto, copia: completo(n) });
  const base = { hex: 16, bin: 2, oct: 8 }[forma];
  if (base) return pronto({ texto: n.n.toString(base).toUpperCase().replace('-', '−'), unidade: forma });
  if (forma === '%') return pronto({ ...formatar(n.vezes(CEM), digitos), unidade: '%', copia: `${completo(n.vezes(CEM))}%` });

  const f = formatar(n, digitos, forma === 'cientifica');
  if (f.texto === '1' && f.expoente === null) unidade = SINGULAR[unidade] ?? unidade;
  if (!unidade && n.exato && !n.inteiro && n.d <= 9999n && algarismos(n.n) < 9) detalhe.push(String(n).replace('-', '−'));
  if (n.inteiro && n.exato && algarismos(n.n) > digitos) detalhe.push(`${algarismos(n.n)} algarismos`);
  return pronto({ ...f, unidade, copia: completo(n) + (unidade && ` ${unidade}`) });
}

const SINAIS = { '*': '×', '/': '÷', '-': '−' };
/**
 * Deixa a conta como se escreve no caderno: × no lugar de *, e o valor no lugar de @3 (a linha 3 da fita).
 * @param {(id: number) => any} valorDaLinha
 */
export function mostrar(texto, valorDaLinha = () => null) {
  // datas (25/12/2026) e unidades (km/h) ficam com a barra delas
  return texto.replace(/\{(~?)(-?\d+)(?:\/(\d+))?\}|@(\d+)|\d{1,2}\/\d{1,2}\/\d{4}|\p{L}\/(?=\p{L})|[*/-]/gu, (m, ap, n, d, id) => {
    if (id) { const v = valorDaLinha(+id); return v ? curto(v) : '?'; }
    if (n) return curto(new Numero(BigInt(n), BigInt(d ?? 1), !ap));
    return SINAIS[m] ?? m;
  });
}
/** Valor numa palavra só, para aparecer no meio de uma conta. */
export function curto(v) {
  if (v.tipo === 'data') return String(v);
  const n = v.tipo === 'grandeza' ? v.valor : v, f = formatar(n, 10);
  if (v.tipo === 'grandeza' && v.simbolo === 'h:min') return relogio(n);
  return f.texto + (f.expoente === null ? '' : `E${f.expoente}`) + (v.tipo === 'grandeza' ? ` ${v.simbolo}` : '');
}

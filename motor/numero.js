// O número da calculadora.
//
// O JavaScript guarda números em binário, com umas 16 casas. É por isso que nele 0.1 + 0.2 dá 0.30000000000000004.
// Aqui um número é uma FRAÇÃO de dois inteiros sem limite de tamanho (BigInt): 0,1 é 1/10, 0,2 é 2/10, e a soma dá
// 3/10 cravado. Um terço é 1/3 de verdade, então 1 ÷ 3 × 3 volta a ser 1.
//
// Só que √2, π e sen(10°) não cabem em fração nenhuma. Para esses guardamos uma fração muito próxima, com 60
// algarismos certos, e marcamos `exato: false` para o visor poder avisar com um "≈".

import { divisaoPorZero, erro, grandeDemais } from './erros.js';

/** Algarismos certos num número aproximado. O visor mostra 12; os outros 48 são folga para os erros não aparecerem. */
export const PRECISAO = 60;
/** Um resultado pode ter até este tanto de algarismos antes de a gente desistir. (2000! tem 5.736.) */
export const LIMITE_DE_ALGARISMOS = 20000;

const abs = (n) => (n < 0n ? -n : n);
const DEZ = 10n;

/** Quantos algarismos tem um inteiro. */
export const algarismos = (n) => abs(n).toString().length;

// Euclides: o maior divisor comum serve para simplificar 6/8 em 3/4.
export function mdc(a, b) {
  a = abs(a); b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Divisão inteira arredondando para o mais próximo; meio vai para longe do zero (2,5 → 3 e −2,5 → −3). */
export function divideArredondando(n, d) {
  const negativo = (n < 0n) !== (d < 0n);
  n = abs(n); d = abs(d);
  const q = (2n * n + d) / (2n * d);
  return negativo ? -q : q;
}

export class Numero {
  constructor(n, d = 1n, exato = true) {
    if (d === 0n) throw divisaoPorZero();
    if (d < 0n) { n = -n; d = -d; }
    if (d !== 1n) {
      const m = mdc(n, d);
      if (m !== 1n) { n /= m; d /= m; }
    }
    this.n = n;
    this.d = d;
    this.exato = exato;
    Object.freeze(this);
  }

  get tipo() { return 'numero'; }

  /** Aceita inteiro, BigInt, texto decimal ("0.1", "1.5e-3") ou outro Numero. */
  static de(v) {
    if (v instanceof Numero) return v;
    if (typeof v === 'bigint') return new Numero(v);
    const m = /^([+-]?)(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(String(v));
    if (!m || (!m[2] && !m[3])) throw erro('numero-invalido', `“${v}” não é um número`);
    const expoente = Number(m[4] ?? 0) - m[3].length;
    if (Math.abs(expoente) > LIMITE_DE_ALGARISMOS) throw grandeDemais();
    const inteiro = BigInt(m[1] + (m[2] + m[3]));
    return expoente >= 0 ? new Numero(inteiro * DEZ ** BigInt(expoente)) : new Numero(inteiro, DEZ ** BigInt(-expoente));
  }

  /**
   * Guarda n/d com PRECISAO algarismos e a marca de aproximado.
   * Se, na casa 50, o número já virou "redondo" (29,999…9 ou 0,5000…01), fica o redondo: foi só o erro de conta.
   */
  static aproximado(n, d = 1n) {
    if (n === 0n) return new Numero(0n, 1n, false);
    if (d < 0n) { n = -n; d = -d; }
    const arredonda = (casas) => {
      const k = casas - (algarismos(n) - algarismos(d));
      const q = k >= 0 ? divideArredondando(n * DEZ ** BigInt(k), d) : divideArredondando(n, d * DEZ ** BigInt(-k));
      return [q, k];
    };
    const curto = arredonda(PRECISAO - 10);
    const [q, k] = curto[0] % 100000000n === 0n ? curto : arredonda(PRECISAO);
    return k >= 0 ? new Numero(q, DEZ ** BigInt(k), false) : new Numero(q * DEZ ** BigInt(-k), 1n, false);
  }

  // Quando um dos lados é aproximado, o resultado também é.
  #junta(outro, n, d) {
    return this.exato && outro.exato ? new Numero(n, d) : Numero.aproximado(n, d);
  }

  mais(b) {
    const n = this.n * b.d + b.n * this.d;
    // √2 × √2 − 2 daria 0,000…1 por sobra de arredondamento. Se quase tudo se cancelou, é zero.
    if (!(this.exato && b.exato) && n !== 0n) {
      const maior = abs(this.n * b.d);
      if (abs(n) * DEZ ** 45n < maior) return new Numero(0n, 1n, false);
    }
    return this.#junta(b, n, this.d * b.d);
  }

  menos(b) { return this.mais(b.negado()); }
  vezes(b) { return this.#junta(b, this.n * b.n, this.d * b.d); }

  dividido(b) {
    if (b.n === 0n) throw divisaoPorZero();
    return this.#junta(b, this.n * b.d, this.d * b.n);
  }

  negado() { return new Numero(-this.n, this.d, this.exato); }
  modulo() { return this.n < 0n ? this.negado() : this; }
  inverso() { return new Numero(1n).dividido(this); }

  /** Potência com expoente inteiro (número comum do JavaScript). */
  elevadoAoInteiro(e) {
    if (e === 0) return new Numero(1n, 1n, this.exato);
    const base = e < 0 ? this.inverso() : this;
    const vezes = BigInt(Math.abs(e));
    if (Math.max(algarismos(base.n), algarismos(base.d)) * Math.abs(e) > LIMITE_DE_ALGARISMOS * 1.5) {
      // estimativa pessimista estourou: confere com logaritmo antes de desistir
      const log = Math.max(log10(base.n), log10(base.d)) * Math.abs(e);
      if (log > LIMITE_DE_ALGARISMOS) throw grandeDemais();
    }
    if (base.exato) return new Numero(base.n ** vezes, base.d ** vezes);
    // aproximado: eleva ao quadrado e multiplica, arredondando no caminho
    let r = new Numero(1n, 1n, false), b = base;
    for (let k = vezes; k > 0n; k >>= 1n) {
      if (k & 1n) r = r.vezes(b);
      if (k > 1n) b = b.vezes(b);
    }
    return r;
  }

  compara(b) {
    const x = this.n * b.d, y = b.n * this.d;
    return x < y ? -1 : x > y ? 1 : 0;
  }
  igual(b) { return this.n === b.n && this.d === b.d; }

  get sinal() { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; }
  get zero() { return this.n === 0n; }
  get inteiro() { return this.d === 1n; }

  piso() { const q = this.n / this.d; return new Numero(this.n < 0n && this.n % this.d ? q - 1n : q, 1n, this.exato); }
  teto() { return this.negado().piso().negado(); }
  arredondado(casas = 0) {
    const p = DEZ ** BigInt(Math.abs(casas));
    return casas >= 0 ? new Numero(divideArredondando(this.n * p, this.d), p, this.exato)
      : new Numero(divideArredondando(this.n, this.d * p) * p, 1n, this.exato);
  }

  /** Número comum do JavaScript, para desenhar gráfico e para laços. Pode virar Infinity. */
  paraNumber() {
    const s = Number(this.n), t = Number(this.d);
    if (Number.isFinite(s) && Number.isFinite(t)) return s / t;
    const k = algarismos(this.n) - algarismos(this.d);
    const q = k >= 20 ? this.n / (this.d * DEZ ** BigInt(k - 20)) : (this.n * DEZ ** BigInt(20 - k)) / this.d;
    return Number(`${q}e${k - 20}`);
  }

  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}

const log10 = (n) => { const s = abs(n).toString(); return s.length - 1 + Math.log10(Number(`${s[0]}.${s.slice(1, 16) || 0}`)); };

export const ZERO = new Numero(0n);
export const UM = new Numero(1n);
export const DOIS = new Numero(2n);
export const CEM = new Numero(100n);

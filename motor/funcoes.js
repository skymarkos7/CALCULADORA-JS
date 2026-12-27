// Raiz, potência, logaritmo, seno e companhia, com 60 algarismos.
//
// O truque é o mesmo em todas: multiplicar tudo por 10^90, fazer a conta só com inteiros e dividir no fim. É a
// "vírgula fixa", como fazer conta em centavos para não errar o real.

import { Numero, UM, algarismos, divideArredondando, LIMITE_DE_ALGARISMOS } from './numero.js';
import { erro, grandeDemais } from './erros.js';

const CASAS = 90;
const E = 10n ** BigInt(CASAS);            // o "1" da vírgula fixa
const texto = (s) => BigInt(s.replace('.', '')); // 119 casas decimais em todas as constantes abaixo
const LONGA = 10n ** 119n;

const PI_L = texto('3.14159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706798214808651328230664');
const E_L = texto('2.71828182845904523536028747135266249775724709369995957496696762772407663035354759457138217852516642742746639193200305992');
const LN2_L = texto('0.69314718055994530941723212145817656807550013436025525412068000949339362196969471560586332699641868754200148102057068573');
const LN10_L = texto('2.30258509299404568401799145468436420760110148862877297603332790096757260967735248023599720508959829834196778404228624863');

export const PI = Numero.aproximado(PI_L, LONGA);
export const NEPER = Numero.aproximado(E_L, LONGA);

const fixa = (x) => divideArredondando(x.n * E, x.d);
const solta = (f) => Numero.aproximado(f, E);
const vezes = (a, b) => (a * b) / E;
const QUASE_NADA = Numero.de('1e-45');

/** Resultado que só não deu zero por arredondamento vira zero (é o caso de sen(π)). */
const limpa = (y, x) => (!x.exato && y.modulo().compara(QUASE_NADA) < 0 ? new Numero(0n, 1n, false) : y);

// ---------------------------------------------------------------- raiz e potência

/** Raiz k-ésima inteira, para baixo, pelo método de Newton. */
export function raizInteira(n, k) {
  if (n < 2n) return n;
  const K = BigInt(k);
  let x = 1n << BigInt(Math.floor(n.toString(2).length / k) + 1); // começa acima da resposta e desce
  for (;;) {
    const y = ((K - 1n) * x + n / x ** (K - 1n)) / K;
    if (y >= x) return x;
    x = y;
  }
}

/** Raiz k-ésima. √(9/4) sai exata, 3/2; √2 sai com 60 algarismos. */
export function raiz(x, k = 2) {
  if (!Number.isInteger(k) || k === 0) throw erro('indice-da-raiz', 'o índice da raiz tem que ser inteiro e diferente de zero');
  if (k < 0) return raiz(x, -k).inverso();
  if (k > 1000) throw grandeDemais();
  if (x.n < 0n) {
    if (k % 2 === 0) throw erro('raiz-de-negativo', 'não existe raiz real de número negativo');
    return raiz(x.negado(), k).negado();
  }
  const K = BigInt(k), a = raizInteira(x.n, k), b = raizInteira(x.d, k);
  if (a ** K === x.n && b ** K === x.d) return new Numero(a, b, x.exato);
  // desloca a vírgula até a raiz inteira ter algarismos de sobra
  const falta = Math.max(0, 70 - Math.floor((algarismos(x.n) - algarismos(x.d)) / k));
  const p = 10n ** BigInt(falta);
  return Numero.aproximado(raizInteira((x.n * p ** K) / x.d, k), p);
}

export function potencia(a, b) {
  if (a.zero) {
    if (b.sinal > 0) return a;
    if (b.zero) throw erro('zero-elevado-a-zero', '0 elevado a 0 não tem valor definido');
    throw erro('divisao-por-zero', 'zero com expoente negativo é divisão por zero');
  }
  if (b.inteiro) {
    if (a.d === 1n && (a.n === 1n || a.n === -1n)) return new Numero(b.n % 2n ? a.n : 1n, 1n, a.exato && b.exato);
    const e = Number(b.n);
    if (Math.abs(e) > 1e6) {
      if (a.sinal < 0) throw grandeDemais();
      return expoente(ln(a).vezes(b));
    }
    return a.elevadoAoInteiro(e);
  }
  if (b.exato && b.d <= 64n) { // 8^(1/3), 32^0,2, 2^0,5…
    const q = Number(b.d);
    if (a.sinal < 0 && q % 2 === 0) throw erro('raiz-de-negativo', 'não existe raiz real de número negativo');
    return potencia(raiz(a, q), new Numero(b.n));
  }
  if (a.sinal < 0) throw erro('potencia-de-negativo', 'número negativo só aceita expoente inteiro');
  return expoente(ln(a).vezes(b));
}

// ---------------------------------------------------------------- exponencial e logaritmo

function expFixa(r) { // r pequeno, em vírgula fixa; série de Taylor com o argumento dividido por 256
  r >>= 8n;
  let s = E, t = E;
  for (let i = 1n; t !== 0n && t !== -1n; i++) { t = vezes(t, r) / i; s += t; }
  for (let i = 0; i < 8; i++) s = vezes(s, s);
  return s;
}

/** eˣ */
export function expoente(x) {
  if (x.zero) return new Numero(1n, 1n, x.exato);
  const v = x.paraNumber();
  if (v > LIMITE_DE_ALGARISMOS * 2.302) throw grandeDemais();
  if (v < -LIMITE_DE_ALGARISMOS * 2.302) return new Numero(0n, 1n, false);
  const k = BigInt(Math.round(v / Math.LN2)); // eˣ = 2ᵏ · e^(x − k·ln 2)
  const r = divideArredondando(x.n * LONGA, x.d) - k * LN2_L;
  const s = expFixa(r / 10n ** BigInt(119 - CASAS));
  return k >= 0n ? Numero.aproximado(s << k, E) : Numero.aproximado(s, E << -k);
}

const bits = (n) => n.toString(16).length * 4;

/** Logaritmo natural. */
export function ln(x) {
  if (x.sinal <= 0) throw erro('log-de-negativo', x.zero ? 'não existe logaritmo de zero' : 'não existe logaritmo de número negativo');
  if (x.n === x.d) return new Numero(0n, 1n, x.exato);
  let k = bits(x.n) - bits(x.d);
  let m = k >= 0 ? divideArredondando(x.n * E, x.d << BigInt(k)) : divideArredondando((x.n << BigInt(-k)) * E, x.d);
  while (m > (E * 3n) / 2n) { m >>= 1n; k++; }
  while (m < (E * 3n) / 4n) { m <<= 1n; k--; }
  // ln m = 2·(y + y³/3 + y⁵/5 + …), com y = (m−1)/(m+1)
  const y = ((m - E) * E) / (m + E), y2 = vezes(y, y);
  let s = 0n, t = y;
  for (let i = 1n; t !== 0n && t !== -1n; i += 2n) { s += t / i; t = vezes(t, y2); }
  return Numero.aproximado(2n * s + (BigInt(k) * LN2_L) / 10n ** BigInt(119 - CASAS), E);
}

/** Logaritmo em qualquer base. log(1000) = 3 sai exato porque conferimos se é potência certinha. */
export function log(x, base = new Numero(10n)) {
  if (base.sinal <= 0 || base.igual(UM)) throw erro('base-do-log', 'a base do logaritmo tem que ser positiva e diferente de 1');
  const v = base.igual(new Numero(10n)) ? ln(x).dividido(Numero.aproximado(LN10_L, LONGA)) : ln(x).dividido(ln(base));
  if (v.inteiro && x.exato && base.exato && v.modulo().compara(new Numero(20000n)) < 0) {
    try { if (base.elevadoAoInteiro(Number(v.n)).igual(x)) return new Numero(v.n); } catch { /* grande demais para conferir */ }
  }
  return v;
}

// ---------------------------------------------------------------- trigonometria

const PI_F = PI_L / 10n ** BigInt(119 - CASAS);
const LONGE = 10n ** 25n;

/** Traz um ângulo em radianos para perto de zero e diz em que quarto da volta ele cai. */
function reduz(x) {
  if (x.modulo().compara(new Numero(LONGE)) > 0) throw erro('angulo-grande', 'esse ângulo é grande demais para mim');
  const f = divideArredondando(x.n * LONGA, x.d);
  const q = divideArredondando(2n * f, PI_L);
  return { quarto: Number(((q % 4n) + 4n) % 4n), r: (f - (q * PI_L) / 2n) / 10n ** BigInt(119 - CASAS) };
}

function serie(r, primeiro, i) { // seno (começa em r, i=1) e cosseno (começa em 1, i=0)
  const r2 = vezes(r, r);
  let s = primeiro, t = primeiro;
  for (; t !== 0n && t !== -1n; i += 2n) { t = -vezes(t, r2) / ((i + 1n) * (i + 2n)); s += t; }
  return s;
}
const senoF = (r) => serie(r, r, 1n);
const cossenoF = (r) => serie(r, E, 0n);

function senoRad(x) {
  if (x.zero) return x;
  const { quarto, r } = reduz(x);
  const v = [senoF, cossenoF, (a) => -senoF(a), (a) => -cossenoF(a)][quarto](r);
  return limpa(solta(v), x);
}
const MEIA = Numero.aproximado(PI_L, 2n * LONGA); // π/2
function cossenoRad(x) {
  if (x.zero) return new Numero(1n, 1n, x.exato);
  const { quarto, r } = reduz(x);
  const v = [cossenoF, (a) => -senoF(a), (a) => -cossenoF(a), senoF][quarto](r);
  return limpa(solta(v), x);
}

const paraRad = (g) => g.vezes(PI).dividido(new Numero(180n));
const paraGrau = (r) => r.vezes(new Numero(180n)).dividido(PI);

/** Em graus a volta tem 360 cravado, então dá para reduzir sem erro e responder sen(30°) = 1/2 exato. */
function noCirculo(g) {
  const volta = new Numero(360n);
  return g.menos(volta.vezes(g.dividido(volta).piso()));
}
const SENOS = { 0: 0n, 30: 1n, 90: 2n, 150: 1n, 180: 0n, 210: -1n, 270: -2n, 330: -1n }; // em metades

export function seno(x, unidade = 'grau') {
  if (unidade === 'rad') return senoRad(x);
  const g = noCirculo(x);
  if (g.inteiro && String(g.n) in SENOS) return new Numero(SENOS[g.n], 2n, x.exato);
  return senoRad(paraRad(g));
}
export function cosseno(x, unidade = 'grau') {
  return unidade === 'rad' ? cossenoRad(x) : seno(x.mais(new Numero(90n)), 'grau');
}
export function tangente(x, unidade = 'grau') {
  if (unidade === 'grau') {
    const g = noCirculo(x);
    if (g.inteiro && (g.n === 45n || g.n === 225n)) return new Numero(1n, 1n, x.exato);
    if (g.inteiro && (g.n === 135n || g.n === 315n)) return new Numero(-1n, 1n, x.exato);
  }
  const c = cosseno(x, unidade);
  if (c.zero) throw erro('tangente', unidade === 'grau' ? 'não existe tangente de 90°' : 'não existe tangente de π/2');
  return seno(x, unidade).dividido(c);
}

function arcoTangenteF(x) { // x em vírgula fixa; três meias-voltas deixam a série curta
  for (let i = 0; i < 3; i++) x = (x * E) / (E + raizInteira(E * E + x * x, 2));
  const x2 = vezes(x, x);
  let s = 0n, t = x;
  for (let i = 1n; t !== 0n && t !== -1n; i += 2n) { s += t / i; t = -vezes(t, x2); }
  return 8n * s;
}

export function arcoTangente(x, unidade = 'grau') {
  if (x.zero) return x;
  const grande = x.modulo().compara(UM) > 0; // atan(x) = 90° − atan(1/x)
  let r = solta(arcoTangenteF(fixa(grande ? x.modulo().inverso() : x.modulo())));
  if (grande) r = MEIA.menos(r);
  if (x.sinal < 0) r = r.negado();
  return unidade === 'rad' ? r : paraGrau(r);
}
export function arcoSeno(x, unidade = 'grau') {
  const c = x.modulo().compara(UM);
  if (c > 0) throw erro('arco', 'o seno e o cosseno só vão de −1 a 1');
  if (c === 0) { const r = x.sinal > 0 ? MEIA : MEIA.negado(); return unidade === 'rad' ? r : new Numero(BigInt(x.sinal) * 90n, 1n, x.exato); }
  return arcoTangente(x.dividido(raiz(UM.menos(x.vezes(x)))), unidade);
}
export function arcoCosseno(x, unidade = 'grau') {
  const quarto = unidade === 'rad' ? MEIA : new Numero(90n);
  return quarto.menos(arcoSeno(x, unidade));
}

// ---------------------------------------------------------------- inteiros

export function fatorial(x) {
  if (!x.inteiro || x.sinal < 0) throw erro('fatorial', 'fatorial só existe para inteiros de 0 para cima');
  if (x.n > 6000n) throw grandeDemais();
  // multiplica em pares para os números crescerem por igual (bem mais rápido que um por um)
  const produto = (a, b) => (a > b ? 1n : a === b ? a : b - a === 1n ? a * b : produto(a, (a + b) >> 1n) * produto(((a + b) >> 1n) + 1n, b));
  return new Numero(produto(1n, x.n), 1n, x.exato);
}

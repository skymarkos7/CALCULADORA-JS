// Medidas: "10 pol em cm", "100 km ÷ 2 h", "32 psi em bar".
//
// Cada unidade sabe duas coisas: quanto vale na unidade-base (fator) e do que é feita (dim). Metro é {m: 1}, área é
// {m: 2}, velocidade é {m: 1, s: -1}. Só se converte ou soma o que é feito da mesma coisa. Com isso a calculadora
// sabe sozinha que km ÷ h é velocidade e que não dá para passar quilo para litro.

import { Numero, UM } from './numero.js';
import { PI } from './funcoes.js';
import { erro } from './erros.js';

const f = (s) => { const [a, b] = s.split('/'); return b ? Numero.de(a).dividido(Numero.de(b)) : Numero.de(a); };
const L = { m: 1 }, A = { m: 2 }, V = { m: 3 }, M = { kg: 1 }, T = { s: 1 }, K = { K: 1 }, B = { bit: 1 }, G = { grau: 1 };
const FORCA = { kg: 1, m: 1, s: -2 }, PRESSAO = { kg: 1, m: -1, s: -2 }, ENERGIA = { kg: 1, m: 2, s: -2 };
const POTENCIA = { kg: 1, m: 2, s: -3 }, TENSAO = { kg: 1, m: 2, s: -3, A: -1 };

// símbolo | fator para a base | dimensão | outros nomes aceitos (sem acento) | por extenso, quando o símbolo não basta
const TABELA = [
  ['m', '1', L, 'metro metros'], ['km', '1000', L, 'quilometro quilometros'], ['dm', '0.1', L, 'decimetro decimetros'],
  ['cm', '0.01', L, 'centimetro centimetros'], ['mm', '0.001', L, 'milimetro milimetros'],
  ['µm', '0.000001', L, 'μm um micrometro micrometros micron microns'], ['nm', '0.000000001', L, 'nanometro nanometros'],
  ['pol', '0.0254', L, 'polegada polegadas in inch inches "'], ['pés', '0.3048', L, 'pe pes ft foot feet'],
  ['jardas', '0.9144', L, 'jarda yd'], ['mi', '1609.344', L, 'milha milhas'], ['mi náut', '1852', L, 'nmi milha_nautica milhas_nauticas'],
  ['anos-luz', '9460730472580800', L, 'ano-luz'],
  ['ha', '10000', A, 'hectare hectares'], ['acres', '4046.8564224', A, 'acre'],
  ['alq paulista', '24200', A, 'alqueire_paulista alqueires_paulistas'], ['alq mineiro', '48400', A, 'alqueire_mineiro alqueires_mineiros'],
  ['L', '0.001', V, 'l litro litros lt'], ['ml', '0.000001', V, 'mL mililitro mililitros'],
  ['xícaras', '0.00024', V, 'xicara'], ['col sopa', '0.000015', V, 'colher_de_sopa colheres_de_sopa'],
  ['col chá', '0.000005', V, 'colher_de_cha colheres_de_cha'], ['gal', '0.003785411784', V, 'galao galoes'],
  ['oz líq', '0.0000295735295625', V, 'onca_liquida oncas_liquidas'], ['barris', '0.158987294928', V, 'barril'],
  ['kg', '1', M, 'quilo quilos kilo kilos quilograma quilogramas'], ['g', '0.001', M, 'grama gramas'], ['mg', '0.000001', M, 'miligrama miligramas'],
  ['µg', '0.000000001', M, 'μg mcg micrograma microgramas'], ['t', '1000', M, 'ton tonelada toneladas'],
  ['lb', '0.45359237', M, 'lbs libra libras'], ['oz', '0.028349523125', M, 'onca oncas'], ['arrobas', '15', M, 'arroba'], ['quilates', '0.0002', M, 'quilate ct'],
  ['s', '1', T, 'seg segundo segundos'], ['ms', '0.001', T, 'milissegundo milissegundos'], ['min', '60', T, 'minuto minutos'],
  ['h', '3600', T, 'hora horas hr hrs'], ['dias', '86400', T, 'dia d'], ['semanas', '604800', T, 'semana sem'],
  ['meses', '2629746', T, 'mes'], ['anos', '31556952', T, 'ano'], ['h:min', '3600', T, 'hmin'],
  ['mph', '0.44704', { m: 1, s: -1 }, 'mi/h'], ['nós', '1852/3600', { m: 1, s: -1 }, 'no nos kn'],
  ['K', '1', K, 'kelvin'], ['°C', '1', K, 'c ºC celsius grau_celsius graus_celsius'], ['°F', '5/9', K, 'f ºF fahrenheit grau_fahrenheit graus_fahrenheit'],
  ['N', '1', FORCA, 'newton newtons'], ['kgf', '9.80665', FORCA, 'quilograma-forca'],
  ['Pa', '1', PRESSAO, 'pascal'], ['kPa', '1000', PRESSAO, ''], ['MPa', '1000000', PRESSAO, ''], ['bar', '100000', PRESSAO, 'bars'],
  ['atm', '101325', PRESSAO, ''], ['psi', '4448.2216152605/0.64516', PRESSAO, ''], ['mmHg', '133.322387415', PRESSAO, ''], ['mca', '9806.65', PRESSAO, ''],
  ['J', '1', ENERGIA, 'joule joules'], ['kJ', '1000', ENERGIA, ''], ['cal', '4.184', ENERGIA, 'caloria calorias'], ['kcal', '4184', ENERGIA, 'quilocaloria quilocalorias'],
  ['Wh', '3600', ENERGIA, ''], ['kWh', '3600000', ENERGIA, ''], ['BTU', '1055.05585262', ENERGIA, 'btus'],
  ['W', '1', POTENCIA, 'watt watts'], ['kW', '1000', POTENCIA, ''], ['MW', '1000000', POTENCIA, ''], ['cv', '735.49875', POTENCIA, 'cavalo cavalos'],
  ['hp', '745.69987158227022', POTENCIA, ''],
  ['A', '1', { A: 1 }, 'ampere amperes'], ['mA', '0.001', { A: 1 }, ''], ['Ah', '3600', { A: 1, s: 1 }, ''], ['mAh', '3.6', { A: 1, s: 1 }, ''],
  ['V', '1', TENSAO, 'volt volts'], ['Ω', '1', { kg: 1, m: 2, s: -3, A: -2 }, 'ohm ohms'],
  ['bits', '1', B, 'bit'], ['B', '8', B, 'byte bytes'], ['kB', '8000', B, 'KB quilobyte'], ['MB', '8000000', B, 'mega megabyte megabytes'],
  ['GB', '8000000000', B, 'giga gigabyte gigabytes'], ['TB', '8000000000000', B, 'tera terabyte terabytes'],
  ['KiB', '8192', B, ''], ['MiB', '8388608', B, ''], ['GiB', '8589934592', B, ''], ['TiB', '8796093022208', B, ''],
  ['Mb', '1000000', B, 'megabit megabits'], ['Gb', '1000000000', B, 'gigabit gigabits'],
  ['Mbps', '1000000', { bit: 1, s: -1 }, 'mbps'], ['Gbps', '1000000000', { bit: 1, s: -1 }, 'gbps'],
  ['°', '1', G, 'º grau graus'], ['rad', null, G, 'radiano radianos'],
  ['L/100 km', '0.00000001', A, 'l/100km'],
  ['dias úteis', '1', { util: 1 }, 'dia_util dias_uteis'],
];

export const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Símbolo exato primeiro (Mb não é MB); depois, sem diferenciar maiúsculas nem acento. */
const EXATOS = new Map(), FOLGADOS = new Map();
export const UNIDADES = TABELA.map(([simbolo, fator, dim, nomes]) => {
  const u = Object.freeze({ simbolo, dim, fator: fator === null ? Numero.de(180).dividido(PI) : f(fator), relogio: simbolo === 'h:min' });
  for (const n of [simbolo, ...nomes.split(' ').filter(Boolean).map((x) => x.replaceAll('_', ' '))]) {
    if (!EXATOS.has(n)) EXATOS.set(n, u);
    const k = semAcento(n).toLowerCase();
    if (!FOLGADOS.has(k)) FOLGADOS.set(k, u);
  }
  return u;
});
export const acharUnidade = (nome) => EXATOS.get(nome) ?? FOLGADOS.get(semAcento(nome).toLowerCase()) ?? null;
/** Nomes com espaço ou barra: o analisador procura por eles antes de quebrar o texto em palavras. */
export const NOMES_COMPOSTOS = [...FOLGADOS.keys()].filter((n) => /[ /:-]/.test(n)).sort((a, b) => b.length - a.length);

// Uma "unidade composta" é uma lista: km/h = [{u: km, p: 1}, {u: h, p: -1}]
const fatorDe = (lista) => lista.reduce((r, { u, p }) => r.vezes(u.fator.elevadoAoInteiro(p)), UM);
const dimDe = (lista) => {
  const d = {};
  for (const { u, p } of lista) for (const [k, e] of Object.entries(u.dim)) d[k] = (d[k] ?? 0) + e * p;
  for (const k in d) if (!d[k]) delete d[k];
  return d;
};
const chave = (dim) => Object.keys(dim).sort().map((k) => k + dim[k]).join(' ');
const PREFERIDAS = new Map(['W', 'J', 'N', 'Pa', 'V', 's'].map((s) => [chave(acharUnidade(s).dim), acharUnidade(s)]));
const TEMPERATURA = { '°C': [UM, Numero.de('273.15')], '°F': [f('5/9'), f('45967/180')], K: [UM, Numero.de(0)] };

const SOBRESCRITO = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
export const sobrescrito = (n) => [...String(n)].map((c) => SOBRESCRITO[c] ?? c).join('');
export function simboloDe(lista) {
  const um = ({ u, p }) => u.simbolo + (Math.abs(p) === 1 ? '' : sobrescrito(Math.abs(p)));
  const cima = lista.filter((x) => x.p > 0).map(um).join('·'), baixo = lista.filter((x) => x.p < 0).map(um).join('·');
  return baixo ? `${cima || '1'}/${baixo}` : cima;
}

export class Grandeza {
  /** @param {Numero} base valor na unidade-base   @param {{u, p}[]} unidade em que unidade mostrar */
  constructor(base, unidade) {
    this.base = base;
    this.unidade = unidade;
    this.dim = dimDe(unidade);
    Object.freeze(this);
  }
  get tipo() { return 'grandeza'; }
  get exato() { return this.base.exato; }
  get simbolo() { return simboloDe(this.unidade); }
  get temperatura() { const [x] = this.unidade; return this.unidade.length === 1 && x.p === 1 ? TEMPERATURA[x.u.simbolo] : undefined; }

  /** 36 °C é 309,15 K: temperatura tem fator e também um deslocamento. */
  static de(valor, unidade) {
    const g = new Grandeza(valor, unidade), t = g.temperatura;
    return new Grandeza(t ? valor.vezes(t[0]).mais(t[1]) : valor.vezes(fatorDe(unidade)), unidade);
  }
  /** O número que aparece no visor. */
  get valor() {
    const t = this.temperatura;
    return t ? this.base.menos(t[1]).dividido(t[0]) : this.base.dividido(fatorDe(this.unidade));
  }
  com(valor) { return Grandeza.de(valor, this.unidade); }

  em(unidade) {
    const alvo = new Grandeza(this.base, unidade);
    if (chave(alvo.dim) === chave(this.dim)) return alvo;
    // consumo: 12 km/L e 8,33 L/100 km são o mesmo carro, um é o inverso do outro
    const inverso = Object.fromEntries(Object.entries(this.dim).map(([k, e]) => [k, -e]));
    if (chave(alvo.dim) === chave(inverso) && !this.base.zero) return new Grandeza(this.base.inverso(), unidade);
    throw erro('unidades-diferentes', `não dá para passar ${this.simbolo} para ${alvo.simbolo}`);
  }
  mais(b) {
    if (chave(b.dim) !== chave(this.dim)) throw erro('unidades-diferentes', `não dá para somar ${this.simbolo} com ${b.simbolo}`);
    // 36 °C + 2 °C é 38 °C: na temperatura soma-se o que está escrito, não os kelvins
    if (this.temperatura) return this.com(this.valor.mais(b.em(this.unidade).valor));
    return new Grandeza(this.base.mais(b.base), this.unidade);
  }
  negado() { return this.com(this.valor.negado()); }
  menos(b) {
    if (chave(b.dim) !== chave(this.dim)) throw erro('unidades-diferentes', `não dá para tirar ${b.simbolo} de ${this.simbolo}`);
    if (this.temperatura) return this.com(this.valor.menos(b.em(this.unidade).valor));
    return new Grandeza(this.base.menos(b.base), this.unidade);
  }
  escala(k) { return this.com(this.valor.vezes(k)); }

  /** Multiplica (sinal 1) ou divide (sinal −1) por outra medida. Pode sobrar um número puro: 5 km ÷ 2 m = 2500. */
  vezes(b, sinal = 1) {
    const lista = this.unidade.map((x) => ({ ...x }));
    for (const { u, p } of b.unidade) {
      const igual = lista.find((x) => chave(x.u.dim) === chave(u.dim));
      if (igual) igual.p += p * sinal; else lista.push({ u, p: p * sinal });
    }
    const unidade = lista.filter((x) => x.p !== 0);
    const base = sinal > 0 ? this.base.vezes(b.base) : this.base.dividido(b.base);
    if (!Object.keys(dimDe(unidade)).length) return base;
    const boa = unidade.length > 1 && PREFERIDAS.get(chave(dimDe(unidade)));
    return new Grandeza(base, boa ? [{ u: boa, p: 1 }] : unidade);
  }
  elevado(e) {
    const unidade = this.unidade.map(({ u, p }) => ({ u, p: p * e }));
    return new Grandeza(this.base.elevadoAoInteiro(e), unidade);
  }
  compara(b) { return this.base.compara(b.em(this.unidade).base); }
}

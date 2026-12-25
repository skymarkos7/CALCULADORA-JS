// Datas sem fuso, sem hora e sem surpresa.
//
// Uma data aqui é só um inteiro: quantos dias se passaram desde 01/01/1970. Somar 45 dias é somar 45.
// O Date do JavaScript entra em UTC e só para converter esse inteiro em dia, mês e ano.

import { erro } from './erros.js';

const DIA = 86400000;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export class Data {
  constructor(dia) { this.dia = dia; Object.freeze(this); }
  get tipo() { return 'data'; }

  static de(d, m, a) {
    const t = new Date(0);
    t.setUTCFullYear(a, m - 1, d);
    if (t.getUTCFullYear() !== a || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) {
      throw erro('data-invalida', `o dia ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a} não existe`);
    }
    return new Data(Math.round(t.getTime() / DIA));
  }
  /** O dia de hoje no relógio da pessoa. */
  static hoje(agora = new Date()) { return Data.de(agora.getDate(), agora.getMonth() + 1, agora.getFullYear()); }

  get partes() {
    const t = new Date(this.dia * DIA);
    return { d: t.getUTCDate(), m: t.getUTCMonth() + 1, a: t.getUTCFullYear() };
  }
  get semana() { return (((this.dia + 4) % 7) + 7) % 7; } // 01/01/1970 foi uma quinta
  get diaDaSemana() { return SEMANA[this.semana]; }

  maisDias(n) {
    const dia = this.dia + n;
    if (Math.abs(dia) > 2900000) throw erro('data-longe', 'essa data fica longe demais');
    return new Data(dia);
  }
  /** Um mês depois de 31/01 é 28/02 (ou 29): se o dia não existe, fica o último do mês. */
  maisMeses(n) {
    const { d, m, a } = this.partes, total = a * 12 + (m - 1) + n;
    const ano = Math.floor(total / 12), mes = total - ano * 12 + 1;
    if (ano < 1 || ano > 9999) throw erro('data-longe', 'essa data fica longe demais');
    return Data.de(Math.min(d, new Date(Date.UTC(2000 + (ano % 400), mes, 0)).getUTCDate()), mes, ano);
  }
  /** Pula sábado e domingo. Feriado não entra: a calculadora não tem como saber os da sua cidade. */
  maisDiasUteis(n) {
    let r = this;
    for (let falta = Math.abs(n), passo = Math.sign(n); falta > 0;) {
      r = r.maisDias(passo);
      if (r.semana !== 0 && r.semana !== 6) falta--;
    }
    return r;
  }
  toString() {
    const { d, m, a } = this.partes;
    return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(a).padStart(4, '0')}`;
  }
}

const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Diferença de calendário, como a gente fala idade: "36 anos, 9 meses e 10 dias". */
export function porExtenso(a, b) {
  if (a.dia > b.dia) [a, b] = [b, a];
  const p = a.partes, q = b.partes;
  let meses = (q.a - p.a) * 12 + (q.m - p.m);
  if (a.maisMeses(meses).dia > b.dia) meses--;
  const dias = b.dia - a.maisMeses(meses).dia, anos = Math.floor(meses / 12);
  meses %= 12;
  const partes = [anos && conta(anos, 'ano', 'anos'), meses && conta(meses, 'mês', 'meses'), dias && conta(dias, 'dia', 'dias')].filter(Boolean);
  if (!partes.length) return 'mesmo dia';
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0];
}

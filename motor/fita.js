// A fita de papel. Cada linha guarda o TEXTO da conta, nunca o resultado: por isso dá para mudar um número lá no meio
// e tudo que vem abaixo se refaz. Uma linha chama outra por @número ("@3+10" é a linha 3 mais dez) ou pelo nome.
//
// Nenhuma função aqui altera a fita que recebeu; todas devolvem uma nova. É isso que faz o desfazer ser de graça.

import { avaliar, trocarNomes } from './avaliar.js';
import { reservada } from './lexico.js';
import { descrever, literal } from './formato.js';
import { erro } from './erros.js';

export const fitaVazia = () => ({ proximo: 1, linhas: [] });
const troca = (fita, id, novo) => ({ ...fita, linhas: fita.linhas.map((l) => (l.id === id ? { ...l, ...novo } : l)) });

export const imprimir = (fita, texto, angulo = 'grau') => ({ proximo: fita.proximo + 1, linhas: [...fita.linhas, { id: fita.proximo, texto, nome: '', angulo }] });
export const editar = (fita, id, texto) => troca(fita, id, { texto });
export function batizar(fita, id, nome) {
  nome = nome.trim().replace(/\s+/g, ' ');
  if (nome && (reservada(nome) || !/^\p{L}[\p{L}\d ]*$/u.test(nome))) throw erro('nome-reservado', `“${nome}” não serve de nome aqui, tente outro`);
  return troca(fita, id, { nome });
}
/** Apaga a linha; quem usava o valor dela fica com o valor escrito, para nenhuma conta quebrar. */
export function apagar(fita, id, valores) {
  const v = valores.linhas.get(id), dela = fita.linhas.find((l) => l.id === id);
  const nomes = dela?.nome ? new Map([[dela.nome.toLowerCase(), id]]) : null;
  const solta = (t) => trocarNomes(t, nomes).replace(new RegExp(`@${id}(?!\\d)`, 'g'), () => (v ? literal(v) : '0'));
  return { ...fita, linhas: fita.linhas.filter((l) => l.id !== id).map((l) => ({ ...l, texto: solta(l.texto) })) };
}

/**
 * Refaz a fita inteira, de cima para baixo.
 * @returns {{porId: Map, linhas: Map, nomes: Map}} porId: id → { ok, valor, descricao } ou { ok: false, erro }
 */
export function calcularFita(fita, contexto = {}) {
  const porId = new Map(), linhas = new Map(), nomes = new Map();
  for (const l of fita.linhas) {
    try {
      const r = avaliar(l.texto, { ...contexto, angulo: l.angulo, linhas, nomes });
      if (r.funcao) throw erro('tem-x', 'conta com x vira gráfico, não linha');
      linhas.set(l.id, r.valor);
      porId.set(l.id, { ok: true, valor: r.valor, descricao: descrever(r) });
    } catch (e) { porId.set(l.id, { ok: false, erro: e.message }); }
    if (l.nome) nomes.set(l.nome.toLowerCase(), l.id);
  }
  return { porId, linhas, nomes };
}

// ---------------------------------------------------------------- a fita num endereço
// Uma linha por conta, legível: #c=1500%0Aluz=220%0A@1+@2. Fica depois do #, então nunca sai do aparelho sem querer.

export function paraLink(fita) {
  const posicao = new Map(fita.linhas.map((l, i) => [l.id, i + 1]));
  const linhas = fita.linhas.map((l) => `${l.nome && `${l.nome}=`}${l.angulo === 'rad' ? 'rad:' : ''}${l.texto.replace(/@(\d+)/g, (_, id) => `@${posicao.get(+id) ?? 0}`)}`);
  return `#c=${encodeURIComponent(linhas.join('\n'))}`;
}
export function doLink(hash) {
  const m = /^#c=(.+)$/.exec(hash ?? '');
  if (!m) return null;
  try {
    let fita = fitaVazia();
    for (const linha of decodeURIComponent(m[1]).split('\n').slice(0, 200)) {
      const [, nome = '', rad, texto] = /^(?:(\p{L}[\p{L}\d ]*)=)?(rad:)?(.*)$/u.exec(linha.slice(0, 400));
      if (!texto.trim()) continue;
      fita = imprimir(fita, texto, rad ? 'rad' : 'grau');
      if (nome) fita = batizar(fita, fita.proximo - 1, nome);
    }
    return fita.linhas.length ? fita : null;
  } catch { return null; } // link estragado não derruba a calculadora
}


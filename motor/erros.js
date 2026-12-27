// Os erros que a calculadora sabe explicar.
// Toda mensagem é uma frase de gente, sem código e sem inglês: ela vai direto para o visor.

export class ErroDeConta extends Error {
  /**
   * @param {string} codigo    nome curto, para o programa reconhecer o caso
   * @param {string} mensagem  frase para a pessoa
   * @param {{posicao?: number, incompleto?: boolean}} extra
   *   posicao: onde, no texto, a conta parou de fazer sentido
   *   incompleto: true quando ainda não é erro, só falta terminar de digitar
   */
  constructor(codigo, mensagem, { posicao = null, incompleto = false } = {}) {
    super(mensagem);
    this.name = 'ErroDeConta';
    this.codigo = codigo;
    this.posicao = posicao;
    this.incompleto = incompleto;
  }
}

export const erro = (codigo, mensagem, extra) => new ErroDeConta(codigo, mensagem, extra);

export const divisaoPorZero = () => erro('divisao-por-zero', 'não dá para dividir por zero');
export const grandeDemais = () => erro('grande-demais', 'esse número é grande demais para mim');

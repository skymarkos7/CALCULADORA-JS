// A calculadora inteira atrás de uma porta só. Quem desenha (CSS ou 3D) fala apenas com este objeto.
//
//   const a = new Aparelho({ armazem: localStorage });
//   a.aoMudar(() => desenhar(a.visor));
//   a.aoApertar(({ id, bipe }) => afundar(id));     // vale para clique, dedo e teclado
//   await a.trocar('original');                      // a chave deslizante
//   a.apertar('7'); addEventListener('keydown', (e) => a.teclado(e));

import { Maquina } from '../motor/maquina.js';
import { carregarVersao } from './porao.js';
import { VERSOES } from './teclados.js';

const TECLADO = { Enter: '=', '=': '=', Backspace: 'apaga', Escape: 'ac', Delete: 'ac', '.': ',', '÷': '/', '×': '*' };

export class Aparelho {
  versao = 'definitiva';
  /** Só nos modos antigos: { visor, funcao, linhas, bipe, falhou } da última tecla. */
  ultimo = null;
  #antigas = {}; #mudou = new Set(); #apertou = new Set(); #buscar;

  constructor({ armazem = null, agora, buscar } = {}) {
    this.maquina = new Maquina({ armazem, agora });
    this.#buscar = buscar;
    this.maquina.aoMudar(() => this.#avisa());
  }
  aoMudar(f) { this.#mudou.add(f); return () => this.#mudou.delete(f); }
  aoApertar(f) { this.#apertou.add(f); return () => this.#apertou.delete(f); }
  #avisa() { for (const f of this.#mudou) f(); }

  get dados() { return VERSOES[this.versao]; }
  get teclas() { return this.dados.teclas; }
  /** A versão antiga em uso (codigo, espiar()), ou null na definitiva. */
  get antiga() { return this.#antigas[this.versao] ?? null; }

  async trocar(versao) {
    if (VERSOES[versao].arquivo) this.#antigas[versao] ??= await carregarVersao(versao, this.#buscar);
    this.versao = versao;
    this.ultimo = null;
    this.#avisa();
  }

  /** O que mostrar, no mesmo formato para as quatro versões (veja Maquina.visor). */
  get visor() {
    if (!this.antiga) return this.maquina.visor;
    const texto = this.antiga.visor;
    return { ligada: true, expressao: '', cursor: null, texto, unidade: '', expoente: null, aprox: false, detalhe: '', copia: texto, previa: false, erro: false, memoria: false, angulo: null, grafico: null };
  }

  apertar(id) {
    const r = this.antiga ? this.antiga.apertar(id) : this.maquina.apertar(id);
    if (r) this.#registra(id, r);
    return Boolean(r);
  }
  #registra(id, r) {
    if (this.antiga) { this.ultimo = r; this.#avisa(); }
    for (const f of this.#apertou) f({ id, bipe: this.antiga ? r.bipe : true });
  }

  /** Teclado físico. @returns {boolean} se a tecla serviu para alguma coisa (aí a página chama preventDefault) */
  teclado({ key, keyCode, ctrlKey, metaKey, altKey, shiftKey }) {
    const m = this.maquina;
    if (ctrlKey || metaKey) {
      if (this.antiga || !/^[zy]$/i.test(key)) return false;
      m.apertar(/y/i.test(key) || shiftKey ? 'refazer' : 'desfazer');
      return true;
    }
    if (altKey && key.length > 1) return false;
    if (this.antiga) {
      // O código antigo só olha o número da tecla: com Shift, o * do teclado (Shift+8) viraria 8 e a conta sairia errada sem aviso.
      const outroSinal = keyCode >= 48 && keyCode <= 57 && key !== String.fromCharCode(keyCode);
      const r = outroSinal ? null : this.antiga.teclar(keyCode);
      if (r) { this.#registra(r.tecla, r); return true; }
      return this.apertar({ ',': '.', x: '*', X: '*', Enter: '=', Backspace: 'ac', Escape: 'ac' }[key] ?? key);
    }
    const id = TECLADO[key] ?? key;
    if (this.teclas.some((t) => t.id === id)) return this.apertar(id);
    const passo = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 }[key];
    if (passo) { m.moverCursor(passo); return true; }
    if (key.length !== 1) return false;
    m.escrever(key); // letras: "10 pol em cm", "hoje + 45 dias"
    return true;
  }
}

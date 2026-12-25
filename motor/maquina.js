// O cérebro da calculadora definitiva: recebe teclas, devolve o que mostrar. Não sabe se quem desenha é CSS ou 3D.
//
//   const m = new Maquina({ armazem: localStorage });
//   m.aoMudar(() => pintar(m.visor));
//   m.apertar('7'); m.apertar('*'); m.apertar('6'); m.apertar('=');   // m.visor.texto → "42"
//
// O estado é um objeto que nunca é alterado, só trocado por outro. Desfazer é voltar para o objeto anterior.

import { avaliar } from './avaliar.js';
import { Data } from './datas.js';
import { ErroDeConta } from './erros.js';
import * as Fita from './fita.js';
import { descrever, literal, mostrar } from './formato.js';
import { compilar, desenhar } from './grafico.js';
import { temNo } from './sintaxe.js';

const INICIO = { ligada: true, texto: '', cursor: 0, angulo: 'grau', memoria: null, fechada: false, erro: null, repetir: null, fita: Fita.fitaVazia(), historico: [] };
const INSERE = { pi: 'π', x: 'x', '(': '(', ')': ')', raiz: '√', sen: 'sen(', cos: 'cos(', tan: 'tan(', ln: 'ln(', log: 'log(' };
const POSFIXOS = { '%': '%', '!': '!', '^': '^' };

/** Pedaços que o ⌫ apaga de uma vez: "sen(", "@12" e valores guardados não se quebram no meio. */
const atomos = (t) => t.match(/\{[^}]*\}|@\d+|(?:sen|cos|tan|ln|log)\(|[\s\S]/gu) ?? [];
const conta = (t, c) => t.split(c).length - 1;
const fechar = (t) => t + ')'.repeat(Math.max(0, conta(t, '(') - conta(t, ')')));

export class Maquina {
  #e = INICIO; #passado = []; #futuro = []; #ouvintes = new Set(); #armazem; #agora; #ultima = ''; #feito = {}; #janela = null;

  constructor({ armazem = null, agora = () => new Date() } = {}) {
    this.#armazem = armazem; this.#agora = agora;
    try {
      const g = JSON.parse(armazem?.getItem('calculadora') ?? 'null');
      if (g?.fita?.linhas) this.#e = { ...INICIO, ...g, fechada: false, ligada: true, erro: null };
    } catch { /* guardado estragado: começa do zero */ }
  }

  // ------------------------------------------------------------ estado
  get estado() { return this.#e; }
  get fita() { return this.#e.fita; }
  get historico() { return this.#e.historico; }
  aoMudar(f) { this.#ouvintes.add(f); return () => this.#ouvintes.delete(f); }

  #troca(e) {
    this.#e = e;
    try {
      const { texto, cursor, angulo, memoria, fita, historico } = e;
      this.#armazem?.setItem('calculadora', JSON.stringify({ texto, cursor, angulo, memoria, fita, historico }));
    } catch { /* aparelho sem espaço ou sem permissão: segue sem guardar */ }
    for (const f of this.#ouvintes) f();
  }
  #muda(novo) {
    this.#passado = [...this.#passado.slice(-99), this.#e];
    this.#futuro = [];
    this.#troca({ ...this.#e, ...novo });
  }
  #volta(de, para) {
    if (!de.length) return;
    para.push(this.#e);
    this.#troca({ ...de.pop(), ligada: true });
  }

  /** Resultado de cada linha da fita. Só refaz quando a fita ou o dia muda. */
  get valores() {
    const hoje = Data.hoje(this.#agora());
    if (this.#feito.fita !== this.#e.fita || this.#feito.dia !== hoje.dia) this.#feito = { fita: this.#e.fita, dia: hoje.dia, v: Fita.calcularFita(this.#e.fita, { hoje }) };
    return this.#feito.v;
  }
  #calcular(texto) {
    const { linhas, nomes } = this.valores;
    return avaliar(fechar(texto), { angulo: this.#e.angulo, hoje: Data.hoje(this.#agora()), linhas, nomes });
  }
  get #ultimaLinha() { return this.#e.fita.linhas.at(-1); }

  // ------------------------------------------------------------ teclas
  /** @returns {boolean} se a tecla existe nesta máquina */
  apertar(id) {
    const antes = this.#ultima;
    this.#ultima = id;
    if (!this.#e.ligada) { if (id === 'on') this.#troca({ ...this.#e, ligada: true }); return id === 'on'; }
    if (/^\d$/.test(id)) this.#insere(id);
    else if (id in INSERE) this.#insere(INSERE[id]);
    else if ('+-*/'.includes(id) || id in POSFIXOS) this.#operador(id);
    else switch (id) {
      case ',': this.#virgula(); break;
      case '=': this.#igual(); break;
      case 'on': this.#limpaEntrada(); break;
      case 'off': this.#troca({ ...this.#e, ligada: false, texto: '', cursor: 0, fechada: false, erro: null }); break;
      case 'ac': this.#muda({ texto: '', cursor: 0, fechada: false, erro: null, repetir: null }); break;
      case 'apaga': this.#apaga(); break;
      case 'sinal': this.#sinal(); break;
      case 'm+': case 'm-': this.#somaNaMemoria(id[1]); break;
      case 'mrc': if (antes === 'mrc') this.#muda({ memoria: null }); else if (this.#e.memoria) this.#insere(/\d$/.test(this.#antes) ? `(${this.#e.memoria})` : this.#e.memoria); break;
      case 'angulo': this.#muda({ angulo: this.#e.angulo === 'grau' ? 'rad' : 'grau' }); break;
      case 'desfazer': this.#volta(this.#passado, this.#futuro); break;
      case 'refazer': this.#volta(this.#futuro, this.#passado); break;
      default: return false;
    }
    return true;
  }

  /** Texto digitado ou colado: "hoje + 45 dias", "R$ 1.234,56 × 3". */
  escrever(t) {
    if (!this.#e.ligada) return;
    t = t.replace(/[\r\n\t]+/g, ' ').replace(/R\$\s?/g, '').slice(0, 400);
    if (t === '.' || t === ',') return void this.apertar(',');
    if (t.length === 1 && ('+-*/'.includes(t) || t in POSFIXOS || /\d/.test(t))) return void this.apertar(t);
    this.#ultima = '';
    if (t) this.#insere(t);
  }
  moverCursor(n) {
    const { texto, cursor, fechada } = this.#e;
    if (fechada) return this.#troca({ ...this.#e, texto: this.#ultimaLinha.texto, cursor: n < 0 ? this.#ultimaLinha.texto.length : 0, fechada: false });
    let i = 0;
    const paradas = [0, ...atomos(texto).map((a) => (i += a.length))], k = paradas.findIndex((p) => p >= cursor);
    this.#troca({ ...this.#e, erro: null, cursor: paradas[Math.min(paradas.length - 1, Math.max(0, k + n))] });
  }

  get #antes() { return this.#e.fechada ? '' : this.#e.texto.slice(0, this.#e.cursor); }

  #poe(antes, depois = this.#e.fechada ? '' : this.#e.texto.slice(this.#e.cursor)) {
    this.#muda({ texto: antes + depois, cursor: antes.length, fechada: false, erro: null });
  }
  #insere(t) { // depois de "@3" um algarismo solto viraria "@35", então entra um × no meio
    this.#poe(this.#antes + (/@\d+$/.test(this.#antes) && /^\d/.test(t) ? '*' : '') + t);
  }
  #operador(op) {
    let a = this.#antes;
    // conta fechada, ou visor zerado: continua a partir do último resultado
    if (!a.trim() && op !== '-' || this.#e.fechada) { if (!this.#ultimaLinha || (!this.#e.fechada && this.#e.texto)) return; a = `@${this.#ultimaLinha.id}`; }
    if ('+-*/^'.includes(op) && !(op === '-' && /[*/^]$/.test(a))) a = a.replace(/[+\-*/^]+$/, ''); // trocou de ideia: 5+× é 5×
    else if (!'+-*/^'.includes(op) && /[+\-*/^(]$/.test(a)) return;
    if (!a && op !== '-') return;
    this.#poe(a + op);
  }
  #virgula() {
    const a = this.#antes, n = /[\d,]*$/.exec(a)[0];
    if (!n) return this.#insere('0,');
    if (!n.includes(',')) return this.#insere(',');
    // quem digita 1.500,50 no teclado: a primeira vírgula era o ponto do milhar
    if (/,\d{3}$/.test(n)) this.#poe(`${a.slice(0, -n.length)}${n.replace(',', '')},`);
  }
  #apaga() {
    if (this.#e.fechada || this.#e.erro) return this.#e.erro ? this.#troca({ ...this.#e, erro: null }) : this.apertar('ac');
    if (this.#antes) this.#poe(atomos(this.#antes).slice(0, -1).join(''));
  }
  #limpaEntrada() { // CE: tira só o último número digitado
    if (this.#e.fechada || this.#e.erro) return this.#muda({ texto: '', cursor: 0, fechada: false, erro: null });
    this.#poe(this.#antes.replace(/(?:[\d.,]+|\{[^}]*\}|@\d+|[\s\S])$/, ''));
  }
  #sinal() {
    if (this.#e.fechada) return this.#ultimaLinha && this.#poe(`-@${this.#ultimaLinha.id}`);
    const a = this.#antes, m = /(\(-)?([\d.,]+|@\d+|\{[^}]*\})(\)?)$/.exec(a);
    if (!m) return this.#poe(`${a}-`);
    const antes = a.slice(0, m.index);
    if (m[1] && m[3]) this.#poe(antes + m[2]);
    else if (antes === '-') this.#poe(m[2]);
    else this.#poe(antes ? `${antes}${m[1] ?? ''}(-${m[2]})${m[3]}` : `-${m[2]}`);
  }

  #igual() {
    const e = this.#e;
    // "=" de novo repete a última operação: 5+3 = = = → 8, 11, 14
    const texto = e.fechada ? e.repetir && `@${this.#ultimaLinha.id}${e.repetir}` : e.texto.trim();
    if (!texto) return;
    try {
      const { arvore, fonte, funcao } = this.#calcular(texto);
      if (funcao) return; // com x não tem resultado: o gráfico já está no visor
      const repete = arvore.no === 'bin' && !arvore.implicito && !arvore.par && !arvore.junto && !temNo(arvore, 'data') && !temNo(arvore, 'hoje');
      const fita = Fita.imprimir(e.fita, fechar(texto), e.angulo);
      this.#muda({ texto, cursor: texto.length, fechada: true, erro: null, fita, repetir: repete ? arvore.op.replace('mod', ' mod ') + fechar(fonte.slice(arvore.b.i, arvore.b.f)) : null });
    } catch (x) { this.#falha(x); }
  }
  #falha(x) {
    if (!(x instanceof ErroDeConta)) console.error(x);
    this.#muda({ erro: x instanceof ErroDeConta ? x.message : 'não entendi essa conta', cursor: Math.min(x.posicao ?? this.#e.cursor, this.#e.texto.length) });
  }
  #somaNaMemoria(op) { // M+ fecha a conta e guarda, como nas de bolso
    if (!this.#e.fechada) this.#igual();
    if (!this.#e.fechada) return;
    try {
      const { valor } = this.#calcular(`${this.#e.memoria ?? 0}${op}@${this.#ultimaLinha.id}`);
      this.#muda({ memoria: valor.zero ? null : literal(valor) });
    } catch (x) { this.#falha(x); }
  }

  // ------------------------------------------------------------ fita e histórico
  #mudaFita(fita) { this.#muda({ fita, ...(this.#e.fechada && !fita.linhas.length && { fechada: false, texto: '', cursor: 0 }) }); }
  editarLinha(id, texto) { this.#mudaFita(Fita.editar(this.fita, id, texto)); }
  batizarLinha(id, nome) { this.#mudaFita(Fita.batizar(this.fita, id, nome)); }
  apagarLinha(id) { this.#mudaFita(Fita.apagar(this.fita, id, this.valores)); }
  usarLinha(id) { this.#insere(`@${id}`); }
  #guardada() { return this.fita.linhas.length ? [{ quando: this.#agora().toISOString(), fita: this.fita }, ...this.historico].slice(0, 30) : this.historico; }
  /** Rasga a fita: ela sai da máquina e vai para o histórico. */
  rasgar() { this.#muda({ historico: this.#guardada(), fita: Fita.fitaVazia(), texto: '', cursor: 0, fechada: false, erro: null }); }
  /** Traz de volta uma fita rasgada (a atual vai para o lugar dela). */
  recuperar(i) {
    const volta = this.historico[i];
    if (volta) this.#muda({ historico: this.#guardada().filter((h) => h !== volta), fita: volta.fita, texto: '', cursor: 0, fechada: true, erro: null, repetir: null });
  }
  mostrarLinha(l) { return mostrar(l.texto, (id) => this.valores.linhas.get(id)); }
  textoDaFita() {
    return this.fita.linhas.map((l) => { const r = this.valores.porId.get(l.id); return `${l.nome && `${l.nome}: `}${this.mostrarLinha(l)} = ${r.ok ? r.descricao.copia : r.erro}`; }).join('\n');
  }
  link() { return Fita.paraLink(this.fita); }
  abrirLink(hash) {
    const fita = Fita.doLink(hash);
    if (fita) this.#muda({ historico: this.#guardada(), fita, texto: '', cursor: 0, fechada: true, erro: null, repetir: null });
    return Boolean(fita);
  }

  // ------------------------------------------------------------ o que aparece
  /** Trecho do eixo x que o gráfico mostra: [de, até]. null volta para o automático. */
  set janela(j) { this.#janela = j; for (const f of this.#ouvintes) f(); }

  #previa() { // resultado enquanto digita: se a conta está pela metade, vale até onde ela faz sentido
    for (let t = this.#e.texto, k = 0; t.trim() && k < 8; k++) {
      try { return this.#calcular(t); } catch (x) { if (!x.incompleto) return null; t = atomos(t).slice(0, -1).join(''); }
    }
    return null;
  }

  /**
   * Tudo que um visor precisa saber:
   * { ligada, expressao, cursor, texto, unidade, expoente, aprox, detalhe, copia, previa, erro, memoria, angulo, grafico }
   */
  get visor() {
    const e = this.#e, valor = (id) => this.valores.linhas.get(id), linha = e.fechada && this.#ultimaLinha, texto = linha ? linha.texto : e.texto;
    const v = { ligada: e.ligada, expressao: mostrar(texto, valor), cursor: linha ? null : mostrar(e.texto.slice(0, e.cursor), valor).length,
      texto: '', unidade: '', expoente: null, aprox: false, detalhe: '', copia: '', previa: false, erro: false, memoria: Boolean(e.memoria), angulo: e.angulo, grafico: null };
    if (!e.ligada) return { ...v, expressao: '', cursor: null };
    const erro = (detalhe) => ({ ...v, texto: 'Erro', detalhe, erro: true });
    if (e.erro) return erro(e.erro);
    if (linha) { const r = this.valores.porId.get(linha.id); return r.ok ? { ...v, ...r.descricao } : erro(r.erro); }
    if (!e.texto.trim()) return { ...v, texto: '0', copia: '0' };
    const r = this.#previa();
    if (!r) return { ...v, previa: true };
    if (!r.funcao) return { ...v, ...descrever(r), previa: true };
    let trig = false;
    if (e.angulo === 'grau') trig = /sen|cos|tan|sin|tg/i.test(e.texto);
    const [x0, x1] = this.#janela ?? (trig ? [-360, 360] : [-10, 10]);
    return { ...v, previa: true, grafico: desenhar(compilar(r.arvore, r.contexto), { x0, x1 }) };
  }
}

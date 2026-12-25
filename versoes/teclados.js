// Onde fica cada tecla em cada versão, para o CSS e para o 3D lerem do mesmo lugar.
//
// Cada linha: [id, rótulo, cor, coluna, linha, largura, altura, como se lê em voz alta, onclick]
// O onclick das versões antigas é o mesmo texto que está no HTML delas (o teste confere).

const tecla = ([id, rotulo, cor, col, lin, larg = 1, alt = 1, voz = rotulo, onclick = null]) => Object.freeze({ id, rotulo, cor, col, lin, larg, alt, voz, onclick });
const VOZ = { '/': 'dividir', '*': 'multiplicar', '-': 'subtrair', '+': 'somar', '=': 'igual', ',': 'vírgula' };

const original = ['ac 0 / *', '7 8 9 -', '4 5 6 +', '1 2 3 ='].flatMap((l, lin) => l.split(' ').map((id, col) => {
  const nome = { ac: 'ac()', '/': 'dividir()', '*': 'multiplicar()', '-': 'subtrair()', '+': 'somar()', '=': 'igualual()' }[id];
  return tecla([id, { ac: 'AC', '*': 'x' }[id] ?? id, id === 'ac' ? 'vermelho' : nome ? 'laranja' : 'cinza', col, lin, 1, 1, id === 'ac' ? 'limpar' : VOZ[id] ?? id, nome ?? `num${id}()`]);
}));
const otimizada = original.map((t) => tecla([t.id, { ac: 'C' }[t.id] ?? t.id, t.cor, t.col, t.lin, 1, 1, t.voz,
  t.id === 'ac' ? 'limpar()' : t.id === '=' ? 'calcular()' : /\d/.test(t.id) ? `adicionarValor('${t.id}')` : `adicionarOperador('${t.id}')`]));

const valor = (id, col, lin) => [id, id === '.' ? '•' : id, 'preta', col, lin, 1, 1, id === '.' ? 'ponto' : id, `adicionarValor('${id}')`];
const operador = (id, rotulo, col, lin, voz, cor = 'preta', alt = 1) => [id, rotulo, cor, col, lin, 1, alt, voz, `adicionarOperador('${id}')`];
const realista = [
  ['on', 'ON/CE', 'turquesa', 0, 0, 1, 1, 'ligar e limpar', 'limpar()'], ['mrc', 'MRC', 'amarela', 1, 0, 1, 1, 'MRC', 'som()'],
  ['m-', 'M−', 'amarela', 2, 0, 1, 1, 'M menos', 'msub()'], ['m+', 'M+', 'amarela', 3, 0, 1, 1, 'M mais', 'madd()'],
  ['off', 'OFF', 'preta', 0, 1, 1, 1, 'desligar', 'off()'], operador('raiz', '√', 1, 1, 'raiz'), operador('%', '%', 2, 1, 'porcento'), operador('/', '÷', 3, 1, 'dividir'),
  valor('7', 0, 2), valor('8', 1, 2), valor('9', 2, 2), operador('*', '×', 3, 2, 'multiplicar'),
  valor('4', 0, 3), valor('5', 1, 3), valor('6', 2, 3), operador('-', '−', 3, 3, 'subtrair'),
  valor('1', 0, 4), valor('2', 1, 4), valor('3', 2, 4), operador('+', '+', 3, 4, 'somar', 'turquesa', 2),
  valor('0', 0, 5), valor('.', 1, 5), ['=', '=', 'preta', 2, 5, 1, 1, 'igual', 'calcular()'],
].map(tecla);

const n = (id, col, lin) => [id, id, 'cinza', col, lin];
const definitiva = [
  ['on', 'ON/CE', 'turquesa', 0, 0, 1, 1, 'ligar, ou apagar o último número'], ['mrc', 'MRC', 'amarela', 1, 0, 1, 1, 'usar a memória; duas vezes, zerar'],
  ['m-', 'M−', 'amarela', 2, 0, 1, 1, 'tirar da memória'], ['m+', 'M+', 'amarela', 3, 0, 1, 1, 'somar na memória'], ['off', 'OFF', 'preta', 4, 0, 1, 1, 'desligar'],
  ['sen', 'sen', 'preta', 0, 1, 1, 1, 'seno'], ['cos', 'cos', 'preta', 1, 1, 1, 1, 'cosseno'], ['tan', 'tan', 'preta', 2, 1, 1, 1, 'tangente'],
  ['ln', 'ln', 'preta', 3, 1, 1, 1, 'logaritmo natural'], ['log', 'log', 'preta', 4, 1, 1, 1, 'logaritmo na base 10'],
  ['x', 'x', 'preta', 0, 2, 1, 1, 'x, desenha o gráfico'], ['pi', 'π', 'preta', 1, 2, 1, 1, 'pi'], ['raiz', '√', 'preta', 2, 2, 1, 1, 'raiz quadrada'],
  ['^', 'xʸ', 'preta', 3, 2, 1, 1, 'elevado a'], ['!', 'n!', 'preta', 4, 2, 1, 1, 'fatorial'],
  ['(', '(', 'preta', 0, 3, 1, 1, 'abre parêntese'], [')', ')', 'preta', 1, 3, 1, 1, 'fecha parêntese'], ['%', '%', 'preta', 2, 3, 1, 1, 'por cento'],
  ['apaga', '⌫', 'preta', 3, 3, 1, 1, 'apagar'], ['ac', 'AC', 'vermelho', 4, 3, 1, 1, 'limpar tudo'],
  n('7', 0, 4), n('8', 1, 4), n('9', 2, 4), ['/', '÷', 'laranja', 3, 4, 1, 1, 'dividir'], ['desfazer', '↶', 'preta', 4, 4, 1, 1, 'desfazer'],
  n('4', 0, 5), n('5', 1, 5), n('6', 2, 5), ['*', '×', 'laranja', 3, 5, 1, 1, 'multiplicar'], ['angulo', 'G/R', 'preta', 4, 5, 1, 1, 'trocar entre grau e radiano'],
  n('1', 0, 6), n('2', 1, 6), n('3', 2, 6), ['-', '−', 'laranja', 3, 6, 1, 1, 'subtrair'], ['=', '=', 'turquesa', 4, 6, 1, 2, 'igual'],
  n('0', 0, 7), [',', ',', 'cinza', 1, 7, 1, 1, 'vírgula'], ['sinal', '±', 'cinza', 2, 7, 1, 1, 'trocar o sinal'], ['+', '+', 'laranja', 3, 7, 1, 1, 'somar'],
].map(tecla);

export const VERSOES = Object.freeze({
  original: { nome: 'Original', ano: 'v1.0, 2017', colunas: 4, linhas: 4, visor: 'cinza', teclas: original, arquivo: 'origem/original/js/calculo.js', pagina: 'origem/original/index.html',
    manias: ['2 + 3 + 4 = dá 7: ela só lembra da última conta.', 'Apertar = de novo troca o segundo número por zero: 2 + 3 = 5, e outro = dá 2.'] },
  otimizada: { nome: 'Otimizada', ano: 'v1.1, 2023', colunas: 4, linhas: 4, visor: 'cinza', teclas: otimizada, arquivo: 'origem/legado-otimizado/js/calc.js', pagina: 'origem/legado-otimizado/index.html',
    manias: ['Aprendeu a encadear: 2 + 3 + 4 = dá 9.', 'Depois do =, o próximo número gruda no resultado: 2 + 3 = 5, e um 4 vira 54.'] },
  realista: { nome: 'Realista', ano: 'v2.0, 2023', colunas: 4, linhas: 6, visor: 'cristal', teclas: realista, arquivo: 'origem/realista/assets/js/calc.js', pagina: 'origem/realista/index.html',
    // o teclado físico dela: código da tecla → tecla da máquina (o = do teclado soma, porque fica junto do +)
    teclado: { 48: '0', 49: '1', 50: '2', 51: '3', 52: '4', 53: '5', 54: '6', 55: '7', 56: '8', 57: '9', 187: '+', 189: '-', 191: '/', 88: '*', 13: '=', 8: 'on', 27: 'on' },
    manias: ['√ e % estão no plástico, mas o código ainda não sabia fazer: a conta volta zero.', 'MRC, M− e M+ só fazem o bipe.'] },
  definitiva: { nome: 'Definitiva', ano: 'v3.0', colunas: 5, linhas: 8, visor: 'cristal', teclas: definitiva, arquivo: null, pagina: null, manias: [] },
});

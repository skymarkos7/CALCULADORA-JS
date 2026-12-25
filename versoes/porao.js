// O porão: onde o código antigo continua rodando de verdade.
//
// Cada arquivo de origem/ é lido como texto e executado dentro de uma função só dele, sem mudar uma letra. Ele pede
// document.getElementById('visor') e recebe um visor de mentira, feito aqui; o resto é por conta dele. Assim as três
// versões moram na mesma página sem uma mexer nas variáveis da outra.

import { VERSOES } from './teclados.js';

const VARIAVEIS = { original: ['n1', 'n2', 'nr', 'op', 'mostrador'], otimizada: ['valorAnterior', 'operador', 'valorAtual', 'qtd'], realista: ['valorAnterior', 'operador', 'valorAtual', 'qtd'] };

function compilar(parametros, corpo) {
  try { return new Function(...parametros, corpo); } catch (e) {
    if (!(e instanceof EvalError) || typeof document === 'undefined') throw e;
    // página com regra que proíbe new Function: a mesma coisa por uma tag <script>
    const s = document.createElement('script');
    s.textContent = `globalThis.__porao = function (${parametros}) {${corpo}\n}`;
    document.head.append(s); s.remove();
    const f = globalThis.__porao; delete globalThis.__porao;
    return f;
  }
}

/** Em que linhas do arquivo mora uma função (a contar de 1), para o verso da máquina mostrar. */
export function ondeFica(codigo, nome) {
  const inicio = codigo.search(new RegExp(`function\\s+${nome}\\s*\\(`));
  if (inicio < 0) return null;
  let i = codigo.indexOf('{', inicio), fundo = 0;
  do { if (codigo[i] === '{') fundo++; else if (codigo[i] === '}') fundo--; i++; } while (fundo && i < codigo.length);
  const linha = (p) => codigo.slice(0, p).split('\n').length;
  return { inicio: linha(inicio), fim: linha(i) };
}

/**
 * Liga uma versão antiga a partir do texto do arquivo dela.
 * apertar(id) → { visor, funcao, linhas, bipe, falhou }; espiar() → as variáveis do código, ao vivo.
 */
export function abrirVersao(id, codigo) {
  const { teclas } = VERSOES[id], ouvintes = [];
  let mostrado = '0', bipes = 0;
  const visor = { set innerHTML(v) { mostrado = String(v); }, get innerHTML() { return mostrado; }, set value(v) { mostrado = String(v); }, get value() { return mostrado; } };
  const documento = { getElementById: () => visor, addEventListener: (_, f) => ouvintes.push(f) };
  const som = { pause() {}, play() { bipes++; }, currentTime: 0 };
  // `mostradorPessistente` nunca foi declarada no original: em 2017 virava variável global. Aqui ela nasce como
  // parâmetro, e o efeito é o mesmo sem vazar para a página.
  const corpo = `${codigo}\n;return { teclas: { ${teclas.map((t) => `${JSON.stringify(t.id)}() { ${t.onclick} }`).join(', ')} }, espiar: () => ({ ${VARIAVEIS[id]} }) };`;
  const dentro = compilar(['document', 'console', 'som', 'mostradorPessistente'], corpo)(documento, { log() {} }, som);

  const roda = (t, faz) => {
    const antes = bipes, funcao = /^\w+/.exec(t.onclick)[0], linhas = ondeFica(codigo, funcao);
    let falhou = null;
    try { faz(); } catch (e) { falhou = String(e.message); } // som(), madd() e msub() não existem no código: no navegador o clique dava erro
    return { visor: mostrado, funcao: linhas && funcao, linhas, bipe: id === 'realista' || bipes > antes, falhou };
  };
  return {
    id, codigo,
    get visor() { return mostrado; },
    espiar: () => dentro.espiar(),
    apertar(tecla) { const t = teclas.find((x) => x.id === tecla); return t ? roda(t, dentro.teclas[tecla]) : null; },
    /** Teclado físico: passa pelo mesmo keyup da versão realista, com o código da tecla. */
    teclar(keyCode) {
      const t = teclas.find((x) => x.id === VERSOES[id].teclado?.[keyCode]);
      return t && ouvintes.length ? { ...roda(t, () => ouvintes.forEach((f) => f({ keyCode }))), tecla: t.id } : null;
    },
  };
}

/** Busca o arquivo antigo e liga a versão. */
export async function carregarVersao(id, buscar = async (u) => (await fetch(new URL(`../${u}`, import.meta.url))).text()) {
  return abrirVersao(id, await buscar(VERSOES[id].arquivo));
}

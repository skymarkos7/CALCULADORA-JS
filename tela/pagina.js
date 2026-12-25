// A página em CSS. Ela não faz conta nenhuma: só liga os botões e o papel ao Aparelho.

import { Aparelho } from '../versoes/aparelho.js';
import { VERSOES } from '../versoes/teclados.js';
import { pintarVisor } from '../visor/visor.js';
import { som } from './som.js';

const $ = (s) => document.querySelector(s);
const cria = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
let caixa = null;
try { caixa = localStorage; } catch { /* navegador sem armazenamento: funciona, só não lembra */ }
const aparelho = new Aparelho({ armazem: caixa }), maquina = aparelho.maquina;
globalThis.aparelho = aparelho; // para brincar pelo console

// ------------------------------------------------------------ teclas
const icone = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ROTULOS = { '^': '<span>x<sup>y</sup></span>', on: '<span class="once"><b>ON</b><b>CE</b></span>', apaga: icone('M9 5h11v14H9l-6-7zM12 9l5 6M17 9l-5 6'), desfazer: icone('M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3') };
const botoes = new Map(), dedos = new Map();

function montarTeclas() {
  const { colunas, teclas } = aparelho.dados;
  botoes.clear();
  $('#teclas').style.gridTemplateColumns = `repeat(${colunas}, minmax(0, 1fr))`;
  $('#teclas').replaceChildren(...teclas.map((t) => {
    const b = cria('button', { type: 'button', className: `tecla ${t.cor}`, ariaLabel: t.voz });
    b.innerHTML = ROTULOS[t.id] ?? t.rotulo;
    b.dataset.id = t.id;
    b.style.gridArea = `${t.lin + 1} / ${t.col + 1} / span ${t.alt} / span ${t.larg}`;
    b.style.setProperty('--i', t.col + t.lin);
    botoes.set(t.id, b);
    return b;
  }));
}
// responde quando o dedo encosta, não quando levanta; vários dedos valem ao mesmo tempo
$('#teclas').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.tecla');
  if (!b || e.button) return;
  dedos.set(e.pointerId, b);
  aparelho.apertar(b.dataset.id);
  navigator.vibrate?.(8);
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { dedos.get(e.pointerId)?.classList.remove('baixa'); dedos.delete(e.pointerId); });
$('#teclas').addEventListener('mousedown', (e) => e.preventDefault()); // não rouba o foco: Enter continua sendo "="
$('#teclas').addEventListener('click', (e) => { const b = e.target.closest('.tecla'); if (b && e.detail === 0) aparelho.apertar(b.dataset.id); }); // teclado e leitor de tela

aparelho.aoApertar(({ id }) => {
  const b = botoes.get(id);
  b?.classList.add('baixa');
  setTimeout(() => { if (![...dedos.values()].includes(b)) b?.classList.remove('baixa'); }, 110);
  som.tocar({ bipe: aparelho.versao === 'realista' });
  if (id === 'on') varrer();
  else if (id === '=') setTimeout(anunciar, 60);
});

const escrevendo = (e) => e.target.closest?.('#papel input, #papel button, #papel summary');
addEventListener('keydown', (e) => {
  if (escrevendo(e) || e.key === 'Tab' || (/^(Enter| )$/.test(e.key) && e.target.closest('button, a')) || (/^Arrow/.test(e.key) && e.target.type === 'radio')) return;
  if (aparelho.teclado(e)) e.preventDefault();
});
addEventListener('paste', (e) => { if (escrevendo(e) || aparelho.antiga) return; e.preventDefault(); maquina.escrever(e.clipboardData.getData('text')); });
addEventListener('copy', (e) => { if (escrevendo(e) || String(getSelection())) return; e.preventDefault(); e.clipboardData.setData('text', aparelho.visor.copia); });
// teclado de celular não manda keydown que preste: lê o que caiu no campo e esvazia
const entrada = $('#entrada'), engole = () => { if (entrada.value) maquina.escrever(entrada.value); entrada.value = ''; };
entrada.addEventListener('input', (e) => { if (!e.isComposing) engole(); });
entrada.addEventListener('compositionend', engole);

// ------------------------------------------------------------ visor
const tela = $('#visor'), ctx = tela.getContext('2d');
let luz = 1, alvo = 1, varredura = 0, pedido = 0;
function quadro() {
  pedido = 0;
  luz += (alvo - luz) * 0.09;
  if (Math.abs(alvo - luz) < 0.01) luz = alvo;
  varredura = Math.max(0, varredura - 0.035);
  const k = Math.min(2, devicePixelRatio || 1), w = tela.clientWidth, h = tela.clientHeight;
  if (tela.width !== Math.round(w * k)) tela.width = Math.round(w * k);
  if (tela.height !== Math.round(h * k)) tela.height = Math.round(h * k);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  pintarVisor(ctx, w, h, aparelho.visor, { tipo: aparelho.dados.visor, luz, varredura: Math.min(1, varredura) });
  if (luz !== alvo || varredura) redesenhar();
}
const redesenhar = () => { pedido ||= requestAnimationFrame(quadro); };
new ResizeObserver(redesenhar).observe(tela);
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const varrer = () => { if (!calmo.matches && aparelho.dados.visor === 'cristal') { varredura = 1.3; redesenhar(); } };
const cobrir = (sim) => () => { alvo = sim ? 0.06 : 1; redesenhar(); };
for (const [t, sim] of [['pointerenter', true], ['pointerdown', true], ['pointerleave', false], ['pointerup', false], ['pointercancel', false]]) $('#solar').addEventListener(t, cobrir(sim));

function anunciar() {
  const v = aparelho.visor;
  $('#anuncio').textContent = v.erro ? v.detalhe : `${v.expressao && `${v.expressao} = `}${v.copia} ${v.detalhe}`.trim();
}

// ------------------------------------------------------------ fita
const itens = new Map(), aviso = (t) => { $('#aviso').textContent = t; };
function novaLinha(id) {
  const nome = cria('input', { className: 'nome', placeholder: 'dar nome', ariaLabel: `Nome da linha ${id}`, autocomplete: 'off', maxLength: 30 });
  const conta = cria('input', { className: 'conta', ariaLabel: `Conta da linha ${id}`, autocomplete: 'off', spellcheck: false });
  const r = cria('button', { type: 'button', className: 'r', title: 'Usar este valor na conta' }), x = cria('button', { type: 'button', className: 'x', textContent: '×', ariaLabel: `Apagar a linha ${id}` });
  const texto = () => maquina.fita.linhas.find((l) => l.id === id)?.texto ?? '';
  conta.onfocus = () => { conta.value = texto(); if (/@\d/.test(conta.value)) aviso('@1 é o resultado da linha 1.'); };
  conta.oninput = () => maquina.editarLinha(id, conta.value);
  conta.onblur = () => { aviso(''); desenharFita(); };
  conta.onkeydown = nome.onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  nome.onchange = () => { try { maquina.batizarLinha(id, nome.value); aviso(''); } catch (e) { aviso(e.message); nome.value = ''; } };
  r.onclick = () => maquina.usarLinha(id);
  x.onclick = () => maquina.apagarLinha(id);
  return Object.assign(cria('li', {}, cria('span', { className: 'n', textContent: id }), nome, conta, r, x), { nome, conta, r });
}
function desenharFita() {
  const { linhas } = maquina.fita, vivos = new Set(linhas.map((l) => l.id));
  for (const [id, li] of itens) if (!vivos.has(id)) { li.remove(); itens.delete(id); }
  let nova = false;
  for (const l of linhas) {
    let li = itens.get(l.id);
    if (!li) { li = novaLinha(l.id); itens.set(l.id, li); nova = true; }
    const v = maquina.valores.porId.get(l.id), d = v.descricao;
    if (document.activeElement !== li.conta) li.conta.value = maquina.mostrarLinha(l);
    if (document.activeElement !== li.nome) li.nome.value = l.nome;
    li.r.textContent = v.ok ? (d.expoente === null ? `${d.texto}${d.unidade && ` ${d.unidade}`}` : d.copia) : v.erro;
    li.r.classList.toggle('erro', !v.ok);
  }
  if (nova || $('#linhas').children.length !== linhas.length) $('#linhas').replaceChildren(...linhas.map((l) => itens.get(l.id)));
  if (nova) $('#folha').scrollTop = $('#linhas').offsetHeight;
  $('#vazia').hidden = linhas.length > 0;
  for (const b of $('#acoes').children) b.hidden = !linhas.length && b.dataset.faz !== 'resultado';
  const h = maquina.historico;
  $('#rasgadas').hidden = !h.length;
  $('#rasgadas summary').textContent = h.length === 1 ? '1 fita rasgada' : `${h.length} fitas rasgadas`;
  $('#rasgadas ul').replaceChildren(...h.map((f, i) => cria('li', {}, cria('button', { type: 'button', onclick: () => maquina.recuperar(i),
    textContent: `${new Date(f.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}, ${f.fita.linhas.length === 1 ? '1 linha' : `${f.fita.linhas.length} linhas`}` }))));
}
$('#exemplos').append(...['10 pol em cm', 'hoje + 45 dias', '1200 em 10x a 2%', 'x² − 3'].map((t) => cria('li', {}, cria('button', { type: 'button', textContent: t, onclick: () => { maquina.apertar('on'); maquina.apertar('ac'); maquina.escrever(t); if (!t.includes('x²')) maquina.apertar('='); } }))));
$('#acoes').addEventListener('click', async (e) => {
  const faz = e.target.dataset.faz;
  if (!faz) return;
  if (faz === 'rasgar') return maquina.rasgar();
  const texto = { resultado: () => aparelho.visor.copia, fita: () => maquina.textoDaFita(), link: () => location.href.split('#')[0] + maquina.link() }[faz]();
  try { await navigator.clipboard.writeText(texto); aviso('Copiado.'); } catch { aviso('O navegador não deixou copiar.'); }
});
$('#puxar').onclick = () => { const aberta = $('#papel').toggleAttribute('data-aberta'); $('#puxar').setAttribute('aria-expanded', aberta); atualizar(); if (aberta && !aparelho.antiga) $('#folha').scrollTop = $('#folha').scrollHeight; };

// ------------------------------------------------------------ verso: o código antigo, com a função da última tecla acesa
let codigoDe = null;
function desenharVerso() {
  const v = aparelho.antiga;
  if (!v) return;
  if (codigoDe !== v.id) {
    codigoDe = v.id;
    const { arquivo, pagina, ano, manias } = aparelho.dados;
    $('#arquivo').replaceChildren(`${arquivo.split('/').pop()}, ${ano}`, cria('a', { href: pagina, textContent: 'Abrir a página antiga' }));
    $('#codigo').replaceChildren(...v.codigo.split('\n').map((t, i) => { const s = cria('span', { textContent: t }); s.dataset.n = i + 1; return s; }));
    $('#manias').replaceChildren(...manias.map((t) => cria('li', { textContent: t })));
  }
  $('#variaveis').replaceChildren(...Object.entries(v.espiar()).map(([n, x]) => cria('div', {}, cria('dt', { textContent: n }), cria('dd', { textContent: JSON.stringify(x) ?? 'undefined' }))));
  const { inicio, fim } = aparelho.ultimo?.linhas ?? { inicio: 0, fim: -1 }, spans = [...$('#codigo').children];
  spans.forEach((s, i) => s.classList.toggle('viva', i + 1 >= inicio && i + 1 <= fim));
  if (inicio) $('#codigo').scrollTop = spans[inicio - 1].offsetTop - $('#codigo').offsetTop - 40;
}

// ------------------------------------------------------------ chave de versão e o resto
$('#chave').append(...Object.entries(VERSOES).map(([id, v], i) => {
  const r = cria('input', { type: 'radio', name: 'versao', value: id, checked: id === 'definitiva' });
  r.onchange = async () => { $('#chave').style.setProperty('--pos', i); await aparelho.trocar(id); document.body.dataset.versao = id; montarTeclas(); atualizar(); varrer(); };
  return cria('label', {}, r, v.nome);
}));
$('#som').onclick = () => { som.ligado = !som.ligado; $('#som').textContent = som.ligado ? 'Som ligado' : 'Som desligado'; $('#som').setAttribute('aria-pressed', som.ligado); som.tocar(); };

function atualizar() {
  redesenhar();
  if (aparelho.antiga) desenharVerso(); else desenharFita();
  const aberta = $('#papel').hasAttribute('data-aberta'), l = maquina.fita.linhas.at(-1), v = l && maquina.valores.porId.get(l.id);
  $('#puxar').textContent = aparelho.antiga ? (aberta ? 'Fechar o código' : 'Ver o código desta versão') : aberta ? 'Fechar a fita' : l ? `${maquina.mostrarLinha(l)} = ${v.ok ? v.descricao.texto : 'Erro'}  ▾` : 'Abrir a fita ▾';
}
aparelho.aoMudar(atualizar);
addEventListener('hashchange', () => maquina.abrirLink(location.hash));
montarTeclas();
maquina.abrirLink(location.hash);
atualizar();
varrer();

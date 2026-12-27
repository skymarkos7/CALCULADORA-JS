// A página. Ela não faz conta nenhuma: liga o Aparelho, que sabe calcular, ao que se vê e se aperta.
//
// Os botões são HTML de verdade (leitor de tela, Tab e vários dedos funcionam). Com WebGL eles ficam transparentes e
// deitados em cima do objeto em 3D, na mesma perspectiva; sem WebGL, o CSS pinta neles a mesma máquina. Os dois casos
// usam a mesma planta, em milímetros (versoes/planta.js).

import { Aparelho } from '../versoes/aparelho.js';
import { escala, planta, toque } from '../versoes/planta.js';
import { VERSOES } from '../versoes/teclados.js';
import { pintarVisor } from '../visor/visor.js';
import { som } from './som.js';

const $ = (s) => document.querySelector(s), limita = (v, a, b) => Math.min(b, Math.max(a, v)), espera = (ms) => new Promise((f) => setTimeout(f, ms));
const cria = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const html = document.documentElement, [palco, corpo, teclas, papel, verso, folha, acoes, puxar, botaoVirar] = ['#palco', '#corpo', '#teclas', '#papel', '#verso', '#folha', '#acoes', '#puxar', '#virar'].map($);
const movimento = matchMedia('(prefers-reduced-motion: reduce)'), ORDEM = Object.keys(VERSOES);
let caixa = null;
try { caixa = localStorage; } catch { /* navegador sem armazenamento: funciona, só não lembra */ }
const aparelho = new Aparelho({ armazem: caixa }), maquina = aparelho.maquina;
globalThis.aparelho = aparelho; // para brincar pelo console

let p = null, objeto = null, k = 5; // a planta em uso, o objeto 3D (se houver) e quantos pixels vale um milímetro
let virada = false, aberta = false, contando = false, ocupada = false;

// ------------------------------------------------------------ onde fica cada coisa
const plantas = new Map();
function medir() {
  const w = palco.clientWidth, v = aparelho.versao, mao = w < 700 && w < palco.clientHeight * 1.15 && w < innerHeight * 1.5; // a janela também conta: na mão o palco tem altura mínima, e deitar o aparelho não mudaria nada
  html.toggleAttribute('data-mao', mao);
  const h = palco.clientHeight, nova = v === 'definitiva', baixa = h < 500;
  const altura = mao && nova ? Math.round(limita((h - 122) / ((w - 14) / 92), 152, 184)) : 0, nome = `${v} ${mao} ${altura}`;
  if (!plantas.has(nome)) plantas.set(nome, planta(v, { deitada: !mao, altura }));
  p = plantas.get(nome);
  const m = { w, h, lado: mao ? 7 : Math.max(16, w * 0.03) };
  if (nova) Object.assign(m, mao ? { base: 10, topo: Math.max(30, h - 10 - p.A * ((w - 14) / p.L)) } : { base: baixa ? 10 : 60 + Math.max(0, h * 0.735 - 60 - (w - 2 * m.lado) * 0.6) * 0.45, topo: baixa ? 34 : h * 0.265 }); // tela em pé: sobra altura, então a máquina sobe um pouco
  else Object.assign(m, mao ? { base: 16, topo: 62, lado: 14 } : { base: baixa ? 12 : 64, topo: baixa ? 12 : 40, lado: w * 0.06 });
  if (nova && aberta && (mao || lendo())) m.desce = limita(altoDaFita() + (mao ? 84 : 104) - m.topo, mao ? h * 0.2 : 0, h * (lendo() ? 0.6 : 0.52)); // desce só o que a fita pede
  return m;
}
/** Sem 3D, os mesmos planos em CSS simples: a máquina vista de cima. */
function planosCss(m) {
  const kc = Math.min((m.w - 2 * m.lado) / p.L, (m.h - m.topo - m.base) / p.A), x = (m.w - p.L * kc) / 2, y = (p.papel ? m.h - m.base - p.A * kc : m.topo + (m.h - m.topo - m.base - p.A * kc) / 2) + (m.desce ?? 0), vai = (a, b) => `translate(${a.toFixed(2)}px, ${b.toFixed(2)}px)`;
  const r = { k: kc, corpo: vai(x, y), teclas: vai(x, y), verso: { k: kc, w: p.etiqueta.w, h: p.etiqueta.h, m: vai(x + (p.etiqueta.x - p.etiqueta.w / 2) * kc, y + (p.etiqueta.y - p.etiqueta.h / 2) * kc) } };
  if (p.papel) {
    const px = x + (p.fenda.x - p.papel / 2) * kc, py = y + 2, max = (py - 12) / kc, alvo = Math.min(max, papelMm); // aqui o papel sai de trás do corpo: termina na borda, senão a última linha some
    r.papel = { k: kc, w: p.papel, h: alvo, max, m: vai(px, py - alvo * kc) }; r.fita = { x0: px, x1: px + p.papel * kc, y0: py - max * kc, y1: py, chao: y };
  }
  return r;
}
const altoDaFita = () => [...folha.children].reduce((s, e) => s + e.offsetHeight, 0) + 14;
let medidas = null, papelMm = 0, planos = null;
/** Deita cada pedaço de HTML sobre a sua face da máquina. */
function assentar() {
  if (ocupada) return;
  planos = objeto ? objeto.planos() : planosCss(medidas);
  k = planos.k;
  const poe = (e, q, w, h, m) => { e.style.setProperty('--k', `${q}px`); e.style.width = `${w * q}px`; e.style.height = `${h * q}px`; e.style.transform = m; };
  poe(corpo, k, p.L, p.A, planos.corpo); poe(teclas, k, p.L, p.A, planos.teclas); poe(verso, planos.verso.k, planos.verso.w, planos.verso.h, planos.verso.m);
  papel.hidden = !p.papel || virada;
  if (planos.papel) {
    const { k: q, w, h, m } = planos.papel, f = planos.fita;
    poe(papel, q, w, h, m);
    acoes.style.setProperty('--x', `${f.x0.toFixed(1)}px`); acoes.style.setProperty('--y', `${f.chao.toFixed(1)}px`);
  }
}
/** Mede a tela de novo e arruma tudo no lugar, sem animação. */
function arrumar() {
  const poe = () => { const antes = p; medidas = medir(); if (p !== antes) montar(); objeto?.arrumar(p, medidas); assentar(); };
  poe();
  if (aberta) poe(); // a máquina desce o que o texto pede, e a altura dele só se sabe na escala nova
  esticar(); redesenhar();
}

// ------------------------------------------------------------ a história de por que ela existe
// Sem conta nenhuma, é ela que está no papel, só o comecinho para fora. As versões antigas não têm papel: lá, um pedaço dele pousa por cima.
const historia = $('#historia'), nota = $('#nota'), lendo = () => contando || !maquina.fita.linhas.length;
let volta = null; // quem abriu pelo teclado recebe o foco de volta. Pelo mouse, ninguém: senão o Enter da conta seguinte abriria de novo
const lembrar = () => { const e = document.activeElement; volta = e?.matches(':focus-visible') ? (virada && p.papel ? botaoVirar : e) : null; };
const comeco = () => { const e = historia.children[1]; return e.offsetTop + e.offsetHeight - parseFloat(getComputedStyle(e).lineHeight) * 0.6; }; // até o primeiro parágrafo, com a última linha ainda entrando na fenda
async function contar() {
  lembrar();
  if (!p.papel) { nota.firstElementChild.append(historia); historia.hidden = false; nota.showModal(); return historia.focus({ preventScroll: true }); }
  if (virada) await virar();
  return abrir(!(aberta && lendo()), true);
}
for (const b of document.querySelectorAll('#porque, .relato')) b.onclick = contar;
nota.onclick = (e) => { if (!e.target.closest('article')) nota.close(); }; // o botão, ou qualquer lugar fora do papel
nota.onclose = () => { folha.append(historia); if (!volta) document.activeElement?.blur(); };
/** Escolhe o que está no papel, a fita ou a história, e diz se mudou. */
function folhear() {
  const le = lendo(), mudou = historia.hidden === le;
  historia.hidden = !le; $('#linhas').hidden = le; html.toggleAttribute('data-historia', le);
  puxar.ariaLabel = le ? 'Ler por que ela existe' : 'Abrir a fita';
  return mudou;
}

// ------------------------------------------------------------ montar os botões
const mm = (e, q) => { e.hidden = !q; if (q) for (const [n, v] of Object.entries({ left: q.x - q.w / 2, top: q.y - q.h / 2, width: q.w, height: q.h })) e.style[n] = `calc(var(--k) * ${v.toFixed(3)})`; };
const icone = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ROTULOS = { '^': '<i>x<sup>y</sup></i>', on: '<i class="once"><b>ON</b><b>CE</b></i>', apaga: icone('M9 5h11v14H9l-6-7zM12 9l5 6M17 9l-5 6'), desfazer: icone('M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3') };
const botoes = new Map(), dedos = new Map(), visor = $('#visor');

function montar() {
  const { vidro: v, lcd, chave: c, marca } = p, nova = p.versao === 'definitiva';
  document.body.dataset.versao = p.versao; document.body.toggleAttribute('data-deitada', p.deitada);
  corpo.style.setProperty('--r', p.raio);
  mm($('#vidro'), v); $('#vidro').style.setProperty('--r', v.r); mm($('#solar'), p.solar);
  mm(visor, { ...lcd, x: lcd.x - v.x + v.w / 2, y: lcd.y - v.y + v.h / 2 });
  const cima = p.rotulo - 4.2, baixo = c.y + c.h / 2 + 1; // a área de toque da chave vai do nome da versão até o trilho
  mm($('#chave'), { x: c.x, y: (cima + baixo) / 2, w: c.w, h: baixo - cima }); $('#chave').style.setProperty('--h', c.h);
  $('#marca').hidden = !marca;
  if (marca) {
    const { x, y, corpo: t, linhas } = marca, e = $('#marca'), realista = p.versao === 'realista';
    const nome = [realista ? 'Realista' : 'Calculadora', linhas === 2 ? cria('br') : ' ', cria('small', { textContent: realista ? 'v2.0, 2023' : 'desde 2017' })];
    e.ariaHidden = realista;
    e.replaceChildren(...(realista ? nome : [cria('button', { type: 'button', title: 'Por que ela existe', ariaHasPopup: 'dialog', onclick: contar }, ...nome)])); // na definitiva, a data abre a história
    e.style.cssText = `top: calc(var(--k) * ${y - t * 0.95}); font-size: calc(var(--k) * ${t}); ${linhas === 2 && !realista ? `left: calc(var(--k) * ${x})` : `right: calc(var(--k) * ${p.L - x}); text-align: right`}`;
  }
  botoes.clear();
  teclas.replaceChildren(...p.teclas.map((t) => {
    const b = cria('button', { type: 'button', className: `tecla ${t.cor}`, ariaLabel: t.voz, innerHTML: `<span>${(nova && ROTULOS[t.id]) || (t.id === 'on' ? ROTULOS.on : `<i>${t.rotulo}</i>`)}</span>` });
    b.dataset.id = t.id; const q = toque(p, t); mm(b, q); b.style.setProperty('--cima', t.y - t.h / 2 - q.y + q.h / 2); b.style.setProperty('--baixo', q.y + q.h / 2 - t.y - t.h / 2); b.style.setProperty('--r', t.r); b.style.setProperty('--e', nova ? escala(t) : 1);
    botoes.set(t.id, b);
    return b;
  }));
}

// ------------------------------------------------------------ apertar
// responde quando o dedo encosta, não quando levanta; vários dedos valem ao mesmo tempo
teclas.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.tecla');
  if (!b || e.button) return;
  dedos.set(e.pointerId, b.dataset.id);
  aparelho.apertar(b.dataset.id);
  navigator.vibrate?.(8);
});
const seguras = new Map(); // tecla do teclado físico → tecla da máquina, enquanto a pessoa segura
const baixar = (id, sim) => { botoes.get(id)?.classList.toggle('baixa', sim); objeto?.apertar(id, sim); };
const soltar = (id) => { if (![...dedos.values(), ...seguras.values()].includes(id)) baixar(id, false); };
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { const id = dedos.get(e.pointerId); dedos.delete(e.pointerId); if (id) soltar(id); });
teclas.addEventListener('mousedown', (e) => e.preventDefault()); // não rouba o foco: Enter continua sendo "="
teclas.addEventListener('click', (e) => { const b = e.target.closest('.tecla'); if (b && e.detail === 0) aparelho.apertar(b.dataset.id); }); // teclado e leitor de tela

let ultimaFisica = null;
aparelho.aoApertar(({ id }) => {
  baixar(id, true);
  if (ultimaFisica) seguras.set(ultimaFisica, id);
  setTimeout(soltar, 95, id);
  som.tocar({ bipe: aparelho.versao === 'realista' });
  if (id === 'on') varrer();
  else if (id === '=') setTimeout(anunciar, 60);
});
const escrevendo = (e) => e.target.closest?.('#papel input');
addEventListener('keydown', (e) => {
  if (nota.open || escrevendo(e) || e.key === 'Tab' || (/^(Enter| )$/.test(e.key) && e.target.closest('button, a, summary')) || (/^(Arrow|Home|End|Page)/.test(e.key) && (e.target === folha || e.target.closest('#codigo, #chave')))) return;
  if (e.key === 'Escape' && (virada || aberta)) { if (virada) virar(); else abrir(false); return e.preventDefault(); }
  ultimaFisica = e.code || e.key;
  if (aparelho.teclado(e)) e.preventDefault();
  ultimaFisica = null;
});
addEventListener('keyup', (e) => { const c = e.code || e.key, id = seguras.get(c); seguras.delete(c); if (id) soltar(id); });
addEventListener('blur', () => { const ids = [...dedos.values(), ...seguras.values()]; dedos.clear(); seguras.clear(); ids.forEach(soltar); });
addEventListener('paste', (e) => { if (nota.open || escrevendo(e) || aparelho.antiga) return; e.preventDefault(); maquina.escrever(e.clipboardData.getData('text')); });
addEventListener('copy', (e) => { if (escrevendo(e) || String(getSelection())) return; e.preventDefault(); e.clipboardData.setData('text', aparelho.visor.copia); });
// teclado de celular não manda keydown que preste: lê o que caiu no campo e esvazia
const entrada = $('#entrada'), engole = () => { if (entrada.value && !aparelho.antiga) maquina.escrever(entrada.value); entrada.value = ''; };
entrada.addEventListener('input', (e) => { if (!e.isComposing) engole(); });
entrada.addEventListener('compositionend', engole);

// ------------------------------------------------------------ visor
const ctx = visor.getContext('2d');
let luz = 1, alvo = 1, varredura = 0, pedido = 0, antes = 0, congelado = false;
const mao = { x: 0, y: 0, forca: 0 }; // a mão que tapa a célula solar
function quadro(agora) {
  pedido = 0;
  const dt = antes ? Math.max(0, (agora - antes) / 1000) : 0.016; antes = agora; // tempo de verdade: em máquina lenta o visor pula quadros, mas não demora mais
  if (congelado) return;
  luz += (alvo - luz) * (1 - Math.exp(-dt / 0.2)); if (Math.abs(alvo - luz) < 0.01) luz = alvo;
  varredura = Math.max(0, varredura - dt * 2.1);
  const mm = objeto ? 5 : k, w = p.lcd.w * mm, h = p.lcd.h * mm, s = (objeto ? 12 : k * Math.min(2, devicePixelRatio || 1)) / mm, W = Math.round(w * s), H = Math.round(h * s);
  if (visor.width !== W || visor.height !== H) { visor.width = W; visor.height = H; }
  ctx.setTransform(s, 0, 0, s, 0, 0);
  pintarVisor(ctx, w, h, aparelho.visor, { tipo: aparelho.dados.visor, luz, varredura: Math.min(1, varredura) });
  objeto?.visor(visor);
  const f = alvo < 1 ? 0.8 : 0;
  if (f !== mao.forca) { mao.forca += (f - mao.forca) * (movimento.matches ? 1 : 1 - Math.exp(-dt / 0.07)); if (Math.abs(f - mao.forca) < 0.01) mao.forca = f; if (p.solar) objeto?.tapar(mao.x, mao.y, mao.forca); }
  if (luz !== alvo || varredura || f !== mao.forca) redesenhar(); else antes = 0;
}
const redesenhar = () => { pedido ||= requestAnimationFrame(quadro); };
const varrer = () => { if (!movimento.matches && aparelho.dados.visor === 'cristal') { varredura = 1.3; redesenhar(); } };
const solar = $('#solar'), cobrir = (sim) => (e) => { if (p.solar) { mao.x = p.solar.x - p.solar.w / 2 + e.offsetX / k; mao.y = p.solar.y - p.solar.h / 2 + e.offsetY / k; } alvo = sim ? 0.05 : 1; redesenhar(); };
for (const [t, sim] of [['pointerenter', true], ['pointerdown', true], ['pointerleave', false], ['pointerup', false], ['pointercancel', false]]) solar.addEventListener(t, cobrir(sim));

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
  conta.onkeydown = nome.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.target.blur(); e.stopPropagation(); } };
  nome.onchange = () => { try { maquina.batizarLinha(id, nome.value); aviso(''); } catch (e) { aviso(e.message); nome.value = ''; } };
  r.onclick = () => maquina.usarLinha(id);
  x.onclick = () => maquina.apagarLinha(id);
  return Object.assign(cria('li', {}, cria('span', { className: 'n', textContent: id }), nome, conta, r, x), { nome, conta, r });
}
function desenharFita() {
  const { linhas } = maquina.fita, vivos = new Set(linhas.map((l) => l.id));
  for (const [id, li] of itens) if (!vivos.has(id)) { li.remove(); itens.delete(id); }
  let nova = 0;
  for (const l of linhas) {
    let li = itens.get(l.id);
    if (!li) { li = novaLinha(l.id); itens.set(l.id, li); nova++; }
    const v = maquina.valores.porId.get(l.id), d = v.descricao;
    if (document.activeElement !== li.conta) li.conta.value = maquina.mostrarLinha(l);
    if (document.activeElement !== li.nome) li.nome.value = l.nome;
    li.r.textContent = v.ok ? (d.expoente === null ? `${d.texto}${d.unidade && ` ${d.unidade}`}` : d.copia) : v.erro;
    li.r.classList.toggle('erro', !v.ok);
    li.r.classList.toggle('devo', v.ok && /^[−-]/.test(d.texto)); // negativo sai em vermelho, como nas de escritório
  }
  if (nova || $('#linhas').children.length !== linhas.length) $('#linhas').replaceChildren(...linhas.map((l) => itens.get(l.id)));
  if (nova) contando = false; // fez conta: o papel volta para ela
  if (folhear() && aberta) { volta = null; queueMicrotask(() => abrir(false)); }
  esticar();
  if (nova) folha.scrollTop = folha.scrollHeight;
  for (const b of acoes.querySelectorAll('[data-faz=fita], [data-faz=link], [data-faz=rasgar]')) b.hidden = !linhas.length;
  const h = maquina.historico;
  $('#rasgadas').hidden = !h.length;
  $('#rasgadas summary').textContent = h.length === 1 ? '1 fita rasgada' : `${h.length} fitas rasgadas`;
  $('#rasgadas ul').replaceChildren(...h.map((f, i) => cria('li', {}, cria('button', { type: 'button', onclick: () => { $('#rasgadas').open = false; maquina.recuperar(i); },
    textContent: `${new Date(f.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}, ${f.fita.linhas.length === 1 ? '1 linha' : `${f.fita.linhas.length} linhas`}` }))));
}
/** Solta papel suficiente para o que está escrito (ou tudo que cabe na tela). */
let saiu = 0, teto = 0; // quantos pixels de texto já passaram pela fenda, e quantos cabem com a máquina no lugar dela
function esticar(recolhe = false) {
  if (!planos?.papel || ocupada || aparelho.antiga) return;
  const { k: q, max } = planos.papel, antes = saiu;
  if (!aberta) teto = max * q;
  saiu = virada ? 0 : lendo() && (recolhe || !aberta) ? Math.min(comeco(), teto) : altoDaFita(); papelMm = Math.min(max, saiu / q);
  objeto?.fita(papelMm);
  assentar();
  const andou = saiu > antes ? Math.min(saiu - antes, max * q) : saiu - Math.min(antes, max * q), alto = lendo() ? { height: `${Math.max(antes, saiu)}px` } : {}; // o texto anda grudado no papel, aos trancos, como o papel anda. Na fita a altura fica quieta: sem ela não há o que rolar, e a conta nova some
  if (objeto && !objeto.parada && (andou > 8 || (andou < -8 && lendo())) && !$('#linhas').contains(document.activeElement)) folha.animate([{ transform: `translateY(${andou}px)`, ...alto }, { transform: 'none', ...alto }], { duration: 380, easing: `steps(9, ${andou > 0 ? 'end' : 'start'})` }); // na dúvida, o texto fica abaixo da borda, nunca acima
}
const COLA = { 'Acréscimo': '1200 + 35%', 'Parcelas com juros': '1200 em 10x a 2%', 'Conversão': '10 pol em cm', 'Datas': 'hoje + 45 dias', 'Potência exata': '2^200', 'Gráfico': 'x² − 3' };
const mostra = (t, titulo) => cria('li', {}, Object.assign(cria('button', { type: 'button' }, ...(titulo ? [cria('small', { textContent: titulo })] : []), cria('span', { textContent: t })), { onclick: async () => { if (virada) await virar(); maquina.apertar('on'); maquina.apertar('ac'); maquina.escrever(t); if (!t.includes('x²')) maquina.apertar('='); anunciar(); } }));
$('#cola').append(...Object.entries(COLA).map(([titulo, t]) => mostra(t, titulo)));
acoes.addEventListener('click', async (e) => {
  const faz = e.target.dataset.faz;
  if (!faz) return;
  if (faz === 'fechar') return abrir(false);
  if (faz === 'rasgar') { som.tocar(); await objeto?.rasgar(); papelMm = saiu = 0; return maquina.rasgar(); }
  const texto = { resultado: () => aparelho.visor.copia, fita: () => maquina.textoDaFita(), link: () => location.href.split('#')[0] + maquina.link() }[faz]();
  try { await navigator.clipboard.writeText(texto); aviso('Copiado.'); } catch { aviso('O navegador não deixou copiar.'); }
  setTimeout(aviso, 2500, '');
});
/** A fita fica espiando em cima. Aberta, a máquina desce e o papel toma a tela: no celular, com as contas; em qualquer tela, com a história. */
let indo = null; // a abertura, ou o fechamento, em andamento
const abrir = (sim, conta = false) => (sim || aberta ? (indo = levar(sim, conta)) : indo);
const recolher = async () => { do await abrir(false); while (aberta && !ocupada); }; // mesmo que alguém puxe o papel de novo no meio
async function levar(sim, conta) {
  if (ocupada) return;
  const recolhe = !sim && !historia.hidden;
  if (recolhe) { folha.scrollTop = 0; esticar(true); }
  aberta = sim; html.toggleAttribute('data-aberta', sim); html.toggleAttribute('data-subindo', recolhe); puxar.setAttribute('aria-expanded', sim);
  if (recolhe && objeto && !objeto.parada) { await espera(380); if (aberta) return; } // a história entra de volta na fenda, e só então a máquina sobe
  contando = sim && conta; folhear();
  medidas = medir();
  if (objeto) await objeto.mover(medidas);
  if (aberta !== sim) return; // outro toque passou na frente
  html.removeAttribute('data-subindo');
  assentar(); desenharFita();
  folha.scrollTop = lendo() ? 0 : folha.scrollHeight;
  const foco = sim ? folha : html.hasAttribute('data-mao') ? puxar : volta;
  if (foco) foco.focus({ preventScroll: true }); else document.activeElement?.blur();
}
puxar.onclick = () => { lembrar(); abrir(true); };

// ------------------------------------------------------------ verso: o código antigo, com a função da última tecla acesa
let codigoDe = null;
function desenharVerso() {
  const v = aparelho.antiga;
  if (!v) return;
  if (codigoDe !== v.id) {
    codigoDe = v.id;
    const { arquivo, pagina, ano, manias } = aparelho.dados;
    $('#arquivo').replaceChildren(cria('b', { textContent: arquivo.split('/').pop() }), ` ${ano} `, cria('a', { href: pagina, textContent: 'Abrir a página antiga' }));
    $('#codigo').replaceChildren(...v.codigo.split('\n').map((t, i) => { const s = cria('span', { textContent: t }); s.dataset.n = i + 1; return s; }));
    $('#manias').replaceChildren(...manias.map((t) => cria('li', { textContent: t })));
  }
  $('#variaveis').replaceChildren(...Object.entries(v.espiar()).map(([n, x]) => cria('div', {}, cria('dt', { textContent: n }), cria('dd', { textContent: JSON.stringify(x) ?? 'undefined' }))));
  const { inicio, fim } = aparelho.ultimo?.linhas ?? { inicio: 0, fim: -1 }, spans = [...$('#codigo').children];
  spans.forEach((s, i) => s.classList.toggle('viva', i + 1 >= inicio && i + 1 <= fim));
  if (inicio) $('#codigo').scrollTop = spans[inicio - 1].offsetTop - spans[0].offsetTop - 30;
}
async function virar() {
  if (ocupada) return;
  await recolher();
  if (ocupada) return;
  virada = !virada;
  botaoVirar.setAttribute('aria-pressed', virada);
  const frente = [corpo, teclas];
  if (virada) { for (const e of frente) e.inert = true; html.dataset.lado = 'virando'; if (p.papel) { papelMm = saiu = 0; objeto?.fita(0); papel.hidden = true; if (objeto && !objeto.parada) await espera(400); } } else { verso.hidden = true; html.dataset.lado = 'virando'; }
  som.tocar();
  if (objeto) await objeto.virar(virada); else if (!movimento.matches) await espera(160);
  html.dataset.lado = virada ? 'verso' : 'frente';
  verso.hidden = !virada; for (const e of frente) e.inert = virada;
  assentar(); atualizar();
}
botaoVirar.onclick = virar;
// arrastar de lado, fora das teclas, também vira
let arrasto = null;
palco.addEventListener('pointerdown', (e) => { arrasto = e.target === corpo || e.target.id === 'cena' ? { x: e.clientX, id: e.pointerId } : null; });
addEventListener('pointermove', (e) => {
  if (arrasto?.id === e.pointerId && e.buttons && Math.abs(e.clientX - arrasto.x) > 60) { arrasto = null; virar(); }
  if (e.pointerType === 'mouse' && !e.buttons) objeto?.olhar((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
}, { passive: true });

// ------------------------------------------------------------ a chave de versão
let pedida = 'definitiva';
async function trocar(id) {
  pedida = id;
  await recolher();
  if (ocupada) return;
  while (pedida !== aparelho.versao) {
    const vai = pedida, ficou = aparelho.versao;
    marcar(vai); som.tocar();
    ocupada = congelado = true; html.toggleAttribute('data-mexendo', true);
    if (p.papel) saiu = 0;
    if (objeto && p.papel) { papel.hidden = true; objeto.fita(0); if (!objeto.parada) await espera(400); }
    try { await aparelho.trocar(vai); } catch { pedida = ficou; $(`#chave [value=${ficou}]`).checked = true; marcar(ficou); aviso('Sem internet, e esta versão ainda não foi guardada.'); }
    medidas = medir(); montar();
    const mudarVisor = () => { congelado = false; redesenhar(); varrer(); };
    if (objeto) await objeto.trocar(p, medidas, { aoMeio: mudarVisor, aoCair: () => som.tocar() }); else mudarVisor();
    ocupada = congelado = false; html.toggleAttribute('data-mexendo', false);
    assentar(); atualizar();
  }
}
const marcar = (id) => { const i = ORDEM.indexOf(id); $('#chave').style.setProperty('--pos', i); objeto?.chave(i); };
$('#chave').append(...ORDEM.map((id) => {
  const r = cria('input', { type: 'radio', name: 'versao', value: id, checked: id === 'definitiva' });
  r.onchange = () => trocar(id);
  return cria('label', {}, r, `${VERSOES[id].nome} `, cria('small', { textContent: VERSOES[id].ano }));
}));
$('#som').onclick = () => { som.ligado = !som.ligado; $('#som').textContent = som.ligado ? 'Som ligado' : 'Som desligado'; $('#som').setAttribute('aria-pressed', som.ligado); som.tocar(); };

function atualizar() {
  redesenhar();
  if (ocupada) return;
  if (aparelho.antiga) desenharVerso(); else desenharFita();
  botaoVirar.lastElementChild.textContent = virada ? 'Voltar para a frente' : aparelho.antiga ? 'Ver o código' : 'Virar a máquina';
  acoes.hidden = Boolean(aparelho.antiga) || virada;
}
aparelho.aoMudar(atualizar);
addEventListener('hashchange', () => maquina.abrirLink(location.hash));

// ------------------------------------------------------------ começar
arrumar();
maquina.abrirLink(location.hash);
atualizar(); varrer();
new ResizeObserver(() => { if (!ocupada && (palco.clientWidth !== medidas.w || palco.clientHeight !== medidas.h)) arrumar(); }).observe(palco);

const semPlaca = () => { objeto = globalThis.objeto = null; html.className = 'css'; arrumar(); };
let tentativas = 0;
async function acordar3d() {
  if (!document.createElement('canvas').getContext('webgl2')) return semPlaca();
  try {
    const [{ Objeto }] = await Promise.all([import('../objeto/objeto.js'), ...['600 20px Barlow', '500 20px Barlow'].map((f) => document.fonts.load(f))]);
    const cena = $('#cena'), o = new Objeto(cena, { calmo: () => movimento.matches, aoMover: assentar });
    cena.addEventListener('webglcontextlost', (e) => { // o sistema tomou a placa de vídeo: segue em CSS e tenta de novo daqui a pouco
      e.preventDefault(); semPlaca(); cena.replaceWith(cena.cloneNode());
      if (tentativas++ < 2) setTimeout(acordar3d, 1500);
    }, { once: true });
    o.chave(ORDEM.indexOf(aparelho.versao), { ja: true }); o.arrumar(p, medidas);
    await o.preparar(); // enquanto isso quem aparece, se demorar, é a de CSS
    while (ocupada) await espera(50);
    objeto = globalThis.objeto = o; html.className = 'tres'; saiu = 0;
    o.chave(ORDEM.indexOf(aparelho.versao), { ja: true }); arrumar(); quadro(performance.now()); atualizar(); o.acender();
  } catch (e) { console.warn('Sem 3D nesta máquina, seguindo em CSS.', e); semPlaca(); }
}
acordar3d();
document.fonts.ready.then(() => { esticar(); redesenhar(); });
const [, publicacao] = import.meta.url.match(/\/v\/(\w+)\/tela\//) ?? [];
if ('serviceWorker' in navigator && (publicacao || location.protocol === 'https:')) addEventListener('load', () => { // publicada, abre sem internet
  const sw = navigator.serviceWorker, guardar = () => sw.controller?.postMessage('guardar');
  sw.addEventListener('controllerchange', guardar); guardar();
  sw.register(publicacao ? `sw.js?${publicacao}` : 'sw.js').catch(() => {});
});

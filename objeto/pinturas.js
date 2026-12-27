// As pinturas: rótulos das teclas, serigrafia do corpo, recortes e o grão do plástico. Tudo desenhado aqui na hora,
// num canvas ou na conta, e entregue para a placa de vídeo como textura.

import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RedFormat, RepeatWrapping, RGBAFormat, UnsignedByteType } from '../bibliotecas/three.js';
import { VERSOES } from '../versoes/teclados.js';

const BARLOW = 'Barlow, "Helvetica Neue", Arial, sans-serif', ARIAL = 'Arial, "Liberation Sans", Helvetica, sans-serif';

/** Canvas branco no preto → textura de um canal só (quatro vezes mais leve que a colorida). */
function deCanvas(ctx) {
  const { width: w, height: h } = ctx.canvas, cor = ctx.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = cor[i * 4];
  const t = new DataTexture(d, w, h, RedFormat, UnsignedByteType);
  t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function papelPreto(w, h, escala) {
  const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  ctx.fillRect(0, 0, w, h); ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.scale(escala, escala); ctx.lineCap = ctx.lineJoin = 'round';
  return ctx;
}
/** Escreve em milímetros. `y` é a linha de base. */
function texto(ctx, t, corpo, x, y, { peso = 600, fonte = BARLOW, lado = 'center' } = {}) {
  ctx.font = `${peso} ${corpo}px ${fonte}`; ctx.textAlign = lado; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t, x, y);
  return ctx.measureText(t).width;
}

// ---------------------------------------------------------------- rótulos das teclas
export const CELULA = 19.2; // cada rótulo tem uma casa de 19,2 mm no mapa
const COLUNAS = 8, LINHAS = 10, PX = 256;
const icone = (ctx, d, tam) => { ctx.save(); ctx.scale(tam / 24, tam / 24); ctx.translate(-12, -12); ctx.lineWidth = 2; ctx.stroke(new Path2D(d)); ctx.restore(); };
const onCe = (ctx, corpo, fonte) => { texto(ctx, 'ON', corpo, 0, -0.75, { fonte }); texto(ctx, 'CE', corpo, 0, 0.75 + corpo * 0.71, { fonte }); ctx.fillRect(-corpo * 0.72, -0.17, corpo * 1.44, 0.34); };
const NOVOS = {
  on: (c) => onCe(c, 4), apaga: (c) => icone(c, 'M9 5h11v14H9l-6-7zM12 9l5 6M17 9l-5 6', 8.4), desfazer: (c) => icone(c, 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3', 6.6),
  '^': (c) => { texto(c, 'x', 6, -1.1, 1.6); texto(c, 'y', 4, 2, -0.8); }, pino: (c) => { for (let i = -2; i <= 2; i++) c.fillRect(i * 1.5 - 0.22, -1.7, 0.44, 3.4); },
};
const BASE = { clara: [5.3, 1.7], cinza: [9.8, 3.45], laranja: [11.6, 3.55], turquesa: [12, 3.6], vermelho: [7.4, 2.6], amarela: [4.4, 1.55] };
function pintarNovo(ctx, t) {
  if (NOVOS[t.id]) return NOVOS[t.id](ctx);
  const [corpo, y] = t.id === 'pi' || t.id === 'x' ? [6, 1.6] : t.id === 'raiz' ? [5.8, 2] : t.id === ',' ? [13, 1.6] : BASE[t.cor];
  texto(ctx, t.rotulo, corpo, 0, y);
}
function pintarRealista(ctx, t) {
  if (t.id === 'on') return onCe(ctx, 4, ARIAL);
  const corpo = t.id === 'off' ? 4.7 : /^\d$/.test(t.id) ? 8.2 : 7.6;
  texto(ctx, t.rotulo, corpo, 0, corpo * 0.36, { fonte: ARIAL });
}
/** Todos os rótulos das quatro versões num mapa só. `onde(t, versao)` diz o meio da casa de cada um. */
export function atlas() {
  const ctx = papelPreto(COLUNAS * PX, LINHAS * PX, PX / CELULA), casas = new Map();
  const nome = (t, v) => (v === 'definitiva' || t.id === 'pino' ? `n${t.id}` : v === 'realista' ? `r${t.id}` : `a${t.rotulo}`);
  const poe = (t, v, pinta) => {
    const n = nome(t, v);
    if (casas.has(n) || (v === 'realista' && t.cor === 'amarela')) return;
    const i = casas.size, x = (i % COLUNAS + 0.5) * CELULA, y = (Math.floor(i / COLUNAS) + 0.5) * CELULA;
    casas.set(n, [x / (COLUNAS * CELULA), y / (LINHAS * CELULA)]);
    ctx.save(); ctx.translate(x, y); pinta(ctx, t); ctx.restore();
  };
  poe({ id: 'pino' }, 'definitiva', pintarNovo);
  for (const [v, { teclas }] of Object.entries(VERSOES)) for (const t of teclas) poe(t, v, v === 'definitiva' ? pintarNovo : v === 'realista' ? pintarRealista : (c, k) => texto(c, k.rotulo, 7, 0, 2.5, { peso: 400, fonte: ARIAL }));
  return { textura: deCanvas(ctx), mm: [1 / (COLUNAS * CELULA), 1 / (LINHAS * CELULA)], onde: (t, v) => casas.get(nome(t, v)) ?? null };
}

/** A serigrafia do corpo: nome, versões da chave e, na realista, os nomes das teclas de memória. */
export function serigrafia(p) {
  const escala = Math.min(2048 / Math.max(p.L, p.A), 11), ctx = papelPreto(Math.round(p.L * escala), Math.round(p.A * escala), escala);
  Object.values(VERSOES).forEach((v, i) => { const x = p.chave.x + (i - 1.5) * p.chave.passo; texto(ctx, v.nome, p.deitada ? 3.75 : 3.45, x, p.rotulo); texto(ctx, v.ano, p.deitada ? 3.1 : 2.95, x, p.ano, { peso: 500 }); });
  if (p.marca) {
    const { x, y, corpo, linhas } = p.marca;
    if (p.versao === 'realista') { texto(ctx, 'Realista', corpo, x, y, { lado: 'right' }); texto(ctx, 'v2.0, 2023', corpo * 0.72, x, y + corpo * 0.95, { lado: 'right', peso: 500 }); }
    else if (linhas === 2) { texto(ctx, 'Calculadora', corpo, x, y, { lado: 'left' }); const w = texto(ctx, 'desde 2017', corpo * 0.74, x, y + corpo * 0.98, { lado: 'left', peso: 500 }); ctx.fillRect(x, y + corpo * 1.16, w, 0.3); }
    else { const w = texto(ctx, 'desde 2017', corpo, x, y, { lado: 'right', peso: 500 }); texto(ctx, 'Calculadora', corpo, x - w - corpo * 0.3, y, { lado: 'right' }); ctx.fillRect(x - w, y + corpo * 0.2, w, 0.26); } // o traço diz que a data se toca
  }
  if (p.versao === 'realista') for (const t of p.teclas) if (t.cor === 'amarela') texto(ctx, t.rotulo, 4.4, t.x, t.y - 6, { peso: 500, fonte: ARIAL });
  return deCanvas(ctx);
}

// ---------------------------------------------------------------- recortes do corpo
export const UNIVERSO = 224; // o mapa cobre um quadrado de 224 mm em volta do centro do corpo
/**
 * Em vez de furar a malha, um mapa diz a cada ponto do corpo a que distância está o furo mais perto (campo de distância).
 * Com isso o material pinta o vão, chanfra a beirada e escurece em volta, tudo nítido em qualquer tamanho; e, para uma
 * versão virar a outra, basta misturar dois mapas: os furos escorrem de um lugar para o outro.
 * R: distância até a tecla. G: distância até janela, chave ou fenda. BA: para que lado fica o furo.
 */
export function recortes(p) {
  const N = 768, passo = UNIVERSO / N, LONGE = 9, dist = [new Float32Array(N * N).fill(LONGE), new Float32Array(N * N).fill(LONGE)], lado = new Float32Array(N * N * 2);
  const fura = (peca, folga, canal) => {
    const cx = peca.x - p.L / 2, cy = p.A / 2 - peca.y, w = peca.w / 2 + folga, h = peca.h / 2 + folga, r = Math.min(peca.r + folga, w, h);
    const de = (v) => Math.max(0, Math.floor((v + UNIVERSO / 2) / passo)), ate = (v) => Math.min(N - 1, Math.ceil((v + UNIVERSO / 2) / passo));
    for (let j = de(cy - h - LONGE); j <= ate(cy + h + LONGE); j++) for (let i = de(cx - w - LONGE); i <= ate(cx + w + LONGE); i++) {
      const x = (i + 0.5) * passo - UNIVERSO / 2 - cx, y = (j + 0.5) * passo - UNIVERSO / 2 - cy, qx = Math.abs(x) - w + r, qy = Math.abs(y) - h + r;
      const fora = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)), d = fora + Math.min(Math.max(qx, qy), 0) - r, k = j * N + i;
      if (d < Math.min(dist[0][k], dist[1][k])) { const canto = qx > 0 && qy > 0; lado[2 * k] = Math.sign(x) * (canto ? qx / fora : qx > qy ? 1 : 0); lado[2 * k + 1] = Math.sign(y) * (canto ? qy / fora : qx > qy ? 0 : 1); }
      if (d < dist[canal][k]) dist[canal][k] = d;
    }
  };
  for (const t of p.teclas) fura(t, 0.2, 0);
  fura(p.vidro, 0.28, 1); fura(p.chave, 0, 1);
  if (p.fenda) fura(p.fenda, 0, 1);
  if (p.solar && p.solar.y + p.solar.h / 2 < p.vidro.y - p.vidro.h / 2 + 2 || p.deitada) fura(p.solar, 0.24, 1);
  const meio = DataUtils.toHalfFloat, dados = new Uint16Array(N * N * 4), longe = meio(LONGE);
  for (let k = 0; k < N * N; k++) { const a = dist[0][k], b = dist[1][k]; dados[4 * k] = a < LONGE ? meio(a) : longe; dados[4 * k + 1] = b < LONGE ? meio(b) : longe; if (a < LONGE || b < LONGE) { dados[4 * k + 2] = meio(lado[2 * k]); dados[4 * k + 3] = meio(lado[2 * k + 1]); } }
  const t = new DataTexture(dados, N, N, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  return t;
}

/** O grão do molde: plástico fosco não é liso, tem uma pele de caroços de um décimo de milímetro. RG: inclinação, B: altura. */
export function grao() {
  const N = 256, sorte = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; })();
  const borra = (a, r) => { for (const eixo of [1, N]) { const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += eixo === 1 ? a[y * N + ((x + k + N) % N)] : a[((y + k + N) % N) * N + x]; b[y * N + x] = s / (2 * r + 1); } a = b; } return a; };
  const ruido = () => Float32Array.from({ length: N * N }, sorte), fino = borra(ruido(), 1), grosso = borra(borra(ruido(), 2), 2);
  const h = fino.map((v, i) => v * 1.5 + grosso[i] * 1.2), d = new Uint8Array(N * N * 4), pinca = (v) => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    d.set([pinca(-dx * 0.9), pinca(-dy * 0.9), pinca(h[i] * 0.6), 255], i * 4);
  }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const vazia = () => { const t = new DataTexture(new Uint8Array([0]), 1, 1, RedFormat, UnsignedByteType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; return t; };

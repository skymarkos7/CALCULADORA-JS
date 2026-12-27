// As formas. Quase tudo aqui nasce de uma ideia só: um contorno (retângulo de cantos redondos) que percorre um perfil,
// como massa passando por uma forma. O perfil é uma lista de anéis; cada anel diz quanto entra (d), a altura (z) e para
// onde a superfície olha (n: para fora, para cima).

import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from '../bibliotecas/three.js';

const CANTOS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
/** m = 2 é o canto de compasso; acima disso a curva entra mais suave no lado reto, como em produto bem acabado. */
function contorno(passos, lados, m = 2) {
  const f = (v, e) => Math.sign(v) * Math.abs(v) ** e, pontos = [];
  CANTOS.forEach(([cx, cy], q) => {
    let fim;
    for (let i = 0; i <= passos; i++) {
      const a = (q + i / passos) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), nx = f(c, 2 - 2 / m), ny = f(s, 2 - 2 / m), l = Math.hypot(nx, ny);
      pontos.push([cx, cy, ...(fim = [f(c, 2 / m), f(s, 2 / m), nx / l, ny / l])]);
    }
    const [px, py] = CANTOS[(q + 1) % 4];
    for (let i = 1; i < lados; i++) pontos.push([cx + (px - cx) * i / lados, cy + (py - cy) * i / lados, ...fim]);
  });
  return pontos;
}
export const CANTO = contorno(7, 3), CANTO_MACIO = contorno(14, 2, 2.5);

/** Costura um anel no outro. Anel marcado com `novo` começa outra superfície: a quina entre os dois fica viva. */
function costura(n, aneis) {
  const r = [];
  for (let j = 0; j < aneis.length - 1; j++) if (!aneis[j + 1].novo) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = j * n + i, b = j * n + k, c = a + n, d = b + n;
    r.push(a, c, d, a, d, b);
  }
  return r;
}

/** Monta (ou remonta, na mesma memória) uma peça de w × h com raio r. */
export function placa(geo, w, h, r, perfil, c = CANTO) {
  const n = c.length * perfil.length;
  if (!geo) {
    geo = new BufferGeometry();
    for (const nome of ['position', 'normal']) geo.setAttribute(nome, new BufferAttribute(new Float32Array(n * 3), 3));
    geo.setIndex(costura(c.length, perfil));
  }
  const P = geo.attributes.position, N = geo.attributes.normal; let k = 0;
  r = Math.min(r, w / 2, h / 2);
  for (const { d = 0, z, n: [fora, cima], t = 1 } of perfil) for (const [sx, sy, ox, oy, nx, ny] of c) {
    P.array[k] = (sx * (w / 2 - r) + r * ox - d * nx) * t; P.array[k + 1] = (sy * (h / 2 - r) + r * oy - d * ny) * t; P.array[k + 2] = z;
    N.array[k] = nx * fora; N.array[k + 1] = ny * fora; N.array[k + 2] = cima; k += 3;
  }
  P.needsUpdate = N.needsUpdate = true;
  return geo;
}
/** Quina arredondada: vai da face (n para cima) até a parede (n para fora). */
const quina = (q, z, d = 0, passos = 8) => Array.from({ length: passos }, (_, i) => { const a = (i + 1) / passos * Math.PI / 2; return { d: d + q * (1 - Math.sin(a)), z: z - q * (1 - Math.cos(a)), n: [Math.sin(a), Math.cos(a)] }; });

/** A casca de cima: face, quina, parede e o lábio que encontra o fundo. */
export const perfilCasca = ({ esp, quina: q, divisa: z }) => [
  { z: esp, n: [0, 1], t: 0 }, { d: q, z: esp, n: [0, 1] }, ...quina(q, esp),
  { d: 0.25, z, n: [1, 0] }, { d: 0.25, z, n: [0, -1], novo: true }, { d: 2, z, n: [0, -1] },
];
/** O fundo escuro. `recuo` positivo deixa um friso entre as duas metades; negativo faz a borda preta da original. */
export const perfilFundo = ({ recuo: r, alto: z }) => [
  { d: r + 2.4, z, n: [0, 1] }, { d: r + 0.4, z, n: [0, 1] }, ...quina(0.4, z, r, 3), { d: r + 0.35, z: 2.2, n: [1, 0] },
  ...quina(2.2, 0, r + 0.35, 6).reverse().map(({ d, z: a, n: [f, c] }) => ({ d, z: -a, n: [f, -c] })), { d: r + 2.6, z: 0, n: [0, -1] }, { z: 0, n: [0, -1], t: 0 },
];
/** Peça chata encaixada no corpo: vidro, célula solar, etiqueta, pé de borracha. */
export const perfilChapa = (alt, q = 0.4, pe = 1.5) => [{ z: alt, n: [0, 1], t: 0 }, { d: q, z: alt, n: [0, 1] }, ...quina(q, alt, 0, 4), { z: -pe, n: [1, 0] }];

// Uma tecla só, repetida: a forma sai na placa de vídeo, a partir das medidas de cada uma (veja materiais.js).
// position guarda (canto x, canto y, tipo do anel) e normal guarda (normal x, normal y, posição no anel).
const ANEIS = [[3, 0], [3, 0.35], [3, 0.65], [3, 0.88], [3, 1], [2, 1, 1], [2, 0.75], [2, 0.5], [2, 0.25], [2, 0], [1, 1, 1], [1, 0], [0, 1, 1], [0, 0]];
export function teclas(quantas) {
  const geo = new InstancedBufferGeometry(), P = [], N = [];
  for (const [tipo, t] of ANEIS) for (const [sx, sy, , , nx, ny] of CANTO) { P.push(sx, sy, tipo); N.push(nx, ny, t); }
  geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  geo.setIndex(costura(CANTO.length, ANEIS.map(([, , novo]) => ({ novo }))));
  for (const a of ['iCaixa', 'iForma', 'iGesto', 'iCor', 'iFace', 'iTinta']) geo.setAttribute(a, new InstancedBufferAttribute(new Float32Array(quantas * 4), 4));
  geo.instanceCount = 0;
  return geo;
}

// ---------------------------------------------------------------- o papel
const COLUNAS = 6, FILEIRAS = 90;
/** O caminho do papel: sai da fenda reto, inclinado de `ang`, e na ponta cai para trás numa curva de raio `raio`. */
export function caminho(s, reto, ang, raio) {
  const f = Math.max(0, s - reto) / raio, r = Math.min(s, reto), a = ang - f;
  return { y: r * Math.cos(ang) + raio * (Math.sin(ang) - Math.sin(a)), z: r * Math.sin(ang) + raio * (Math.cos(a) - Math.cos(ang)), a };
}
export function papel(geo, { largura, reto, ponta, ang, raio }) {
  if (!geo) {
    geo = new BufferGeometry();
    const n = COLUNAS * FILEIRAS, r = [];
    geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
    for (let j = 0; j < FILEIRAS - 1; j++) for (let i = 0; i < COLUNAS - 1; i++) { const a = j * COLUNAS + i, b = a + COLUNAS; r.push(a, a + 1, b + 1, a, b + 1, b); }
    geo.setIndex(r);
  }
  const { position: P, normal: N, uv: U } = geo.attributes, total = reto + ponta;
  for (let j = 0, k = 0; j < FILEIRAS; j++) {
    const s = -4 + (total + 4) * (j / (FILEIRAS - 1)), { y, z, a } = caminho(s, reto, ang, raio);
    for (let i = 0; i < COLUNAS; i++, k++) { const x = (i / (COLUNAS - 1) - 0.5) * largura; P.setXYZ(k, x, y, z); N.setXYZ(k, 0, -Math.sin(a), Math.cos(a)); U.setXY(k, x, s); }
  }
  P.needsUpdate = N.needsUpdate = U.needsUpdate = true;
  return geo;
}

/** A serrinha de metal que corta o papel. */
export function serrilha(largura) {
  const P = [], dente = 2.15, n = Math.floor(largura / dente), x0 = -n * dente / 2;
  const tri = (...v) => P.push(...v.flat()), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  quad([x0, -1.5, 0.95], [-x0, -1.5, 0.95], [-x0, 0.5, 1.25], [x0, 0.5, 1.25]); quad([x0, -1.5, -1], [-x0, -1.5, -1], [-x0, -1.5, 0.95], [x0, -1.5, 0.95]);
  for (let i = 0; i < n; i++) { const a = x0 + i * dente; tri([a, 0.5, 1.25], [a + dente, 0.5, 1.25], [a + dente / 2, 1.7, 1.43]); }
  return facetas(P);
}
/** Triângulos soltos com a normal de cada um: quinas vivas. */
function facetas(P) {
  const N = [];
  for (let i = 0; i < P.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => P.slice(i + k, i + k + 3)), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) N.push(...n.map((w) => w / l));
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  return geo;
}
/** Cópias de uma peça em vários lugares, numa malha só. */
export function carimbar(geo, lugares) {
  const n = geo.attributes.position.count, P = [], N = [], I = [];
  lugares.forEach(([x, y, z = 0], k) => {
    for (let i = 0; i < n; i++) { P.push(geo.attributes.position.getX(i) + x, geo.attributes.position.getY(i) + y, geo.attributes.position.getZ(i) + z); N.push(geo.attributes.normal.getX(i), geo.attributes.normal.getY(i), geo.attributes.normal.getZ(i)); }
    for (const i of geo.index.array) I.push(i + k * n);
  });
  const r = new BufferGeometry();
  r.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); r.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); r.setIndex(I);
  return r;
}
/** Um retângulo liso de frente para +z (painéis de luz, mesa). */
export function quadro(w, h) {
  const geo = new BufferGeometry(), a = w / 2, b = h / 2;
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0]), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}

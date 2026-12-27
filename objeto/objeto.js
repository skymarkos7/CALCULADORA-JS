// O objeto: a calculadora em 3D. Ele não sabe fazer conta; recebe a planta, um canvas com o visor pintado e ordens
// simples (aperte esta tecla, vire, vire outra versão). Tudo em milímetros: x para a direita, y para longe, z para cima.
//
// Como a imagem fica com cara de foto: parada, a cena é desenhada várias vezes, cada uma deslocada uma fração de pixel e
// com a sombra sorteada de outro jeito, e o que aparece é a média. Depois da última amostra nada mais é desenhado, então
// a calculadora parada não gasta bateria. E quando só uma tecla se mexe, só aquele pedaço da imagem é refeito.

import * as T from '../bibliotecas/three.js';
import { ambiente, DIRECAO, luzPrincipal, MESA } from './estudio.js';
import * as F from './formas.js';
import * as M from './materiais.js';
import { atlas, grao, recortes, serigrafia } from './pinturas.js';
import { escala } from '../versoes/planta.js';

const RAD = Math.PI / 180, MAX = 48, PONTA = 17, RAIO = 15, PE = 1.6;
const ponta = (reto) => PONTA * Math.min(1, 0.25 + reto / 30); // papel curto quase não enrola na ponta
const limita = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => { t = limita(t, 0, 1); return t * t * (3 - 2 * t); };
const vaivem = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const mistura = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : Array.isArray(a) ? a.map((v, i) => mistura(v, b[i], t)) : Object.fromEntries(Object.keys(a).map((k) => [k, mistura(a[k], b[k], t)])));

/** A planta em números que dá para misturar: é assim que uma versão se transforma na outra. */
function numeros(p, outra) {
  const e = M.ESTILOS[p.versao], local = (q) => ({ x: q.x - p.L / 2, y: p.A / 2 - q.y, w: q.w, h: q.h, r: q.r });
  const some = (n) => (p[n] ? local(p[n]) : { x: outra?.[n].x ?? 0, y: outra?.[n].y ?? 0, w: 0, h: 0, r: 0 }); // peça que esta versão não tem encolhe no lugar
  return { corpo: { L: p.L, A: p.A, raio: p.raio, esp: p.esp, ...e.corpo }, casca: e.casca, fundo: e.fundo, tinta: e.tinta, cristal: e.cristal, vidro: local(p.vidro), lcd: local(p.lcd), chave: local(p.chave), solar: some('solar'), fenda: some('fenda'), etiqueta: local(p.etiqueta) };
}

const TELA = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SOMA = 'varying vec2 vUv; uniform sampler2D uDe; uniform float uPeso; void main() { gl_FragColor = vec4(min(texture2D(uDe, vUv).rgb, vec3(9.)), uPeso); }';
// revelação: segura as luzes fortes sem lavar a cor (curva Neutral, da Khronos), um pouco de contraste, vinheta e grão
const REVELA = /* glsl */`
  varying vec2 vUv; uniform sampler2D uDe; uniform float uAceso;
  vec3 neutra(vec3 c) { const float a = .76, d = .15; float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04; float p = max(c.r, max(c.g, c.b)); if (p < a) return c; float e = 1. - a, n = 1. - e * e / (p + e - a); c *= n / p; return mix(c, vec3(n), 1. - 1. / (d * (p - n) + 1.)); }
  void main() {
    vec2 v = vUv - .5; vec3 c = neutra(texture2D(uDe, vUv).rgb * uAceso * (1. - dot(v, v) * .5));
    c = mix(c, c * c * (3. - 2. * c), .2); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * .009; gl_FragColor = vec4(c, 1.);
  }`;

export class Objeto {
  amostras = 24;
  #r; #cam = new T.PerspectiveCamera(20, 1, 60, 2600); #cena = new T.Scene(); #maq = new T.Group(); #atras = new T.Group(); #luz = luzPrincipal(); #malha = {}; #passe = {};
  #planta = null; #num = null; #pecas = []; #medidas = null; #dpr = 1; #fixo = false;
  #pose = { dist: 500, x: 0, y: 0, elev: 60, yaw: 0, incl: 4 }; #giro = 0; #sobe = 0; #olhar = [0, 0]; #mira = [0, 0]; #casa = 3; #casaAlvo = 3;
  #papel = { reto: 0, alvo: 0, max: 0, ang: 0.6 };
  #acoes = new Map(); #raf = 0; #antes = 0; #n = 0; #regiao = null; #sombra = true; #lentos = 0; #espera = [];

  /** @param calmo () => boolean: a pessoa pediu menos movimento; aoMover: chamado quando os planos do HTML mudam de lugar */
  constructor(canvas, { calmo = () => false, aoMover = () => {} } = {}) {
    this.calmo = calmo; this.aoMover = aoMover;
    const r = this.#r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false });
    r.setPixelRatio(1); r.autoClear = false; r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = T.BasicShadowMap; r.shadowMap.autoUpdate = false;
    M.comuns.uGrao.value = grao(); M.comuns.uLuzT.value = new T.Vector3(1, 1, 1); M.comuns.uLuzV.value = new T.Matrix3(); M.comuns.uDedo.value = new T.Vector3(); M.comuns.uBrilho.value = new T.Vector2();
    this.#cena.environment = ambiente(r);
    this.#maq.matrixAutoUpdate = false; this.#atras.rotation.y = Math.PI; this.#maq.add(this.#atras);
    this.#cena.add(this.#maq, this.#luz, this.#luz.target);

    const nova = (nome, geo, mat, pai = this.#maq) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; pai.add(m); return (this.#malha[nome] = m); };
    this.rotulos = atlas();
    const { mat, sombra } = M.teclado();
    mat.userData.u.uRotulos.value = this.rotulos.textura; mat.userData.u.uMm.value = new T.Vector2(...this.rotulos.mm);
    nova('casca', new T.BufferGeometry(), M.casca()); nova('fundo', new T.BufferGeometry(), M.fundo()); nova('vidro', new T.BufferGeometry(), M.vidro()); nova('solar', new T.BufferGeometry(), M.solar());
    nova('teclas', F.teclas(MAX), mat).customDepthMaterial = sombra;
    nova('papel', F.papel(null, { largura: 60, reto: 1, ponta: PONTA, ang: 0.6, raio: RAIO }), M.papel());
    nova('serra', F.serrilha(86), M.simples('serra', { color: '#1b1d1f', roughness: 0.38 }));
    nova('mesa', F.quadro(3000, 3000), M.mesa(MESA), this.#cena).castShadow = false;
    this.#u('mesa').uPe.value = new T.Vector4(); this.#u('mesa').uPeT.value = new T.Vector4(1, 1, 1, 1);
    this.#u('vidro').uTela.value = new T.Vector4(); this.#u('vidro').uOlho.value = new T.Vector3(); this.#u('vidro').uCentro.value = new T.Vector2(); this.#u('solar').uCentro.value = new T.Vector2(); this.#u('solar').uOlho.value = new T.Vector3();
    // atrás: etiqueta, pés de borracha e parafusos
    nova('etiqueta', new T.BufferGeometry(), M.simples('etiqueta', { color: '#dcddd8', roughness: 0.42 }), this.#atras);
    nova('pes', new T.BufferGeometry(), M.simples('borracha', { color: '#0d0e0f', roughness: 0.85 }), this.#atras);
    nova('parafusos', new T.BufferGeometry(), M.simples('aco', { color: '#8f9496', metalness: 1, roughness: 0.34 }), this.#atras);
    nova('cruzes', new T.BufferGeometry(), M.simples('cruz', { color: '#08090a', roughness: 0.9 }), this.#atras);

    const passe = (frag, uniforms, extra) => new T.ShaderMaterial({ vertexShader: TELA, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.#passe = {
      quad: new T.Mesh(F.quadro(2, 2)), cena: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      soma: passe(SOMA, { uDe: { value: null }, uPeso: { value: 1 } }, { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor }),
      revela: passe(REVELA, { uDe: { value: null }, uAceso: { value: 1 } }),
    };
    this.#passe.quad.frustumCulled = false; this.#passe.cena.add(this.#passe.quad);
  }
  #u(nome) { return this.#malha[nome].material.userData.u; }
  /** Sem animação: ou a pessoa pediu menos movimento, ou não há placa de vídeo e cada quadro custa caro. */
  get parada() { return this.economia || this.calmo(); }
  economia = false;

  // ------------------------------------------------------------ montar
  /** Coloca a planta na tela de uma vez. medidas: { w, h, topo, base, lado } em pixels do CSS. */
  arrumar(p, medidas) {
    this.#acoes.delete('troca'); this.#acoes.delete('mover'); this.#chegou();
    this.#medidas = medidas; this.#tamanho();
    const mesma = this.#planta === p;
    if (!mesma) {
      const u = this.#u('casca');
      u.uCortesA.value?.dispose(); u.uTinta.value?.dispose();
      u.uCortesA.value = u.uCortesB.value = recortes(p); u.uTinta.value = this.#u('vidro').uTinta.value = serigrafia(p); u.uMistura.value = 0; u.uTem.value = this.#u('vidro').uTem.value = 1;
      const caras = this.#caras(p);
      this.#pecas = [...caras].map(([id, b]) => ({ id, a: b, b, atraso: 0, aperto: 0, alvo: 0 }));
      this.#planta = p;
    }
    this.#num = numeros(p);
    this.#pose = this.#enquadrar(p);
    this.#moldar(this.#num); this.#escreverTeclas(1); this.#papelMax(); this.#posicionar(); this.#ajustarLuz();
    this.#papel.alvo = Math.min(this.#papel.alvo, this.#papel.max); this.#papel.reto = this.#papel.alvo; this.#moldarPapel();
    this.sujar(true, true); this.aoMover();
  }

  /** Transforma a máquina na outra versão, diante dos olhos. */
  trocar(p, medidas, { aoCair = () => {}, aoMeio = () => {} } = {}) {
    if (this.parada || !this.#planta) { this.arrumar(p, medidas); aoMeio(); return Promise.resolve(); }
    this.#medidas = medidas;
    const velha = this.#planta, b = numeros(p, numeros(velha)), a = numeros(velha, b), poseA = { ...this.#pose }, poseB = this.#enquadrar(p), u = this.#u('casca'), v = this.#u('vidro');
    const antigas = this.#caras(velha), novas = this.#caras(p), nomes = new Set([...antigas.keys(), ...novas.keys()]);
    const par = (id) => ({ ',': '.', '.': ',' }[id] ?? id); // a vírgula de uma é o ponto da outra
    const juntas = [];
    for (const id of nomes) {
      if (!antigas.has(id) && antigas.has(par(id)) && !novas.has(par(id))) continue;
      const de = antigas.get(id) ?? null, para = novas.get(id) ?? (de && !antigas.has(par(id)) ? novas.get(par(id)) : null) ?? null, q = para ?? de;
      juntas.push({ id: para && !novas.has(id) ? par(id) : id, a: de, b: para, atraso: 0.3 * limita((q.x / 200 + 0.5) * 0.6 + (0.5 - q.y / 180) * 0.6, 0, 1), aperto: 0, alvo: 0 });
    }
    this.#pecas = juntas; this.#planta = p; this.#num = b;
    const cortes = recortes(p), tinta = serigrafia(p);
    u.uCortesB.value = cortes;
    let t = 0, trocou = false, caiu = 0;
    return new Promise((pronto) => {
      this.#acoes.set('troca', (dt) => {
        t = Math.min(1, t + dt / 1.25);
        const e = vaivem(limita((t - 0.12) / 0.7, 0, 1)); // o corpo muda no meio do caminho, enquanto as teclas estão no ar
        if (!trocou && t > 0.5) { trocou = true; u.uTinta.value.dispose(); u.uTinta.value = v.uTinta.value = tinta; aoMeio(); }
        u.uTem.value = v.uTem.value = trocou ? suave((t - 0.78) / 0.2) : 1 - suave(t / 0.18);
        u.uMistura.value = e;
        this.#pose = mistura(poseA, poseB, e);
        this.#moldar(mistura(a, b, e), trocou ? p : velha); this.#escreverTeclas(t); this.#posicionar(); this.#ajustarLuz(18);
        if (t > 0.72 + caiu * 0.09 && caiu < 3) { caiu++; aoCair(caiu); }
        this.sujar(true, true);
        if (t < 1) return true;
        u.uCortesA.value.dispose(); u.uCortesA.value = cortes; u.uMistura.value = 0;
        this.#pecas = this.#pecas.filter((x) => x.b).map((x) => ({ ...x, a: x.b, atraso: 0 }));
        this.#escreverTeclas(1); this.#papelMax(); this.#ajustarLuz(); this.aoMover(); pronto();
        return false;
      });
      this.pedir();
    });
  }

  /** A mesma máquina em outro lugar da tela: no celular ela escorrega para baixo quando a fita abre. */
  #chegou = () => {}; // quem espera a máquina parar. Se outro movimento toma o lugar deste, a espera acaba ali
  mover(medidas) {
    this.#chegou();
    const de = { ...this.#pose };
    this.#medidas = medidas; this.#tamanho();
    const para = this.#enquadrar(this.#planta), fim = () => { this.#pose = para; this.#papelMax(); this.#posicionar(); this.#ajustarLuz(); this.sujar(true, true); this.aoMover(); };
    if (this.parada) { fim(); return Promise.resolve(); }
    let t = 0;
    return new Promise((pronto) => {
      this.#chegou = pronto;
      this.#acoes.set('mover', (dt) => { t = Math.min(1, t + dt / 0.42); this.#pose = mistura(de, para, suave(t)); this.#posicionar(); this.sujar(true); this.aoMover(); if (t < 1) return true; fim(); pronto(); return false; });
      this.pedir();
    });
  }

  #tamanho() {
    const { w, h } = this.#medidas;
    if (!this.#fixo) this.#dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(6e6 / (w * h))) * (this.#lentos > 14 && !this.economia ? 0.75 : 1); // no máximo 6 milhões de pixels, para não encher a memória de vídeo
    const L = Math.round(w * this.#dpr), A = Math.round(h * this.#dpr), P = this.#passe;
    if (P.alvo?.width === L && P.alvo.height === A) return;
    P.alvo?.dispose(); P.total?.dispose();
    this.#r.setSize(L, A, false);
    P.alvo = new T.WebGLRenderTarget(L, A, { type: T.HalfFloatType, samples: L * A > 2.5e6 ? 2 : 4 });
    P.total = new T.WebGLRenderTarget(L, A, { type: T.HalfFloatType, depthBuffer: false });
    P.soma.uniforms.uDe.value = P.alvo.texture; P.revela.uniforms.uDe.value = P.total.texture;
  }

  /** Molda corpo, vidro, célula e o que mais depende das medidas. */
  #moldar(f, p = this.#planta) {
    const g = this.#malha, c = this.#corpo = f.corpo, cs = this.#u('casca'), vd = this.#u('vidro'), sl = this.#u('solar');
    const refaz = (nome, w, h, r, perfil, canto) => { const m = g[nome]; m.geometry = F.placa(m.geometry.index ? m.geometry : null, w, h, r, perfil, canto); };
    refaz('casca', c.L, c.A, c.raio, F.perfilCasca(c), F.CANTO_MACIO); refaz('fundo', c.L, c.A, c.raio, F.perfilFundo(c), F.CANTO_MACIO);
    g.casca.material.color.fromArray(f.casca); g.casca.material.roughness = c.rug; g.fundo.material.color.fromArray(f.fundo);
    cs.uCorTinta.value.fromArray(f.tinta); cs.uCorpo.value = vd.uCorpo.value = [p.L, p.A]; cs.uForca.value = c.grao; cs.uAnel.value = c.anel;
    refaz('vidro', f.vidro.w, f.vidro.h, f.vidro.r, F.perfilChapa(0.35, 0.45)); g.vidro.position.set(f.vidro.x, f.vidro.y, c.esp);
    vd.uTela.value.set(f.lcd.x - f.vidro.x, f.lcd.y - f.vidro.y, f.lcd.w, f.lcd.h); vd.uCentro.value.set(f.vidro.x, f.vidro.y); vd.uCristal.value = f.cristal;
    g.solar.visible = f.solar.w > 1;
    if (g.solar.visible) { refaz('solar', f.solar.w, f.solar.h, f.solar.r, F.perfilChapa(0.3, 0.3)); g.solar.position.set(f.solar.x, f.solar.y, c.esp + (Math.abs(f.solar.y - f.vidro.y) < f.vidro.h / 2 ? 0.2 : 0)); sl.uTam.value = [f.solar.w, f.solar.h]; sl.uCentro.value.set(f.solar.x, f.solar.y); }
    this.#u('teclas').uDeck.value = c.esp; this.esp = c.esp;
    g.serra.visible = f.fenda.w > 10; g.serra.position.set(f.fenda.x, f.fenda.y - 2.5, c.esp); g.serra.scale.x = f.fenda.w / 86;
    if (this.#costas !== p) {
      this.#costas = p;
      const e = numeros(p).etiqueta, x = p.L / 2, y = p.A / 2, px = x - 8.5, py = y - 8.5;
      refaz('etiqueta', e.w, e.h, e.r, F.perfilChapa(0.22, 0.15, 0.1)); g.etiqueta.position.set(-e.x, e.y, 0);
      g.pes.geometry = F.carimbar(F.placa(null, 15, 5.4, 2.7, F.perfilChapa(PE, 0.7, 0.2)), [-1, 1].flatMap((s) => [-1, 1].map((q) => [s * (x - 24), q * (y - 7)])));
      const cabeca = [{ z: 0.95, n: [0, 1], t: 0 }, { d: 1.5, z: 0.9, n: [0.12, 0.99] }, { d: 0.55, z: 0.68, n: [0.5, 0.86] }, { d: 0.1, z: 0.3, n: [0.92, 0.38] }, { z: 0, n: [1, 0] }], lugares = [[px, py], [-px, py], [px, -py], [-px, -py]];
      g.parafusos.geometry = F.carimbar(F.placa(null, 5.4, 5.4, 2.7, cabeca), lugares);
      const cruz = F.perfilChapa(0.97, 0.05, 0.1); g.cruzes.geometry = F.carimbar(F.carimbar(F.placa(null, 3.1, 0.72, 0.2, cruz), [[0, 0]]), lugares.flatMap(([a, b]) => [[a, b]]));
      const de = F.carimbar(F.placa(null, 0.72, 3.1, 0.2, cruz), lugares); g.cruz2 ??= (() => { const m = new T.Mesh(de, g.cruzes.material); m.frustumCulled = false; this.#atras.add(m); return m; })(); g.cruz2.geometry = de;
      this.#u('fundo').uParafuso.value = [px, py];
    }
  }
  #costas = null;
  #corpo = null; // as medidas do corpo neste instante (no meio da transformação elas não são de versão nenhuma)

  /** Como cada tecla é nesta planta, em números. */
  #caras(p) {
    const e = M.ESTILOS[p.versao], r = new Map(), novo = p.versao === 'definitiva';
    const poe = (t, extra = {}) => {
      const c = e.teclas[t.cor], cel = this.rotulos.onde(t, p.versao), esc = novo && t.id !== 'pino' ? escala(t) : 1;
      r.set(t.id, { x: t.x - p.L / 2, y: p.A / 2 - t.y, w: t.w, h: t.h, r: t.r, ...c, cel: cel ?? [-1, 0], esc, dy: p.versao === 'original' ? -4.1 : 0, ...extra });
    };
    for (const t of p.teclas) poe(t);
    poe({ id: 'pino', cor: 'pino', x: p.chave.x, y: p.chave.y, w: p.chave.passo * 0.8, h: p.chave.h - 1.5, r: 1.7 }, { passo: p.chave.passo });
    return r;
  }

  /** Passa a posição, a forma e a cor de cada tecla para a placa de vídeo. t vai de 0 a 1 na transformação. */
  #escreverTeclas(t) {
    const geo = this.#malha.teclas.geometry, at = geo.attributes, poe = (nome, i, a, b, c, d) => at[nome].setXYZW(i, a, b, c, d);
    this.#pecas.forEach((k, i) => {
      const q = limita((t - k.atraso) / 0.66, 0, 1), e = vaivem(q), { a, b } = k, cara = !a ? b : !b ? a : q < 0.5 ? a : b, f = a && b && a !== b ? (n) => a[n] + (b[n] - a[n]) * e : (n) => cara[n];
      let giro = 0, sobe = 0, esc = 1;
      if (a && b && a !== b) { giro = e * Math.PI * 2; sobe = Math.sin(q * Math.PI) * 15; } else if (!b) { esc = 1 - suave(q * 1.5); sobe = -6 * q; } else if (!a) { esc = suave((q - 0.35) / 0.65); sobe = -4 * (1 - q); }
      if (k.id === 'pino') { giro = 0; sobe = 0; }
      const x = f('x') + (cara.passo ? (this.#casa - 1.5) * f('passo') : 0);
      poe('iCaixa', i, x, f('y'), f('w'), f('h')); poe('iForma', i, f('r'), f('alt'), f('quina'), f('cava')); poe('iGesto', i, sobe - k.aperto * cara.alt * 0.52, giro, esc, f('duro'));
      poe('iCor', i, ...cara.cor, cara.brilho); poe('iFace', i, cara.cel[0], cara.cel[1], cara.esc, cara.dy); poe('iTinta', i, ...cara.tinta, 1);
    });
    for (const a of Object.values(at)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
    geo.instanceCount = this.#pecas.length;
  }

  // ------------------------------------------------------------ câmera, luz e planos do HTML
  #matriz(alvo, { yaw, incl }, { esp, A }, giro = 0, sobe = 0) {
    const m = new T.Matrix4(), t = (x, y, z) => m.makeTranslation(x, y, z);
    alvo.makeTranslation(0, 0, -esp / 2);
    alvo.premultiply(m.makeRotationY(giro)).premultiply(t(0, A / 2, esp / 2)).premultiply(m.makeRotationX(incl * RAD)).premultiply(t(0, -A / 2, PE + sobe)).premultiply(m.makeRotationZ(yaw * RAD));
    return alvo;
  }
  #apontar({ dist, x, y, elev }, az = 0, el = 0) {
    const e = (elev + el) * RAD, a = az * RAD, c = this.#cam, s = Math.sin(elev * RAD), k = Math.cos(elev * RAD), { w, h } = this.#medidas;
    const cx = x, cy = y * s, cz = 8 + y * k;
    c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    c.position.set(cx + Math.sin(a) * Math.cos(e) * dist, cy - Math.cos(a) * Math.cos(e) * dist, cz + Math.sin(e) * dist);
    c.up.set(0, 1, 0); c.lookAt(cx, cy, cz); c.updateMatrixWorld();
  }
  /** Retângulo, em pixels do CSS, que os pontos ocupam na tela. */
  #caixa(pontos, m = this.#maq.matrixWorld) {
    const { w, h } = this.#medidas, v = new T.Vector3(), r = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (const q of pontos) { v.set(...q).applyMatrix4(m).project(this.#cam); const x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y); }
    return r;
  }
  /** Acha a distância e o rumo da câmera para o corpo encher o espaço que a página deu. */
  #enquadrar(p) {
    const { w, h, topo, base, lado, desce = 0 } = this.#medidas, mao = !p.deitada && w < h, pose = { dist: 500, x: 0, y: 0, ...(p.deitada ? { elev: 57, yaw: -2.2, incl: 4.5 } : mao ? { elev: 78, yaw: 0, incl: 2.5 } : { elev: 60, yaw: -7, incl: 4.5 }) };
    const a = p.L / 2, b = p.A / 2, k = p.raio * 0.29, pontos = [], m = new T.Matrix4();
    for (const z of [0, p.esp]) for (const s of [-1, 1]) pontos.push([s * a, 0, z], [0, s * b, z], [s * (a - k), b - k, z], [s * (a - k), k - b, z]);
    this.#matriz(m, pose, p);
    const antes = this.#pose; let c;
    for (let i = 0; i < 14; i++) {
      this.#apontar(pose); c = this.#caixa(pontos, m);
      pose.dist /= Math.min((w - 2 * lado) / (c.x1 - c.x0), (h - topo - base) / (c.y1 - c.y0));
      this.#apontar(pose); c = this.#caixa(pontos, m);
      const px = h / 2 / Math.tan(this.#cam.fov * RAD / 2) / pose.dist;
      pose.x += ((c.x0 + c.x1) / 2 - w / 2) / px; pose.y -= (p.papel ? c.y1 - (h - base) : (c.y0 + c.y1) / 2 - (topo + h - base) / 2) / px;
    }
    if (desce) pose.y += desce / (h / 2 / Math.tan(this.#cam.fov * RAD / 2) / pose.dist);
    this.#apontar(antes, ...this.#olhar);
    return pose;
  }
  #posicionar() {
    this.#apontar(this.#pose, ...this.#olhar);
    this.#matriz(this.#maq.matrix, this.#pose, this.#corpo, this.#giro, this.#sobe); this.#maq.matrixWorldNeedsUpdate = true; this.#maq.updateMatrixWorld(true);
    const u = this.#u('mesa'), c = this.#corpo, o = new T.Vector3(0, 0, 0).applyMatrix4(this.#maq.matrixWorld);
    u.uPe.value.set(o.x, o.y, 0, 0); u.uPeGiro.value = this.#pose.yaw * RAD; u.uPeT.value.set(c.L / 2 * Math.max(0.1, Math.abs(Math.cos(this.#giro))), c.A / 2, c.raio, 1 / (1 + this.#sobe / 5));
    const olho = this.#olho();
    this.#u('vidro').uOlho.value.copy(olho).sub(this.#malha.vidro.position); this.#u('solar').uOlho.value.copy(olho).sub(this.#malha.solar.position);
    if (this.#olhar[0] || this.#olhar[1]) { this.#apontar(this.#pose); olho.copy(this.#olho()); this.#apontar(this.#pose, ...this.#olhar); }
    olho.sub(this.#malha.vidro.position).normalize(); M.comuns.uBrilho.value.set(-olho.x / olho.z, -olho.y / olho.z); // com a câmera em repouso, a faixa de luz cai sempre no mesmo lugar do vidro
  }
  /** O olho visto de dentro da máquina, em milímetros. */
  #olho() { return this.#cam.position.clone().applyMatrix4(this.#maq.matrixWorld.clone().invert()); }
  /** O mapa de sombra cobre só o necessário em volta do objeto: quanto mais justo, mais nítido. */
  #ajustarLuz(folga = 6) {
    const c = this.#corpo, l = this.#luz, cam = l.shadow.camera, v = new T.Vector3(), b = [1e9, 1e9, -1e9, -1e9], m = this.#maq.matrixWorld;
    const pontos = [-1, 1].flatMap((s) => [-1, 1].flatMap((t) => [0, c.esp + 5].map((z) => [s * c.L / 2, t * c.A / 2, z])));
    if (this.#planta.papel) for (let s = 0; s <= 1; s += 0.25) { const { y, z } = F.caminho(s * (this.#papel.max + PONTA), this.#papel.max, this.#papel.ang, RAIO); for (const k of [-0.5, 0.5]) pontos.push([this.#num.fenda.x + k * this.#planta.papel, this.#num.fenda.y + y, c.esp + z]); }
    l.target.position.set(0, 10, 8); l.position.copy(l.target.position).addScaledVector(DIRECAO, 420); l.updateMatrixWorld(); l.target.updateMatrixWorld();
    cam.near = 200; cam.far = 640; l.shadow.updateMatrices(l);
    for (const q of pontos) { v.set(...q).applyMatrix4(m).applyMatrix4(cam.matrixWorldInverse); b[0] = Math.min(b[0], v.x); b[1] = Math.min(b[1], v.y); b[2] = Math.max(b[2], v.x); b[3] = Math.max(b[3], v.y); }
    cam.left = b[0] - folga - 6; cam.bottom = b[1] - folga - 6; cam.right = b[2] + folga + 6; cam.top = b[3] + folga + 6; cam.updateProjectionMatrix(); l.shadow.updateMatrices(l);
    M.comuns.uLuzT.value.set(cam.right - cam.left, cam.top - cam.bottom, cam.far - cam.near); M.comuns.uLuzV.value.setFromMatrix4(cam.matrixWorldInverse);
  }

  /**
   * Matriz de CSS que deita um elemento HTML, medido em pixels, sobre uma face da máquina: os botões, o papel e o verso
   * ficam colados no 3D, com perspectiva e tudo. o é o canto de cima à esquerda; u e v, quanto se anda por pixel.
   */
  #plano(o, u, v) {
    const { w, h } = this.#medidas, m = new T.Matrix4().set(u[0], v[0], 0, o[0], u[1], v[1], 0, o[1], u[2], v[2], 0, o[2], 0, 0, 0, 1);
    this.#cam.clearViewOffset(); this.#cam.updateProjectionMatrix();
    m.premultiply(this.#maq.matrixWorld).premultiply(this.#cam.matrixWorldInverse).premultiply(this.#cam.projectionMatrix).premultiply(new T.Matrix4().set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1));
    const e = m.elements, k = 1 / e[15]; e[2] = e[6] = e[8] = e[9] = e[11] = e[14] = 0; e[10] = e[15];
    return `matrix3d(${e.map((x) => +(x * k).toPrecision(9)).join(',')})`;
  }
  /** Onde o HTML deve ficar. `k` é quantos pixels de CSS valem um milímetro em cada plano. */
  planos() {
    const { L, A } = this.#num.corpo, z = this.esp, p = this.#planta, f = this.#num.fenda, k = 5, e = this.#num.etiqueta, r = { k, corpo: this.#plano([-L / 2, A / 2, z + 0.4], [1 / k, 0, 0], [0, -1 / k, 0]), teclas: this.#plano([-L / 2, A / 2, z + 3], [1 / k, 0, 0], [0, -1 / k, 0]) };
    r.verso = { k: 5, w: e.w, h: e.h, m: this.#plano([e.x + e.w / 2, e.y + e.h / 2, -0.25], [-0.2, 0, 0], [0, -0.2, 0]) };
    if (p.papel) {
      const { ang, alvo, max } = this.#papel, kp = this.kPapel, c = Math.cos(ang), s = Math.sin(ang), y = f.y + 0.4, topo = (q) => [f.x - p.papel / 2, y + q * c, z + q * s];
      r.papel = { k: kp, w: p.papel, h: alvo, max, m: this.#plano(topo(alvo), [1 / kp, 0, 0], [0, -c / kp, -s / kp]) };
      r.fita = this.#caixa([topo(0), topo(max)].flatMap(([a, b, d]) => [[a, b, d], [a + p.papel, b, d]]));
      r.fita.chao = this.#caixa([[f.x - p.papel / 2 - 42, A / 2, z], [f.x - p.papel / 2 - 2, A / 2, z]]).y0;
    }
    return r;
  }

  // ------------------------------------------------------------ o papel
  #papelMax() {
    const p = this.#planta, f = this.#num.fenda, P = this.#papel;
    if (!p.papel) { P.max = P.alvo = P.reto = 0; this.#malha.papel.visible = false; return; }
    P.ang = (90 - this.#pose.elev - this.#pose.incl + 9) * RAD;
    this.#posicionar();
    const alto = (reto) => { const q = []; for (let s = 0; s <= ponta(reto); s += 2) { const { y, z } = F.caminho(reto + s, reto, P.ang, RAIO); for (const k of [-0.5, 0.5]) q.push([f.x + k * p.papel, f.y + y, this.esp + z]); } return this.#caixa(q).y0; };
    P.max = 4; while (P.max < 260 && alto(P.max + 1) > 10) P.max++;
    const [a, b] = [0, 10].map((s) => this.#caixa([[f.x, f.y + s * Math.cos(P.ang) + P.max / 3, this.esp + s * Math.sin(P.ang)]])); this.kPapel = Math.max(2, Math.hypot(a.x0 - b.x0, a.y0 - b.y0) / 10);
  }
  #moldarPapel() {
    const p = this.#planta, P = this.#papel, m = this.#malha.papel, f = this.#num.fenda;
    m.visible = Boolean(p.papel) && P.reto > 0.4;
    if (!m.visible) return;
    F.papel(m.geometry, { largura: p.papel, reto: P.reto, ponta: ponta(P.reto), ang: P.ang, raio: RAIO }); m.position.set(f.x, f.y + 0.4, this.esp - 0.3); m.rotation.z = 0;
    this.#u('papel').uFim.value = P.reto + ponta(P.reto);
  }
  /** O papel sai (ou volta) até ter `mm` de parte reta. Em passos, como puxa o motorzinho da impressora. */
  fita(mm) {
    const P = this.#papel, de = P.reto, novo = limita(mm, 0, P.max);
    if (!this.#planta?.papel || Math.abs(novo - P.alvo) < 0.01) return; // já está (ou já está indo) lá
    P.alvo = novo;
    if (this.parada || Math.abs(P.alvo - de) < 0.3) { P.reto = P.alvo; this.#moldarPapel(); this.sujar(this.#regiaoDoPapel(), true); return; }
    let t = 0;
    this.#acoes.set('fita', (dt) => { t = Math.min(1, t + dt / 0.38); P.reto = mistura(de, P.alvo, Math.ceil(t * 9) / 9); this.#moldarPapel(); this.sujar(this.#regiaoDoPapel(), true); return t < 1; });
    this.pedir();
  }
  #regiaoDoPapel() {
    const p = this.#planta, f = this.#num.fenda, q = [];
    for (const s of [0, 0.25, 0.5, 0.75, 1].flatMap((t) => [this.#papel.max * t, this.#papel.max + PONTA * t])) for (const k of [-0.5, 0.5]) { // o papel esticado ao máximo, com a curva da ponta e a sombra que ele joga na mesa
      const { y, z } = F.caminho(s, this.#papel.max, this.#papel.ang, RAIO), alto = this.esp + z;
      q.push([f.x + k * (p.papel + 10), f.y + y, alto + 2], [f.x + k * p.papel + alto * 0.62 + 12, f.y + y - alto * 0.66 - 12, 0]);
    }
    return this.#caixa(q);
  }
  /** A pessoa rasgou a fita: ela sai voando para cima. */
  rasgar() {
    const m = this.#malha.papel, P = this.#papel;
    if (this.parada || !m.visible) { P.reto = P.alvo = 0; this.#moldarPapel(); this.sujar(true, true); return Promise.resolve(); }
    let t = 0; const { x, y, z } = m.position;
    this.#acoes.delete('fita');
    return new Promise((pronto) => {
      this.#acoes.set('rasgo', (dt) => {
        t = Math.min(1, t + dt / 0.5); const s = t * t * 260;
        m.position.set(x + t * t * 30, y + s * Math.cos(P.ang), z + s * Math.sin(P.ang)); m.rotation.z = -t * 0.35; this.sujar(true, true);
        if (t < 1) return true;
        P.reto = P.alvo = 0; this.#moldarPapel(); pronto(); return false;
      });
      this.pedir();
    });
  }

  // ------------------------------------------------------------ gestos
  /** Tecla para baixo (ou de volta). Desce rápido, sobe um pouco mais devagar, como mola de verdade. */
  apertar(id, baixa) {
    const k = this.#pecas.find((x) => x.id === id);
    if (!k || k.alvo === +baixa) return;
    k.alvo = +baixa;
    if (this.parada) { k.aperto = k.alvo; this.#escreverTeclas(1); this.sujar(this.#regiaoDaTecla(k), true); return; }
    this.#acoes.set('teclas', (dt) => {
      let vivo = false;
      for (const q of this.#pecas) if (q.aperto !== q.alvo) {
        q.aperto += (q.alvo - q.aperto) * (1 - Math.exp(-dt / (q.alvo ? 0.014 : 0.042)));
        if (Math.abs(q.aperto - q.alvo) < 0.012) q.aperto = q.alvo; else vivo = true;
        this.sujar(this.#regiaoDaTecla(q), true);
      }
      if (!this.#acoes.has('troca')) this.#escreverTeclas(1);
      return vivo;
    });
    this.pedir();
  }
  #regiaoDaTecla(k) { const { x, y, w, h } = k.b ?? k.a, z = this.esp, q = []; for (const a of [-w / 2 - 3, w / 2 + 6]) for (const b of [-h / 2 - 6, h / 2 + 3]) q.push([x + a, y + b, z], [x + a, y + b, z + 4]); return this.#caixa(q); }

  /** Corre o pino da chave para a casa i (0 a 3). */
  chave(i, { ja = false } = {}) {
    this.#casaAlvo = i;
    if (!this.#planta) { this.#casa = i; return; }
    const { x, y, w, h } = this.#num.chave, area = () => { const q = this.#num.chave; return this.#caixa([[q.x - q.w / 2 - 3, q.y - q.h, this.esp], [q.x + q.w / 2 + 4, q.y + q.h, this.esp + 4]]); };
    if (ja || this.parada) { this.#casa = i; if (!this.#acoes.has('troca')) this.#escreverTeclas(1); this.sujar(area(), true); return; }
    this.#acoes.set('chave', (dt) => { this.#casa += (this.#casaAlvo - this.#casa) * (1 - Math.exp(-dt / 0.045)); const fim = Math.abs(this.#casa - this.#casaAlvo) < 0.004; if (fim) this.#casa = this.#casaAlvo; if (!this.#acoes.has('troca')) this.#escreverTeclas(1); this.sujar(area(), true); return !fim; });
    this.pedir();
  }

  /** Vira a máquina de barriga para cima (ou de volta). */
  virar(costas) {
    const de = this.#giro, para = costas ? Math.PI : 0, pose = this.#pose;
    const fim = () => { this.#giro = para; this.#pose = pose; this.#sobe = costas ? 2.4 : 0; this.#posicionar(); this.#ajustarLuz(); this.sujar(true, true); this.aoMover(); };
    if (this.parada) { fim(); return Promise.resolve(); }
    let t = 0;
    return new Promise((pronto) => {
      this.#acoes.set('virar', (dt) => {
        t = Math.min(1, t + dt / 0.95); const e = vaivem(t);
        const { L, esp } = this.#num.corpo, sen = Math.sin(Math.PI * e);
        this.#giro = mistura(de, para, e); this.#sobe = sen * (L / 2 + 4) + (Math.abs(Math.cos(Math.PI * e)) - 1) * esp / 2 + 2.4 * (costas ? e : 1 - e); // sobe o bastante para a quina não bater na mesa
        this.#pose = { ...pose, dist: pose.dist * (1 + 0.16 * sen), y: pose.y + this.#sobe * Math.cos(pose.elev * RAD) }; // a câmera recua e acompanha
        this.#posicionar(); this.#ajustarLuz(45); this.sujar(true, true);
        if (t < 1) return true;
        fim(); pronto(); return false;
      });
      this.pedir();
    });
  }

  /** A mão sobre a célula solar: x e y em mm da planta, forca de 0 a 1. */
  tapar(x, y, forca) { const { L, A } = this.#num.corpo; M.comuns.uDedo.value.set(x - L / 2, A / 2 - y, forca); const s = this.#num.solar; this.sujar(this.#caixa([[s.x - s.w, s.y - s.h * 1.6, this.esp], [s.x + s.w, s.y + s.h * 1.6, this.esp]])); }

  /** O ponto de vista acompanha o mouse por um fio de grau: o reflexo do vidro corre. x e y de −1 a 1. */
  olhar(x, y) {
    if (this.parada || this.#lentos > 6) return;
    this.#mira = [x * 1.5, y * -1.1];
    this.#acoes.set('olhar', (dt) => {
      const o = this.#olhar, f = 1 - Math.exp(-dt / 0.16); let vivo = false;
      for (const i of [0, 1]) { const d = this.#mira[i] - o[i]; if (Math.abs(d) > 0.004) { o[i] += d * f; vivo = true; } }
      if (vivo) { this.#posicionar(); this.sujar(true); this.aoMover(); }
      return vivo;
    });
    this.pedir();
  }

  /** O canvas do visor mudou de conteúdo (ou é outro canvas, ou outro tamanho). */
  visor(canvas) {
    const u = this.#u('vidro').uVisor;
    if (!u.value || u.value.image !== canvas || u.value.userData.w !== canvas.width || u.value.userData.h !== canvas.height) {
      u.value?.dispose(); const t = u.value = new T.CanvasTexture(canvas);
      t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.userData = { w: canvas.width, h: canvas.height };
    }
    u.value.needsUpdate = true;
    if (!this.#num) return;
    const { x, y, w, h } = this.#num.vidro; this.sujar(this.#caixa([-0.5, 0.5].flatMap((a) => [-0.5, 0.5].map((b) => [x + a * w, y + b * h, this.esp + 0.3]))));
  }

  /** Acende as luzes do estúdio. */
  acender() {
    const u = this.#passe.revela.uniforms.uAceso;
    if (this.parada) { u.value = 1; return; }
    let t = 0; u.value = 0.5;
    this.#acoes.set('acender', (dt) => { t = Math.min(1, t + dt / 0.9); u.value = 0.5 + 0.5 * suave(t); return t < 1; });
    this.pedir();
  }

  // ------------------------------------------------------------ desenhar
  /** Marca o que precisa ser refeito: true para a tela toda, ou um retângulo em pixels. */
  sujar(area, sombra = false) {
    const r = this.#regiao;
    this.#regiao = area === true || r === true ? true : r ? { x0: Math.min(r.x0, area.x0), y0: Math.min(r.y0, area.y0), x1: Math.max(r.x1, area.x1), y1: Math.max(r.y1, area.y1) } : area;
    this.#n = 0; this.#sombra ||= sombra; this.pedir();
  }
  pedir() { if (!this.#raf && this.#passe.alvo) this.#raf = requestAnimationFrame(this.#quadro); }

  #quadro = (agora) => {
    this.#raf = 0;
    const parado = !this.#antes, dt = parado ? 0.016 : Math.max(0.001, (agora - this.#antes) / 1000); this.#antes = agora;
    if (!parado && this.#acoes.size && !this.economia) this.#lentos = Math.max(0, this.#lentos + (dt > 0.045 ? 1 : -0.5)); // aparelho fraco: menos amostras, sem paralaxe
    for (const [nome, faz] of [...this.#acoes]) if (!faz(Math.min(dt, 0.25))) this.#acoes.delete(nome);
    const total = this.#fixo || this.#lentos < 6 ? this.amostras : Math.min(8, this.amostras);
    if (this.#n < total) this.#amostra(); else if (this.#acoes.size) this.#revelar();
    if (this.#n >= total && !this.#acoes.size) { this.#regiao = null; this.#antes = 0; for (const f of this.#espera.splice(0)) f(); return; }
    this.pedir();
  };

  #amostra() {
    const r = this.#r, P = this.#passe, { width: W, height: H } = P.alvo, n = this.#n++, R = this.#regiao, d = this.#dpr;
    for (const a of [P.alvo, P.total]) {
      a.scissorTest = R !== true && R !== null;
      if (a.scissorTest) { const x = limita(Math.floor(R.x0 * d) - 3, 0, W), y = limita(Math.floor(H - R.y1 * d) - 3, 0, H); a.scissor.set(x, y, limita(Math.ceil((R.x1 - R.x0) * d) + 6, 1, W - x), limita(Math.ceil((R.y1 - R.y0) * d) + 6, 1, H - y)); }
    }
    // cada amostra anda uma fração de pixel: a média delas é o contorno liso
    this.#cam.setViewOffset(W, H, n ? ((n * 0.7548776662) % 1) - 0.5 : 0, n ? ((n * 0.569840291) % 1) - 0.5 : 0, W, H);
    M.comuns.uQuadro.value = n; r.shadowMap.needsUpdate = this.#sombra; this.#sombra = false;
    r.setRenderTarget(P.alvo); r.clear(); r.render(this.#cena, this.#cam);
    P.quad.material = P.soma; P.soma.uniforms.uPeso.value = 1 / (n + 1); r.setRenderTarget(P.total); r.render(P.cena, P.cam);
    this.#revelar();
  }
  #revelar() { const r = this.#r, P = this.#passe; P.quad.material = P.revela; r.setRenderTarget(null); r.render(P.cena, P.cam); }

  /** Espera os shaders ficarem prontos sem travar a página. */
  async preparar() {
    this.#apontar(this.#pose);
    await this.#r.compileAsync(this.#cena, this.#cam);
    const gl = this.#r.getContext(), espera = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.sujar(true, true); this.#amostra(); espera(); // a primeira ainda paga a preparação; a segunda diz a verdade
    const t = performance.now(); this.#amostra(); espera();
    this.economia = performance.now() - t > 160;
    if (this.economia && !this.#fixo) { this.amostras = 8; this.#lentos = 99; }
    this.sujar(true, true);
  }
  /** Resolve quando a última amostra foi desenhada (as fotos usam). */
  quieto() { return !this.#raf ? Promise.resolve() : new Promise((f) => this.#espera.push(f)); }
  /** Fixa a densidade de pixels e o número de amostras, sem adaptar ao aparelho. */
  nitidez(dpr, amostras = this.amostras) { this.#fixo = true; this.#dpr = dpr; this.amostras = amostras; this.#tamanho(); this.sujar(true, true); }
  get conta() { const { triangles, calls } = this.#r.info.render; return { triangulos: triangles, chamadas: calls, n: this.#n, lentos: this.#lentos }; }
}

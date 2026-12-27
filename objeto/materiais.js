// Os materiais. A base é o material físico do three.js; aqui entram, por cima, as contas que fazem parecer objeto de
// verdade: sombra de luz grande (nítida no contato, macia longe), beirada chanfrada, vão escuro, grão, vidro.

import { Color, DoubleSide, MeshDepthMaterial, MeshStandardMaterial } from '../bibliotecas/three.js';
import { UNIVERSO } from './pinturas.js';

// ---------------------------------------------------------------- a cara de cada versão
const cor = (c) => new Color(c).toArray(); // já sai em luz linear, que é como a conta de iluminação trabalha
const tecla = (fundo, tinta, alt, quina, cava, brilho, duro = 0) => ({ cor: cor(fundo), tinta: cor(tinta), alt, quina, cava, brilho, duro });
const PINO = tecla('#efede8', '#8b8d8b', 1.7, 0.55, 0.35, 0.42);
const antiga = {
  corpo: { quina: 0.8, divisa: 9.4, recuo: -0.95, alto: 11.4, rug: 0.5, grao: 0.03, anel: 0 }, casca: cor('rgb(216,216,216)'), fundo: cor('#0c0c0d'), tinta: cor('#333638'), cristal: 0,
  teclas: { cinza: tecla('rgb(154,154,154)', '#fff', 2.8, 0.95, 0, 0.44, 1), laranja: tecla('rgb(254,121,1)', '#fff', 2.8, 0.95, 0, 0.44, 1), vermelho: tecla('rgb(236,40,19)', '#fff', 2.8, 0.95, 0, 0.44, 1), pino: PINO },
};
export const ESTILOS = {
  original: antiga, otimizada: antiga,
  realista: {
    corpo: { quina: 3, divisa: 5, recuo: 0.5, alto: 4.6, rug: 0.46, grao: 0.06, anel: 0.34 }, casca: cor('#191a1c'), fundo: cor('#141517'), tinta: cor('#dfe2e3'), cristal: 1,
    teclas: { preta: tecla('#17181a', '#eef0f1', 3, 1, 0.35, 0.34), amarela: tecla('#efcb55', '#2c2200', 2.6, 1.1, -0.35, 0.36), turquesa: tecla('#25bcd0', '#f4ffff', 3, 1, 0.3, 0.36), pino: PINO },
  },
  definitiva: {
    corpo: { quina: 2.4, divisa: 6.6, recuo: 0.75, alto: 6.1, rug: 0.56, grao: 0.07, anel: 0 }, casca: cor('#dbd9d3'), fundo: cor('#33383b'), tinta: cor('#34393b'), cristal: 1,
    teclas: {
      cinza: tecla('#505457', '#ffffff', 3.6, 0.85, 0.7, 0.4), laranja: tecla('#f1730c', '#241304', 3.6, 0.85, 0.6, 0.42), vermelho: tecla('#d63820', '#ffffff', 3.6, 0.85, 0.6, 0.42),
      turquesa: tecla('#31b2c3', '#05262c', 3.6, 0.85, 0.6, 0.42), amarela: tecla('#e8c54a', '#2b2202', 2.5, 0.8, -0.28, 0.42), clara: tecla('#c6c4bd', '#2b3032', 2.5, 0.65, 0.26, 0.5), pino: PINO,
    },
  },
};

// ---------------------------------------------------------------- a sombra
// O three.js entrega o mapa de sombra (a que distância da luz está a primeira coisa no caminho). A conta de cada ponto:
// procura em volta quem está tapando a luz, vê de quão longe tapa, e borra na proporção. É o que faz a sombra nascer
// nítida debaixo da tecla e abrir macia sobre a mesa, como numa caixa de luz de estúdio.
const SOMBRA = /* glsl */`
#ifdef USE_SHADOWMAP
  uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ]; varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
  struct DirectionalLightShadow { float shadowIntensity; float shadowBias; float shadowNormalBias; float shadowRadius; vec2 shadowMapSize; };
  uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
  uniform mat3 uLuzV; uniform vec3 uLuzT; uniform float uBusca, uQuadro;
  vec2 disco(int i, float n, float g) { float r = sqrt((float(i) + .5) / n), a = float(i) * 2.399963 + g; return vec2(cos(a), sin(a)) * r; }
  float getShadow(sampler2D m, vec2 tam, float forca, float vies, float raio, vec4 c) {
    vec3 p = c.xyz / c.w;
    if (p.x <= 0. || p.x >= 1. || p.y <= 0. || p.y >= 1. || p.z >= 1.) return 1.;
    vec3 n = uLuzV * transformNormalByInverseViewMatrix(normalize(vNormal), viewMatrix);
    vec2 cai = n.xy / max(abs(n.z), .15) * sign(n.z) * uLuzT.xy / uLuzT.z, mm = 1. / uLuzT.xy; // a superfície é inclinada: compara com o plano dela
    float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uQuadro, vec2(.06711056, .00583715)))) * 6.2831853, v = .16 / uLuzT.z, soma = 0., k = 0.;
    for (int i = 0; i < 12; i++) { vec2 o = disco(i, 12., g) * uBusca * mm; float ref = p.z + dot(o, cai), z = texture2D(m, p.xy + o).r; if (z < ref - v) { soma += ref - z; k += 1.; } }
    if (k < .5) return 1.;
    float r = clamp(soma / k * uLuzT.z * .2, .16, uBusca), luz = 0.;
    for (int i = 0; i < 18; i++) { vec2 o = disco(i, 18., g + 2.) * r * mm; luz += step(p.z + dot(o, cai) - v, texture2D(m, p.xy + o).r); }
    return luz / 18.;
  }
#endif`;

/** Uniformes que todos os materiais dividem: a luz, o número da amostra e o grão. */
export const comuns = { uLuzV: { value: null }, uLuzT: { value: null }, uQuadro: { value: 0 }, uGrao: { value: null }, uDedo: { value: null }, uBrilho: { value: null } };

function remendar(mat, nome, busca, u, { vPars = '', vNormal, vPosicao, fPars = '', fCor = '', fRug = '', fNormal = '', fLuz = '', onde }) {
  if (onde) fLuz += ` reflectedLight.directDiffuse *= 1. - dot(${onde}, vec2(.00105, -.00105));`; // a caixa de luz está perto: o canto de cima, à esquerda, recebe mais
  mat.userData.u = Object.assign(u, comuns, { uBusca: { value: busca } });
  mat.customProgramCacheKey = () => nome;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const troca = (qual, de, por) => { s[qual] = s[qual].replace(`#include <${de}>`, por); };
    troca('vertexShader', 'common', `#include <common>\n${vPars}`);
    if (vNormal) troca('vertexShader', 'beginnormal_vertex', vNormal);
    if (vPosicao) troca('vertexShader', 'begin_vertex', vPosicao);
    troca('fragmentShader', 'common', `#include <common>\nuniform sampler2D uGrao; uniform mat3 normalMatrix; uniform vec3 uDedo;\n${fPars}`);
    troca('fragmentShader', 'shadowmap_pars_fragment', SOMBRA);
    troca('fragmentShader', 'color_fragment', fCor);
    troca('fragmentShader', 'roughnessmap_fragment', `#include <roughnessmap_fragment>\n${fRug}`);
    troca('fragmentShader', 'normal_fragment_maps', fNormal);
    troca('fragmentShader', 'aomap_fragment', fLuz);
  };
  return mat;
}
const LOCAL = { vPars: 'varying vec3 vP, vN0;', vPosicao: 'vec3 transformed = position; vP = position; vN0 = normal;' };
const DEDO = 'float dedo(vec2 p) { vec2 d = p - uDedo.xy; return 1. - uDedo.z * exp(-dot(d, d) / 120.); }'; // a sombra da mão sobre a célula solar

// O que o vidro reflete: a beirada da caixa de luz, uma faixa inclinada que vai sumindo. É conta de espelho de verdade, então
// ela corre quando o olho se mexe; o vidro é um nada abaulado, porque vidro perfeitamente plano parece desenho.
const REFLEXO = /* glsl */`uniform vec3 uOlho; uniform vec2 uBrilho;
  float reflexo(vec3 raio, vec2 p) {
    vec3 r = reflect(raio, normalize(vec3(p * vec2(.00022, .0007), 1.))); vec2 q = (r.xy / r.z - uBrilho) * 5.; float e = q.y * .62 - .1 - q.x;
    return smoothstep(0., .028, e) * (1. - .8 * smoothstep(0., .8, e)) + .3 * smoothstep(.045, .065, -e) * smoothstep(.13, .105, -e);
  }`;

// ---------------------------------------------------------------- casca, fundo, mesa
export const casca = () => remendar(new MeshStandardMaterial(), 'casca', 3.4, {
  uCortesA: { value: null }, uCortesB: { value: null }, uMistura: { value: 0 }, uTinta: { value: null }, uTem: { value: 1 }, uCorTinta: { value: new Color() }, uCorpo: { value: [1, 1] }, uAnel: { value: 0 }, uForca: { value: 0.07 },
}, {
  ...LOCAL,
  fPars: /* glsl */`varying vec3 vP, vN0; uniform sampler2D uCortesA, uCortesB, uTinta; uniform float uMistura, uTem, uAnel, uForca; uniform vec3 uCorTinta; uniform float uCorpo[2]; ${DEDO}`,
  fCor: /* glsl */`
    float cima = smoothstep(.9, .985, vN0.z), px = max(fwidth(vP.x), fwidth(vP.y)) * .8 + 1e-4; vec2 uc = vP.xy / ${UNIVERSO.toFixed(1)} + .5;
    vec4 ct = mix(texture2D(uCortesA, uc), texture2D(uCortesB, uc), uMistura); float perto = min(ct.r, ct.g), furo = smoothstep(px, -px, perto) * cima;
    diffuseColor.rgb = mix(diffuseColor.rgb, uCorTinta, texture2D(uTinta, vec2(vP.x / uCorpo[0] + .5, .5 - vP.y / uCorpo[1])).r * uTem * cima);
    float poco = furo * step(ct.r, ct.g), contra = dot(ct.ba, vec2(-.68, .73)); // poço de tecla é só um vão escuro; o trilho tem chão, sombra de um lado e parede clara do outro
    vec3 chao = vec3(.034, .035, .036) * (.3 + .7 * smoothstep(.1 + 1.5 * max(contra, 0.), 1.1 + 2.4 * max(contra, 0.), -ct.g)) + vec3(.16, .158, .15) * smoothstep(.95, .25, -ct.g) * max(-contra, 0.);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(chao, vec3(.012, .0115, .011), step(ct.r, ct.g)), furo);`,
  fRug: /* glsl */`vec3 gr = texture2D(uGrao, (abs(vN0.z) > .5 ? vP.xy : vec2(vP.x + vP.y, vP.z)) / 25.6).rgb * 2. - 1.; roughnessFactor = mix(clamp(roughnessFactor + gr.b * .07, .05, 1.), 1., furo);`,
  fNormal: /* glsl */`
    vec3 nl = normalize(vN0); float firme = (1. - furo) * cima, an = (ct.r - 1.25) / .55;
    nl.xy -= ct.ba * (1. - smoothstep(0., .6, perto)) * .8 * firme;                  // o chanfro na beirada do furo
    nl.xy += ct.ba * uAnel * an * exp(-an * an) * firme;                            // o friso em volta das teclas da realista
    nl.xy += vP.xy * .00026 * cima;                                                 // a face é levemente abaulada, como toda peça injetada
    nl += (abs(vN0.z) > .5 ? vec3(gr.rg, 0.) : vec3(gr.r, -gr.r, gr.g)) * uForca * (1. - furo);
    normal = normalize(normalMatrix * normalize(nl));`,
  fLuz: /* glsl */`
    float oc = 1. - cima * (.46 * exp(-max(ct.r, 0.) / 1.1) + .2 * exp(-max(perto, 0.) / 4.5)), mao = dedo(vP.xy);
    oc *= mix(smoothstep(-7., 13., vP.z), 1., clamp(vN0.z, 0., 1.)) * (1. - .9 * poco - .3 * (furo - poco));
    reflectedLight.indirectDiffuse *= oc * mao; reflectedLight.indirectSpecular *= oc * oc * mao; reflectedLight.directDiffuse *= mao * (1. - .8 * poco); reflectedLight.directSpecular *= mao * (1. - furo);`,
  onde: 'vP.xy',
});

export const fundo = () => remendar(new MeshStandardMaterial({ roughness: 0.6 }), 'fundo', 4, { uForca: { value: 0.09 }, uParafuso: { value: [0, 0] } }, {
  ...LOCAL,
  fPars: 'varying vec3 vP, vN0; uniform float uForca; uniform float uParafuso[2];',
  fRug: 'vec3 gr = texture2D(uGrao, (abs(vN0.z) > .5 ? vP.xy : vec2(vP.x + vP.y, vP.z)) / 25.6).rgb * 2. - 1.; roughnessFactor = clamp(roughnessFactor + gr.b * .08, .05, 1.);',
  fNormal: 'normal = normalize(normalMatrix * normalize(vN0 + (abs(vN0.z) > .5 ? vec3(gr.rg, 0.) : vec3(gr.r, -gr.r, gr.g)) * uForca));',
  fLuz: /* glsl */`
    float ps = length(abs(vP.xy) - vec2(uParafuso[0], uParafuso[1])), oc = mix(smoothstep(-3., 11., vP.z), 1., clamp(-vN0.z, 0., 1.)); oc *= 1. - .85 * smoothstep(3.9, 3.5, ps) * step(vP.z, .1);
    reflectedLight.indirectDiffuse *= oc; reflectedLight.indirectSpecular *= oc; reflectedLight.directDiffuse *= mix(1., oc, .6); reflectedLight.directSpecular *= oc;`,
});

export const mesa = (tom) => remendar(new MeshStandardMaterial({ color: tom, roughness: 0.92 }), 'mesa', 10, { uPe: { value: null }, uPeT: { value: null }, uPeGiro: { value: 0 } }, {
  vPars: 'varying vec3 vP;', vPosicao: 'vec3 transformed = position; vP = position;',
  fPars: 'varying vec3 vP; uniform vec4 uPe, uPeT; uniform float uPeGiro;',
  fCor: /* glsl */`float longe = length((vP.xy - vec2(-46., 52.)) * vec2(1., 1.12)); diffuseColor.rgb *= .42 + .74 * exp(-longe * longe / 44000.); diffuseColor.rgb *= 1. + (texture2D(uGrao, vP.xy / 41.).b - .5) * .05;`,
  fLuz: /* glsl */`
    float cg = cos(uPeGiro), sg = sin(uPeGiro); vec2 q = vP.xy - uPe.xy; q = abs(vec2(q.x * cg + q.y * sg, q.y * cg - q.x * sg)) - uPeT.xy + uPeT.z;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uPeT.z, oc = 1. - uPeT.w * (.5 * exp(-max(d, 0.) / 3.) + .36 * exp(-max(d, 0.) / 17.));
    reflectedLight.indirectDiffuse *= oc; reflectedLight.indirectSpecular *= oc;`,
});

// ---------------------------------------------------------------- teclas
// A placa de vídeo molda cada tecla: parede levemente inclinada, quina, e a face escavada para a ponta do dedo.
const MOLDE = /* glsl */`
  attribute vec4 iCaixa, iForma, iGesto; uniform float uDeck;
  void moldar(out vec3 p, out vec3 n) {
    vec2 meia = iCaixa.zw * .5, d = normal.xy; float r = min(iForma.x, min(meia.x, meia.y) - .01), t = normal.z, q = iForma.z, topo = iForma.y, cava = iForma.w;
    vec2 canto = position.xy * (meia - r); const float SAI = .36, FUNDO = -2.6;
    vec2 beira = canto + d * (r - SAI - q), ab = meia - SAI - q; // a face é um prato raso: zero na beira, fundo no meio
    if (position.z > 2.5) { p = vec3(beira * t, 0.); vec2 e = p.xy / ab, f = 1. - e * e; p.z = topo - cava * f.x * f.y; n = normalize(vec3(-2. * cava * e / ab * f.yx, 1.)); }
    else if (position.z > 1.5) { vec2 e = beira / ab, f = 1. - e * e; topo -= cava * f.x * f.y; float a = t * 1.5707963; vec2 arco = mix(vec2(1. - cos(a), sin(a)), vec2(t), iGesto.w); p = vec3(canto + d * (r - SAI - q * arco.x), topo - q + q * arco.y); n = normalize(mix(vec3(d * cos(a), sin(a)), vec3(d * .7071, .7071), iGesto.w)); }
    else if (position.z > .5) { p = vec3(canto + d * (r - SAI * t), mix(FUNDO, topo - q, t)); n = normalize(vec3(d, .08)); }
    else { p = vec3((canto + d * r) * t, FUNDO); n = vec3(0., 0., -1.); }
  }
  vec3 assentar(vec3 p, inout vec3 n) { // gira em torno do próprio eixo, encolhe e vai para o lugar
    float c = cos(iGesto.y), s = sin(iGesto.y), zc = (iForma.y - 2.6) * .5; p.z -= zc; p *= iGesto.z;
    p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c + zc); n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
    return p + vec3(iCaixa.xy, uDeck + iGesto.x);
  }`;
export const teclado = () => {
  const u = { uDeck: { value: 15 }, uRotulos: { value: null }, uMm: { value: null }, uForca: { value: 0.05 } };
  const mat = remendar(new MeshStandardMaterial(), 'teclado', 3, u, {
    vPars: `${MOLDE} attribute vec4 iCor, iFace, iTinta; varying vec4 vCor; varying vec3 vRot, vTinta, vNl, vP; varying vec2 vCel; varying float vAlt;`,
    vNormal: 'vec3 molde, objectNormal; moldar(molde, objectNormal); vRot = vec3(vec2(molde.x, molde.y - iFace.w) / iFace.z, step(2.5, position.z)); vec3 lugar = assentar(molde, objectNormal);',
    vPosicao: 'vec3 transformed = lugar; vNl = objectNormal; vP = vec3(molde.xy + iCaixa.xy, molde.z); vAlt = lugar.z - uDeck; vCor = iCor; vTinta = iTinta.rgb; vCel = iFace.xy;',
    fPars: 'varying vec4 vCor; varying vec3 vRot, vTinta, vNl, vP; varying vec2 vCel; varying float vAlt; uniform sampler2D uRotulos; uniform vec2 uMm; uniform float uForca;',
    fCor: 'float ti = texture2D(uRotulos, vCel + vec2(vRot.x, -vRot.y) * uMm).r * vRot.z * step(max(abs(vRot.x), abs(vRot.y)), 9.4) * step(0., vCel.x); diffuseColor.rgb = mix(vCor.rgb, vTinta, ti);',
    fRug: 'vec3 gr = texture2D(uGrao, (abs(vNl.z) > .5 ? vP.xy : vec2(vP.x + vP.y, vP.z)) / 25.6 + .37).rgb * 2. - 1.; roughnessFactor = clamp(vCor.a + gr.b * .06, .05, 1.);',
    fNormal: 'normal = normalize(normalMatrix * normalize(vNl + (abs(vNl.z) > .5 ? vec3(gr.rg, 0.) : vec3(gr.r, -gr.r, gr.g)) * uForca));',
    fLuz: /* glsl */`float oc = mix(.14 + .86 * smoothstep(-.8, 3.6, vAlt), 1., smoothstep(.35, .95, vNl.z)); reflectedLight.indirectDiffuse *= oc; reflectedLight.indirectSpecular *= oc * oc; reflectedLight.directSpecular *= smoothstep(-.6, .8, vAlt); reflectedLight.directDiffuse *= .35 + .65 * smoothstep(-.8, .8, vAlt);`,
    onde: 'vP.xy',
  });
  const sombra = new MeshDepthMaterial();
  sombra.customProgramCacheKey = () => 'teclado-sombra';
  sombra.onBeforeCompile = (s) => { s.uniforms.uDeck = u.uDeck; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${MOLDE}`).replace('#include <begin_vertex>', 'vec3 transformed, nada; moldar(transformed, nada); transformed = assentar(transformed, nada);'); };
  return { mat, sombra };
};

// ---------------------------------------------------------------- vidro e visor, célula solar, papel, metal
/** O visor é uma peça só: vidro liso por cima, moldura preta por baixo e, 1,3 mm lá dentro, o cristal líquido. */
export const vidro = () => remendar(new MeshStandardMaterial({ roughness: 0.075 }), 'vidro', 3.4, {
  uVisor: { value: null }, uTela: { value: null }, uOlho: { value: null }, uCristal: { value: 1 }, uTinta: { value: null }, uTem: { value: 1 }, uCorpo: { value: [1, 1] }, uCentro: { value: null },
}, {
  ...LOCAL,
  fPars: `varying vec3 vP, vN0; uniform sampler2D uVisor, uTinta; uniform vec4 uTela; ${REFLEXO} uniform vec2 uCentro; uniform float uCristal, uTem, uCorpo[2]; ${DEDO}`,
  fCor: /* glsl */`
    vec3 raio = normalize(vP - uOlho); vec2 q = vP.xy + raio.xy / max(-raio.z, .25) * .85 * uCristal, t = (q - uTela.xy) / uTela.zw + .5, b = (.5 - abs(t - .5)) * uTela.zw;
    float px = max(fwidth(vP.x), fwidth(vP.y)) * .7 + 1e-4, dentro = smoothstep(-px, px, min(b.x, b.y));
    vec3 cristal = texture2D(uVisor, t).rgb; float tras = dot(texture2D(uVisor, t + vec2(-.3, .36) / uTela.zw, 1.).rgb, vec3(.3333));
    cristal *= mix(1., clamp(tras / .36, 0., 1.), .42 * uCristal);                                                              // cada traço faz sombra no fundo do cristal
    cristal *= mix(1., (.38 + .62 * smoothstep(-.1, 1.9, (1. - t.y) * uTela.w)) * (.62 + .38 * smoothstep(0., 1.2, t.x * uTela.z)), uCristal); // e a moldura, na beirada
    vec3 moldura = mix(vec3(.0055), vec3(.56), texture2D(uTinta, vec2((vP.x + uCentro.x) / uCorpo[0] + .5, .5 - (vP.y + uCentro.y) / uCorpo[1])).r * uTem * uCristal);
    diffuseColor.rgb = mix(moldura, cristal, dentro);`,
  fRug: 'roughnessFactor = mix(.42, roughnessFactor, uCristal);',
  fLuz: 'float mao = dedo(vP.xy + uCentro); reflectedLight.directDiffuse *= mao; reflectedLight.indirectDiffuse *= mao; reflectedLight.directSpecular *= .0; reflectedLight.indirectSpecular += vec3(1., .985, .95) * reflexo(raio, vP.xy) * .1 * uCristal * step(.9, vN0.z);',
});
export const solar = () => remendar(new MeshStandardMaterial({ roughness: 0.1 }), 'solar', 3, { uTam: { value: [1, 1] }, uCentro: { value: null }, uOlho: { value: null } }, {
  ...LOCAL,
  fPars: `varying vec3 vP, vN0; uniform float uTam[2]; uniform vec2 uCentro; ${REFLEXO} ${DEDO}`,
  fCor: /* glsl */`
    vec2 b = vec2(uTam[0], uTam[1]) * .5 - abs(vP.xy); float c = (vP.x / uTam[0] + .5) * 4., px = fwidth(vP.x) + 1e-4, fr = fract(c), risco = min(fr, 1. - fr) * uTam[0] / 4.;
    vec3 celula = mix(vec3(.026, .0125, .0095), vec3(.0205, .0105, .0095), fract(floor(c) * .618)) * (.75 + .5 * fr);
    diffuseColor.rgb = mix(vec3(.11, .1, .09), celula, smoothstep(.12 - px, .12 + px, risco)); diffuseColor.rgb = mix(vec3(.006), diffuseColor.rgb, smoothstep(.55, .55 + px * 2., min(b.x, b.y)));`,
  fLuz: 'float mao = dedo(vP.xy + uCentro); reflectedLight.directDiffuse *= mao; reflectedLight.indirectDiffuse *= mao; reflectedLight.indirectSpecular *= mao; reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular += vec3(1., .985, .95) * reflexo(normalize(vP - uOlho), vP.xy) * .085 * mao * step(.9, vN0.z);',
});
export const papel = () => remendar(new MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.95, side: DoubleSide }), 'papel', 5, { uFim: { value: 0 } }, {
  vPars: 'varying vec2 vUvP;', vPosicao: 'vec3 transformed = position; vUvP = uv;',
  fPars: 'varying vec2 vUvP; uniform float uFim;',
  fCor: /* glsl */`if (vUvP.y > uFim - (1. - abs(fract(vUvP.x / 2.15) - .5) * 2.) * 1.25) discard; diffuseColor.rgb *= 1. + texture2D(uGrao, vUvP / vec2(19., 33.)).b * .035 - .02;`,
  fNormal: 'normal = normalize(normal + normalMatrix * vec3(texture2D(uGrao, vUvP / 22.).rg * 2. - 1., 0.) * .05);',
  fLuz: 'reflectedLight.indirectDiffuse *= .35 + .65 * smoothstep(-1., 9., vUvP.y); reflectedLight.indirectDiffuse += diffuseColor.rgb * .05;', // papel fino deixa passar um pouco de luz
});
/** Metal, borracha, etiqueta: material simples, só com a sombra boa. */
export const simples = (nome, props) => remendar(new MeshStandardMaterial(props), `simples-${nome}`, 3, {}, {});

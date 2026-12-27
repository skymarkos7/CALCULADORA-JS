// Recorta o three.js: junta num arquivo só o que a calculadora usa e joga fora o resto (inclusive os shaders que ela
// nunca chama). O resultado fica em bibliotecas/three.js e vai no repositório: para abrir a página não precisa rodar isto.
//
//   npm i --no-save three@0.188.0 esbuild && node ferramentas/recortar-three.mjs [pasta com o node_modules]

import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { basename, join, resolve } from 'node:path';

const casa = resolve(process.argv[2] ?? '.'), exige = createRequire(join(casa, 'x.js')), { build } = exige('esbuild');
const three = join(casa, 'node_modules/three'), pasta = join(three, 'src/renderers/shaders');

const USA = `WebGLRenderer WebGLRenderTarget Scene Group Mesh PerspectiveCamera OrthographicCamera BufferGeometry BufferAttribute
  InstancedBufferGeometry InstancedBufferAttribute MeshStandardMaterial MeshDepthMaterial MeshBasicMaterial ShaderMaterial DirectionalLight
  PMREMGenerator CanvasTexture DataTexture DataUtils Color Vector2 Vector3 Vector4 Matrix3 Matrix4
  HalfFloatType UnsignedByteType RGBAFormat RedFormat LinearFilter LinearMipmapLinearFilter NearestFilter RepeatWrapping
  SRGBColorSpace NoColorSpace BasicShadowMap DoubleSide BackSide NoBlending CustomBlending AddEquation SrcAlphaFactor OneMinusSrcAlphaFactor NoToneMapping`.split(/\s+/);

// shaders que ficam: o do plástico, o da sombra, o da cor lisa e o que borra o reflexo do ambiente
const LIB = ['meshphysical', 'depth', 'meshbasic', 'cube'], fica = new Set();
const segue = (texto) => { for (const [, n] of texto.matchAll(/#include +<([\w]+)>/g)) if (!fica.has(n)) { fica.add(n); const f = join(pasta, `ShaderChunk/${n}.glsl.js`); if (existsSync(f)) segue(readFileSync(f, 'utf8')); } };
segue('#include <colorspace_pars_fragment> #include <tonemapping_pars_fragment>'); // estes dois o three.js cola por conta própria
for (const l of LIB) segue(readFileSync(join(pasta, `ShaderLib/${l}.glsl.js`), 'utf8'));
const enxuga = (t) => t.replace(/\/\*(?! glsl)[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/[ \t]+\/\/ .*$/gm, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').replace(/^ /gm, '');

const recorte = { name: 'recorte', setup(b) {
  b.onLoad({ filter: /shaders[\\/]ShaderLib[\\/]\w+\.glsl\.js$/ }, ({ path }) => ({ contents: LIB.includes(basename(path, '.glsl.js')) ? enxuga(readFileSync(path, 'utf8')) : 'export const vertex = "", fragment = "";' }));
  b.onLoad({ filter: /shaders[\\/]ShaderChunk[\\/]\w+\.glsl\.js$/ }, ({ path }) => ({ contents: fica.has(basename(path, '.glsl.js')) ? enxuga(readFileSync(path, 'utf8')) : 'export default "";' }));
} };
const { version } = JSON.parse(readFileSync(join(three, 'package.json'), 'utf8'));
const { outputFiles: [f] } = await build({
  stdin: { contents: `export { ${USA.join(', ')} } from ${JSON.stringify(join(three, 'src/Three.js'))};`, resolveDir: casa },
  bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', write: false, plugins: [recorte],
  banner: { js: `// three.js ${version}, recortado para esta calculadora (veja ferramentas/recortar-three.mjs). Licença MIT: three.LICENSE.txt` },
});
writeFileSync('bibliotecas/three.js', f.contents);
writeFileSync('bibliotecas/three.LICENSE.txt', readFileSync(join(three, 'LICENSE')));
console.log(`bibliotecas/three.js: ${(f.contents.length / 1024).toFixed(0)} KB, ${(gzipSync(f.contents).length / 1024).toFixed(0)} KB comprimido`);

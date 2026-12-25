// Abre sem internet. Na primeira visita guarda os arquivos da lista; depois responde do que guardou, na hora, e busca a
// versão nova por trás, que passa a valer na visita seguinte. O teste confere se a lista está completa.
const CAIXA = 'calculadora-3';
const ARQUIVOS = [
  './', 'index.html', 'manifest.json', 'tela/estilo.css', 'tela/pagina.js', 'tela/som.js',
  'motor/avaliar.js', 'motor/datas.js', 'motor/erros.js', 'motor/fita.js', 'motor/formato.js', 'motor/funcoes.js', 'motor/grafico.js', 'motor/lexico.js', 'motor/maquina.js', 'motor/numero.js', 'motor/sintaxe.js', 'motor/unidades.js',
  'versoes/aparelho.js', 'versoes/planta.js', 'versoes/porao.js', 'versoes/teclados.js', 'visor/pontos.js', 'visor/visor.js',
  'objeto/estudio.js', 'objeto/formas.js', 'objeto/materiais.js', 'objeto/objeto.js', 'objeto/pinturas.js', 'bibliotecas/three.js',
  'origem/original/js/calculo.js', 'origem/legado-otimizado/js/calc.js', 'origem/realista/assets/js/calc.js',
  'fontes/barlow-500.woff2', 'fontes/barlow-600.woff2', 'fontes/martian-mono.woff2', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png',
];
const enderecos = new Set(ARQUIVOS.map((a) => new URL(a, registration.scope).href));

addEventListener('install', (e) => e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CAIXA).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); url.hash = url.search = '';
  if (e.request.method !== 'GET' || !enderecos.has(url.href)) return; // o resto (as páginas antigas) vai para a rede, como sempre foi
  e.respondWith(caches.open(CAIXA).then(async (c) => {
    const guardado = await c.match(url.href), novo = fetch(e.request).then((r) => { if (r.ok) c.put(url.href, r.clone()); return r; });
    if (guardado) { e.waitUntil(novo.catch(() => {})); return guardado; }
    return novo;
  }));
});

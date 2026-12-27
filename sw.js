// Abre sem internet. Cada publicação tem a sua pasta (quem escreve PASTA é o publicar.sh), e a caixa guarda uma publicação inteira:
// a página vem da rede e, sem rede, da caixa; os arquivos dela vêm da caixa. Página e código nunca são de dias diferentes.
const PASTA = '';
const CAIXA = `calculadora ${PASTA}`;
const SOLTOS = [
  './', 'manifest.json', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png',
];
const ARQUIVOS = [
  'tela/estilo.css', 'tela/pagina.js', 'tela/som.js',
  'motor/avaliar.js', 'motor/datas.js', 'motor/erros.js', 'motor/fita.js', 'motor/formato.js', 'motor/funcoes.js', 'motor/grafico.js', 'motor/lexico.js', 'motor/maquina.js', 'motor/numero.js', 'motor/sintaxe.js', 'motor/unidades.js',
  'versoes/aparelho.js', 'versoes/planta.js', 'versoes/porao.js', 'versoes/teclados.js', 'visor/pontos.js', 'visor/visor.js',
  'objeto/estudio.js', 'objeto/formas.js', 'objeto/materiais.js', 'objeto/objeto.js', 'objeto/pinturas.js', 'bibliotecas/three.js',
  'origem/original/js/calculo.js', 'origem/legado-otimizado/js/calc.js', 'origem/realista/assets/js/calc.js',
  'fontes/barlow-500.woff2', 'fontes/barlow-600.woff2', 'fontes/martian-mono.woff2',
];
const PAGINA = new URL('./', registration.scope).href;
const enderecos = new Set([...SOLTOS, ...ARQUIVOS.map((a) => PASTA + a)].map((a) => new URL(a, registration.scope).href));
const guardado = (url) => caches.match(url, { cacheName: CAIXA });

addEventListener('install', (e) => e.waitUntil((async () => {
  if (PASTA) {
    const c = await caches.open(CAIXA);
    await c.addAll([...enderecos].map((u) => new Request(u, { cache: 'reload' })));
    if (!(await (await c.match(PAGINA)).text()).includes(PASTA)) { await caches.delete(CAIXA); throw new Error('A página já é de outra publicação.'); }
  }
  await skipWaiting();
})()));
addEventListener('activate', (e) => e.waitUntil((async () => {
  const velhas = (await caches.keys()).filter((k) => k !== CAIXA);
  await Promise.all(velhas.map((k) => caches.delete(k)));
  if (!PASTA) return registration.unregister(); // servido sem o publicar.sh, não há como saber de quando é cada arquivo
  await clients.claim();
  // as caixas 3 e 4 misturavam publicações: quem está com a tela quebrada por isso volta ao normal sozinho
  if (velhas.some((k) => /^calculadora-\d$/.test(k))) for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); url.hash = url.search = '';
  if (!PASTA || e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && (url.href === PAGINA || url.href === `${PAGINA}index.html`)) {
    const rede = fetch(e.request), demora = new Promise((r) => { setTimeout(r, 4000); });
    e.respondWith(Promise.race([rede, demora]).then(async (r) => (r?.ok ? r : (await guardado(PAGINA)) ?? rede), async () => (await guardado(PAGINA)) ?? rede));
  } else if (enderecos.has(url.href)) e.respondWith(guardado(url.href).then((g) => g ?? fetch(e.request))); // as páginas antigas vão para a rede, como sempre foi
});

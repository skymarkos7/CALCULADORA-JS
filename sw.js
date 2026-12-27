// Abre sem internet e nunca junta a página de hoje com o código de ontem. A caixa guarda uma publicação inteira, e há dois jeitos de publicar:
// - pela imagem (Dockerfile): o publicar.sh dá uma pasta a cada publicação e escreve em PASTA. A página vem da rede; os arquivos, da caixa;
// - direto da branch (GitHub Pages): os endereços são sempre os mesmos, e o navegador usaria por dez minutos o que já tem. Por isso, com rede,
//   tudo é conferido no servidor. Depois da visita a caixa é trocada inteira, e ela só atende quem abriu sem rede.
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
/** Sem PASTA a resposta sai sem os dez minutos de validade, senão a memória do navegador ainda junta arquivos de duas publicações. */
const semValidade = (r) => {
  if (PASTA || !r?.ok) return r;
  const h = new Headers(r.headers);
  h.delete('Content-Encoding'); h.delete('Content-Length'); h.set('Cache-Control', 'no-cache');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};
const guardado = async (url) => semValidade(await caches.match(url, PASTA ? { cacheName: CAIXA } : {}));
const daqui = (nome) => (PASTA ? nome === CAIXA : /^calculadora \d+$/.test(nome));
const semRede = new Set(); // as janelas que abriram pela caixa: nelas, página e código saem todos de lá

let guardando = null;
const guardar = () => (guardando ??= (async () => {
  const nova = CAIXA + Date.now(), c = await caches.open(nova);
  try { await c.addAll([...enderecos].map((u) => new Request(u, { cache: 'no-cache' }))); } catch { return caches.delete(nova); } // a rede caiu no meio: fica a de antes
  return Promise.all((await caches.keys()).filter((k) => k !== nova).map((k) => caches.delete(k)));
})().finally(() => { guardando = null; }));

addEventListener('install', (e) => e.waitUntil((async () => {
  if (PASTA) {
    const c = await caches.open(CAIXA);
    await c.addAll([...enderecos].map((u) => new Request(u, { cache: 'reload' })));
    if (!(await (await c.match(PAGINA)).text()).includes(PASTA)) { await caches.delete(CAIXA); throw new Error('A página já é de outra publicação.'); }
  }
  await skipWaiting();
})()));
addEventListener('activate', (e) => e.waitUntil((async () => {
  const velhas = (await caches.keys()).filter((k) => !daqui(k));
  await Promise.all(velhas.map((k) => caches.delete(k)));
  await clients.claim();
  // as caixas 3 e 4 misturavam publicações: quem está com a tela quebrada por isso volta ao normal sozinho
  if (velhas.some((k) => /^calculadora-\d$/.test(k))) for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
addEventListener('message', (e) => { if (!PASTA && e.data === 'guardar') e.waitUntil(guardar()); }); // a página pede quando acaba de abrir
addEventListener('fetch', (e) => {
  const { method, mode, url: pedido } = e.request, url = new URL(pedido), rede = () => fetch(pedido, { cache: 'no-cache' }).then(semValidade);
  url.hash = url.search = '';
  if (method !== 'GET') return;
  if (mode === 'navigate' && (url.href === PAGINA || url.href === `${PAGINA}index.html`)) {
    const chegando = rede(), demora = new Promise((r) => { if (e.resultingClientId) setTimeout(r, 4000); }); // sem saber qual janela é, espera a rede
    e.respondWith(Promise.race([chegando, demora]).catch(() => null).then(async (r) => {
      if (r?.ok) return r;
      const g = await guardado(PAGINA);
      if (g) semRede.add(e.resultingClientId);
      return g ?? chegando;
    }));
  } else if (enderecos.has(url.href)) { // as páginas antigas vão para a rede, como sempre foi
    e.respondWith(PASTA || semRede.has(e.clientId) ? guardado(url.href).then((g) => g ?? fetch(e.request)) : rede().catch(async (erro) => (await guardado(url.href)) ?? Promise.reject(erro)));
  }
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const raiz = join(import.meta.dirname, '..'), ler = (a) => readFileSync(join(raiz, a), 'utf8');

test('o sw.js guarda tudo de que a página precisa para abrir sem internet', () => {
  const lista = [...ler('sw.js').matchAll(/^ {2}(?:'[^']+',? ?)+$/gm)].flatMap(([l]) => [...l.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  assert.ok(lista.length > 25);
  for (const a of lista) if (a !== './') assert.ok(existsSync(join(raiz, a)), `${a} está na lista, mas não existe`);
  const falta = new Set(), visto = new Set();
  const segue = (a) => {
    if (visto.has(a)) return;
    visto.add(a); if (!lista.includes(a)) falta.add(a);
    for (const [, alvo] of ler(a).matchAll(/(?:from |import\()'(\.[^']+)'/g)) segue(normalize(join(dirname(a), alvo)));
  };
  segue('tela/pagina.js');
  const semLinks = ler('index.html').replace(/<a [^>]*>/g, ''); // link para outra página não é arquivo desta
  for (const [, alvo] of semLinks.matchAll(/(?:href|src)="([^":#]+)"/g)) if (!lista.includes(alvo)) falta.add(alvo);
  for (const [, alvo] of ler('tela/estilo.css').matchAll(/url\(\.\.\/([^)]+)\)/g)) if (!lista.includes(alvo)) falta.add(alvo);
  for (const [, alvo] of ler('versoes/teclados.js').matchAll(/arquivo: '([^']+)'/g)) if (!lista.includes(alvo)) falta.add(alvo);
  for (const { src } of JSON.parse(ler('manifest.json')).icons) if (!lista.includes(src)) falta.add(src);
  assert.deepEqual([...falta], []);
});

test('nada é buscado fora do próprio site', () => {
  for (const a of ['index.html', 'tela/estilo.css', 'tela/pagina.js', 'objeto/objeto.js', 'sw.js']) for (const [, u] of ler(a).matchAll(/(?:src|url|import|fetch)\W{1,3}(https?:[^\s"')]+)/g)) assert.fail(`${a} busca ${u}`);
});

test('publicada, a página só pede arquivos da pasta desta publicação', { skip: process.platform !== 'linux' && 'o publicar.sh roda no Linux da imagem' }, () => {
  const publicar = (muda = '') => {
    const pasta = mkdtempSync(join(tmpdir(), 'calculadora-'));
    cpSync(raiz, pasta, { recursive: true, filter: (de) => !/[\\/](\.git|node_modules|testes)$/.test(de) });
    if (muda) writeFileSync(join(pasta, 'tela/estilo.css'), muda, { flag: 'a' });
    execFileSync('sh', ['publicar.sh'], { cwd: pasta });
    const abre = (a) => readFileSync(join(pasta, a), 'utf8'), sw = abre('sw.js'), prefixo = sw.match(/^const PASTA = '(v\/[0-9a-f]{8}\/)';/m)[1];
    const pedidos = [...abre('index.html').replace(/<a [^>]*>/g, '').matchAll(/(?:href|src)="([^":#]+)"/g)].map((m) => m[1]);
    for (const a of pedidos) {
      assert.ok(existsSync(join(pasta, a)), `a página pede ${a}, que não existe`);
      assert.ok(a.startsWith(prefixo) || /^(icones\/|manifest\.json$)/.test(a), `${a} ficou sem a pasta da publicação`);
    }
    for (const [, a] of sw.split('const ARQUIVOS')[1].split('];')[0].matchAll(/'([^']+)'/g)) assert.ok(existsSync(join(pasta, prefixo + a)), `${prefixo}${a} não existe`);
    rmSync(pasta, { recursive: true });
    return prefixo;
  };
  const hoje = publicar();
  assert.equal(publicar(), hoje, 'nada mudou, o endereço é o mesmo');
  assert.notEqual(publicar('\n/* amanhã */'), hoje, 'mudou um arquivo, o endereço muda');
});

test('direto da branch (GitHub Pages), a página e o código são sempre da mesma publicação', async () => {
  const caixas = new Map(), ouve = {}, casa = 'https://exemplo.test/', pedidos = [];
  let publicacao = 'A', rede = true;
  const fetch = async (u, o) => {
    const { url, cache } = new Request(u, o);
    pedidos.push(cache);
    if (!rede) throw new TypeError('sem rede');
    return new Response(publicacao, { headers: { 'Cache-Control': 'max-age=600' } });
  };
  const caches = {
    async open(nome) {
      const c = caixas.get(nome) ?? caixas.set(nome, new Map()).get(nome);
      return { addAll: async (lista) => (await Promise.all(lista.map(async (r) => [r.url, await fetch(r)]))).forEach(([u, r]) => c.set(u, r)) };
    },
    keys: async () => [...caixas.keys()],
    delete: async (nome) => caixas.delete(nome),
    match: async (url) => [...caixas.values()].find((c) => c.has(url))?.get(url).clone(),
  };
  runInNewContext(ler('sw.js'), { caches, fetch, Request, Response, Headers, URL, setTimeout, registration: { scope: casa }, addEventListener: (t, f) => { ouve[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [] } });
  const avisa = async (tipo, dados) => { await new Promise((r) => { setTimeout(r, 2); }); let fim; ouve[tipo]({ ...dados, waitUntil: (p) => { fim = p; } }); await fim; };
  const pede = async (arquivo, janela) => {
    let r;
    ouve.fetch({ request: { method: 'GET', mode: arquivo ? 'cors' : 'navigate', url: casa + arquivo }, clientId: janela, resultingClientId: janela, respondWith: (p) => { r = p; } });
    r = await r;
    assert.equal(r.headers.get('Cache-Control'), 'no-cache', 'o navegador não pode usar por dez minutos o que já tem');
    return r.text();
  };
  const visita = async (janela) => [await pede('', janela), await pede('tela/pagina.js', janela), await pede('versoes/planta.js', janela)].join('');
  const naCaixa = async () => { assert.equal(caixas.size, 1); return [...new Set(await Promise.all([...[...caixas.values()][0].values()].map((r) => r.clone().text())))].join(''); };

  await avisa('install'); await avisa('activate');
  assert.equal(await visita('um'), 'AAA'); await avisa('message', { data: 'guardar' });
  assert.equal(await naCaixa(), 'A');
  publicacao = 'B';
  assert.equal(await visita('dois'), 'BBB', 'logo depois de publicar, tudo já é novo');
  assert.equal(await naCaixa(), 'A', 'a caixa só muda inteira'); await avisa('message', { data: 'guardar' });
  assert.equal(await naCaixa(), 'B');
  assert.deepEqual([...new Set(pedidos)], ['no-cache'], 'todo pedido é conferido no servidor');
  rede = false;
  assert.equal(await visita('tres'), 'BBB', 'sem internet, abre pela caixa'); await avisa('message', { data: 'guardar' });
  assert.equal(await naCaixa(), 'B', 'guardar sem internet não estraga o que já estava guardado');
  rede = true; publicacao = 'C';
  assert.equal(await pede('objeto/objeto.js', 'tres'), 'B', 'quem abriu pela caixa continua nela quando a internet volta');
  assert.equal(await visita('quatro'), 'CCC');
});

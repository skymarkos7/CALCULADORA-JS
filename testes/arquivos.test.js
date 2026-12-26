import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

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

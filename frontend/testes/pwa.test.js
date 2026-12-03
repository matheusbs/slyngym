// Pós-build do site instalável (scripts/gerar-pwa.mjs): manifesto, service worker e páginas, numa pasta dist de mentira.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import vm from 'node:vm';
import { criarManifesto, criarServiceWorker, gerarPwa, injetarNoHtml, listarArquivos, normalizarBase } from '../scripts/gerar-pwa.mjs';

const pasta = mkdtempSync(join(tmpdir(), 'slyngym-pwa-'));
after(() => rmSync(pasta, { recursive: true, force: true }));

const HTML = '<!DOCTYPE html><html><head><title>SlynGym</title></head><body><div id="root"></div></body></html>';

function novaDist(nome) {
  const dist = join(pasta, nome);
  mkdirSync(join(dist, '_expo/static/js/web'), { recursive: true });
  mkdirSync(join(dist, 'icons'));
  writeFileSync(join(dist, 'index.html'), HTML);
  writeFileSync(join(dist, '404.html'), HTML);
  writeFileSync(join(dist, '_expo/static/js/web/entry-abc.js'), 'console.log(1)');
  for (const i of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) writeFileSync(join(dist, 'icons', i), i);
  return dist;
}

describe('gerar-pwa', () => {
  test('normalizarBase: com ou sem barras, e a raiz é vazia', () => {
    assert.equal(normalizarBase('/slyngym'), '/slyngym');
    assert.equal(normalizarBase('/slyngym/'), '/slyngym');
    assert.equal(normalizarBase('slyngym'), '/slyngym');
    assert.equal(normalizarBase('/'), '');
    assert.equal(normalizarBase(undefined), '');
  });

  test('manifesto: app independente, escopo na base do site e ícones de 192 e 512', () => {
    const m = criarManifesto({ nome: 'SlynGym', base: '/slyngym' });
    assert.equal(m.display, 'standalone');
    assert.equal(m.start_url, '/slyngym/');
    assert.equal(m.scope, '/slyngym/');
    assert.ok(m.icons.some((i) => i.sizes === '192x192'));
    assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
    assert.ok(m.icons.every((i) => i.src.startsWith('/slyngym/icons/')));
  });

  test('injetarNoHtml: manifesto, ícone do iOS e registro do service worker; repetir não duplica', () => {
    const html = injetarNoHtml(HTML, '/slyngym');
    assert.match(html, /<link rel="manifest" href="\/slyngym\/manifest.webmanifest">/);
    assert.match(html, /apple-touch-icon" href="\/slyngym\/icons\/apple-touch-icon.png"/);
    assert.match(html, /register\('\/slyngym\/sw.js', \{ scope: '\/slyngym\/' \}\)/);
    assert.equal(injetarNoHtml(html, '/slyngym'), html);
    assert.throws(() => injetarNoHtml('<html></html>'), /<\/head>/);
  });

  test('gerarPwa: escreve manifesto e sw.js, ajusta as páginas e lista os arquivos no cache (sem o próprio sw.js)', () => {
    const dist = novaDist('completa');
    const r = gerarPwa({ dist, nome: 'SlynGym', base: '/slyngym/' });
    assert.deepEqual(JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8')).scope, '/slyngym/');
    for (const p of ['index.html', '404.html']) assert.match(readFileSync(join(dist, p), 'utf8'), /manifest.webmanifest/);
    const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
    assert.match(sw, new RegExp(`slyngym-${r.versao}`));
    for (const url of ['/slyngym/', '/slyngym/index.html', '/slyngym/_expo/static/js/web/entry-abc.js', '/slyngym/manifest.webmanifest', '/slyngym/icons/icon-512.png']) {
      assert.ok(sw.includes(`"${url}"`), url);
    }
    assert.ok(!sw.includes('"/slyngym/sw.js"'));
    assert.ok(!sw.includes('404.html'));
  });

  test('a versão muda quando um arquivo muda e se repete quando nada mudou', () => {
    const dist = novaDist('versao');
    const a = gerarPwa({ dist, nome: 'SlynGym', base: '' }).versao;
    assert.equal(gerarPwa({ dist, nome: 'SlynGym', base: '' }).versao, a);
    writeFileSync(join(dist, '_expo/static/js/web/entry-abc.js'), 'console.log(2)');
    assert.notEqual(gerarPwa({ dist, nome: 'SlynGym', base: '' }).versao, a);
  });

  test('falta de ícone no build é um erro claro (não um app que não instala)', () => {
    const dist = novaDist('semicone');
    rmSync(join(dist, 'icons/icon-512.png'));
    assert.throws(() => gerarPwa({ dist, nome: 'SlynGym', base: '' }), /icon-512/);
  });

  test('o service worker gerado é JavaScript válido e atende navegações com o index.html guardado', async () => {
    const sw = criarServiceWorker({ versao: 'v1', base: '/slyngym', arquivos: ['index.html', 'a.js'] });
    const ouvintes = {};
    const guardado = new Map([['/slyngym/index.html', 'INDEX']]);
    const contexto = {
      self: { addEventListener: (n, f) => { ouvintes[n] = f; }, location: { origin: 'https://x.github.io' }, skipWaiting() {}, clients: { claim() {} } },
      caches: { match: async (k) => guardado.get(typeof k === 'string' ? k : new URL(k.url).pathname), open: async () => ({ addAll: async () => {} }), keys: async () => [], delete: async () => true },
      URL, fetch: async () => { throw new Error('sem rede'); },
    };
    vm.runInNewContext(sw, contexto);
    assert.deepEqual(Object.keys(ouvintes).sort(), ['activate', 'fetch', 'install']);

    const responder = async (request) => {
      let resposta;
      ouvintes.fetch({ request, respondWith: (p) => { resposta = p; } });
      return resposta === undefined ? undefined : resposta;
    };
    // uma página qualquer do app: o index.html guardado, sem rede
    assert.equal(await responder({ method: 'GET', mode: 'navigate', url: 'https://x.github.io/slyngym/treinos/3' }), 'INDEX');
    // a API (outro endereço) e gravações ficam de fora
    assert.equal(await responder({ method: 'GET', mode: 'cors', url: 'https://api.onrender.com/api/treinos' }), undefined);
    assert.equal(await responder({ method: 'POST', mode: 'cors', url: 'https://x.github.io/slyngym/x' }), undefined);
  });

  test('listarArquivos devolve caminhos relativos com "/" e em ordem', () => {
    const dist = novaDist('lista');
    assert.deepEqual(listarArquivos(dist), ['404.html', '_expo/static/js/web/entry-abc.js', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'index.html']);
  });
});

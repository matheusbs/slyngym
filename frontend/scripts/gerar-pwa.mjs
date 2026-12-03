// Pós-build do site (roda depois de `expo export --platform web`): transforma a pasta dist/ num app instalável que abre sem conexão.
//   1. manifest.webmanifest: nome, ícones e modo "app" (sem barra do navegador) para "Adicionar à tela inicial"
//   2. sw.js: service worker que guarda o site todo (HTML, JS, fontes, imagens) na primeira visita
//   3. index.html (e 404.html, se existir): link do manifesto, ícone do iOS e o registro do service worker
// A API (outro endereço) não passa pelo service worker: os dados guardados vêm do cache de leituras do app (src/offline).
// Uso: node scripts/gerar-pwa.mjs [pasta=dist]   (o prefixo do endereço vem de app.json: expo.experiments.baseUrl)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const COR_DE_FUNDO = '#080C18';

// Todos os arquivos de uma pasta, como caminhos relativos com "/" (ordem fixa, para o resultado ser repetível)
export function listarArquivos(pasta, raiz = pasta) {
  return readdirSync(pasta, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? listarArquivos(join(pasta, e.name), raiz) : [relative(raiz, join(pasta, e.name)).split(sep).join('/')]))
    .sort();
}

// "/slyngym/" -> "/slyngym"; "" ou "/" -> ""
export const normalizarBase = (base = '') => `/${String(base).replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '');

export function criarManifesto({ nome, base = '' }) {
  return {
    name: nome,
    short_name: nome,
    description: 'Gerenciador de treinos de academia: funciona sem conexão e envia os treinos quando a rede volta.',
    lang: 'pt-BR',
    start_url: `${base}/`,
    scope: `${base}/`,
    display: 'standalone',
    background_color: COR_DE_FUNDO,
    theme_color: COR_DE_FUNDO,
    icons: [
      { src: `${base}/icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${base}/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${base}/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

// A versão muda quando qualquer arquivo muda (o navegador só troca o service worker se o sw.js mudar)
export const calcularVersao = (arquivos, lerArquivo) => {
  const h = createHash('sha256');
  for (const a of arquivos) h.update(a).update(lerArquivo(a));
  return h.digest('hex').slice(0, 12);
};

export function criarServiceWorker({ versao, base = '', arquivos }) {
  const urls = ['/', ...arquivos].map((a) => (a === '/' ? `${base}/` : `${base}/${a}`));
  return `// Gerado por scripts/gerar-pwa.mjs: não edite. Guarda o site no aparelho para abrir sem conexão.
const CACHE = 'slyngym-${versao}';
const INDEX = ${JSON.stringify(`${base}/index.html`)};
const ARQUIVOS = ${JSON.stringify(urls, null, 1)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('slyngym-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Mesmo endereço do site: o que foi guardado responde primeiro (abre na hora, com ou sem rede). Qualquer página do app
// (/treinar, /treinos/3...) é o mesmo index.html. Outros endereços (a API) nem passam por aqui.
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    e.respondWith(caches.match(INDEX).then((r) => r || fetch(request)));
    return;
  }
  e.respondWith(caches.match(request).then((r) => r || fetch(request)));
});
`;
}

// Acrescenta ao <head>: manifesto, cor da barra, ícone do iOS e o registro do service worker (uma vez só)
export function injetarNoHtml(html, base = '') {
  if (html.includes('rel="manifest"')) return html;
  const registro = `if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('${base}/sw.js', { scope: '${base}/' }).catch(function () {}); });`;
  const tags = [
    `<link rel="manifest" href="${base}/manifest.webmanifest">`,
    `<meta name="theme-color" content="${COR_DE_FUNDO}">`,
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="SlynGym">',
    `<link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png">`,
    `<script>${registro}</script>`,
  ].join('\n    ');
  if (!html.includes('</head>')) throw new Error('index.html sem </head>');
  return html.replace('</head>', `    ${tags}\n  </head>`);
}

export function gerarPwa({ dist, nome, base }) {
  const raiz = normalizarBase(base);
  const icones = ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
  for (const i of icones) if (!existsSync(join(dist, 'icons', i))) throw new Error(`Falta ${join(dist, 'icons', i)} (ficam em public/icons)`);

  writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(criarManifesto({ nome, base: raiz }), null, 2));
  for (const pagina of ['index.html', '404.html']) {
    const caminho = join(dist, pagina);
    if (existsSync(caminho)) writeFileSync(caminho, injetarNoHtml(readFileSync(caminho, 'utf8'), raiz));
  }
  // lista o que vai para o aparelho só depois de escrever o manifesto e alterar as páginas (o hash vale para os arquivos finais)
  const arquivos = listarArquivos(dist).filter((a) => a !== 'sw.js' && a !== '404.html');
  const versao = calcularVersao(arquivos, (a) => readFileSync(join(dist, a)));
  writeFileSync(join(dist, 'sw.js'), criarServiceWorker({ versao, base: raiz, arquivos }));
  return { versao, arquivos: arquivos.length };
}

// Execução direta: node scripts/gerar-pwa.mjs [pasta]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const dist = process.argv[2] ?? 'dist';
  if (!existsSync(dist) || !statSync(dist).isDirectory()) throw new Error(`Pasta ${dist} não existe: rode "npx expo export --platform web" antes`);
  const r = gerarPwa({ dist, nome: app.web?.name ?? app.name, base: app.experiments?.baseUrl ?? '' });
  console.log(`PWA gerado em ${dist}: ${r.arquivos} arquivos no cache (versão ${r.versao}), base "${normalizarBase(app.experiments?.baseUrl)}/"`);
}

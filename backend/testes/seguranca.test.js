import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

// fetch não deixa trocar o cabeçalho Host; o módulo http deixa
const comHost = (base, host) => new Promise((resolve, reject) => {
  const url = new URL(`${base}/api/perfil`);
  request({ hostname: url.hostname, port: url.port, path: url.pathname, headers: { Host: host } }, (res) => {
    res.resume();
    res.on('end', () => resolve(res.statusCode));
  }).on('error', reject).end();
});

describe('servidor local (configuração padrão)', () => {
  let api;
  before(async () => { api = await iniciarServidor(); });
  after(() => api.parar());

  test('atende o app web: origem permitida recebe o cabeçalho CORS e o preflight passa', async () => {
    const r = await api.get('/perfil', { Origin: 'http://localhost:8081' });
    assert.equal(r.status, 200);
    assert.equal(r.res.headers.get('access-control-allow-origin'), 'http://localhost:8081');
    const pre = await fetch(`${api.base}/api/perfil`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' },
    });
    assert.equal(pre.status, 204);
  });

  test('origem desconhecida não recebe permissão CORS (o navegador bloqueia a leitura)', async () => {
    const r = await api.get('/perfil', { Origin: 'http://site-malicioso.example' });
    assert.equal(r.res.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(`${api.base}/api/perfil`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://site-malicioso.example', 'Access-Control-Request-Method': 'DELETE' },
    });
    assert.equal(pre.headers.get('access-control-allow-origin'), null);
  });

  test('recusa Host que não seja local (proteção contra DNS rebinding)', async () => {
    assert.equal(await comHost(api.base, 'site-malicioso.example'), 403);
    assert.equal(await comHost(api.base, 'localhost'), 200);
    assert.equal(await comHost(api.base, `127.0.0.1:${new URL(api.base).port}`), 200);
  });

  test('não anuncia a tecnologia do servidor e envia cabeçalhos de segurança', async () => {
    const r = await api.get('/health');
    assert.equal(r.res.headers.get('x-powered-by'), null);
    assert.equal(r.res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.res.headers.get('strict-transport-security'));
  });

  test('respostas de erro não vazam detalhes internos', async () => {
    const r = await api.post('/exercicios', { nome: "x'; DROP TABLE exercicios; --", grupo_muscular: 'Teste' });
    assert.equal(r.status, 201);   // texto malicioso é só dado: vai como parâmetro
    assert.ok((await api.get('/exercicios')).corpo.length > 0);   // a tabela continua lá
    const erro = await api.get('/treinos/abc');
    assert.equal(erro.status, 404);
    assert.ok(!JSON.stringify(erro.corpo).match(/sqlite|SELECT|stack|node_modules/i));
  });
});

describe('servidor com API_TOKEN', () => {
  let api;
  before(async () => { api = await iniciarServidor({ API_TOKEN: 'segredo-de-teste' }); });
  after(() => api.parar());

  test('sem token ou com token errado responde 401 em qualquer rota da API', async () => {
    for (const caminho of ['/perfil', '/treinos', '/sessoes/treinar']) {
      assert.equal((await api.get(caminho)).status, 401, caminho);
    }
    assert.equal((await api.put('/perfil', { nome: 'Invasor' })).status, 401);
    assert.equal((await api.get('/perfil', { Authorization: 'Bearer errado' })).status, 401);
    assert.equal((await api.get('/perfil', { Authorization: 'Bearer segredo-de-teste-' })).status, 401);   // tamanho diferente
    assert.equal((await api.get('/perfil', { Authorization: 'segredo-de-teste' })).status, 401);            // sem "Bearer" (valor cru não passa)
  });

  test('com o token certo a API funciona normalmente', async () => {
    const auth = { Authorization: 'Bearer segredo-de-teste' };
    assert.equal((await api.get('/perfil', auth)).status, 200);
    assert.equal((await api.put('/perfil', { nome: 'Dono' }, auth)).status, 200);
    assert.equal((await api.get('/perfil', auth)).corpo.nome, 'Dono');
  });

  test('o health check continua aberto e o preflight de CORS não exige token', async () => {
    assert.equal((await api.get('/health')).status, 200);
    const pre = await fetch(`${api.base}/api/perfil`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' },
    });
    assert.equal(pre.status, 204);
  });
});

describe('servidor com CORS_ORIGIN personalizado', () => {
  let api;
  before(async () => { api = await iniciarServidor({ CORS_ORIGIN: 'http://meu-app.test, http://outro.test' }); });
  after(() => api.parar());

  test('aceita só as origens listadas (e não mais a padrão)', async () => {
    assert.equal((await api.get('/health', { Origin: 'http://outro.test' })).res.headers.get('access-control-allow-origin'), 'http://outro.test');
    assert.equal((await api.get('/health', { Origin: 'http://localhost:8081' })).res.headers.get('access-control-allow-origin'), null);
  });
});

describe('limite de requisições', () => {
  let api;
  before(async () => { api = await iniciarServidor({ RATE_LIMIT_MAX: '5' }); });
  after(() => api.parar());

  test('passado o limite por minuto a API responde 429 sem derrubar o servidor', async () => {
    const status = [];
    for (let i = 0; i < 7; i++) status.push((await api.get('/perfil')).status);
    assert.deepEqual(status.slice(0, 5), [200, 200, 200, 200, 200]);
    assert.deepEqual(status.slice(5), [429, 429]);
    const r = await api.get('/perfil');
    assert.match(r.corpo.erro, /Muitas requisições/);
  });

  test('tentar adivinhar o token também é limitado', async () => {
    const outro = await iniciarServidor({ RATE_LIMIT_MAX: '3', API_TOKEN: 'segredo' });
    try {
      const status = [];
      for (let i = 0; i < 5; i++) status.push((await outro.get('/perfil', { Authorization: `Bearer chute${i}` })).status);
      assert.deepEqual(status, [401, 401, 401, 429, 429]);
    } finally { await outro.parar(); }
  });
});

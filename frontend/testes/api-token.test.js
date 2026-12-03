import assert from 'node:assert/strict';
import { test } from 'node:test';

// Arquivo à parte: o token é lido quando o módulo é carregado
process.env.EXPO_PUBLIC_API_TOKEN = 'segredo-de-teste';
process.env.EXPO_PUBLIC_API_URL = 'http://192.168.0.10:3001/api';
const { api } = await import('../src/api.js');

test('com token configurado, toda chamada leva Authorization: Bearer e usa a URL configurada', async () => {
  const original = globalThis.fetch;
  let enviado;
  globalThis.fetch = async (url, opcoes) => { enviado = { url, ...opcoes }; return { status: 200, ok: true, json: async () => ({}) }; };
  try {
    await api.perfil();
    assert.equal(enviado.url, 'http://192.168.0.10:3001/api/perfil');
    assert.equal(enviado.headers.Authorization, 'Bearer segredo-de-teste');
  } finally { globalThis.fetch = original; }
});

// Apoio dos testes de API: sobe o servidor de verdade num processo à parte, com um banco temporário
// novo (cada arquivo de teste começa do zero) e numa porta livre. Os testes falam com ele por HTTP,
// como o app faz; nada do código do servidor é substituído por mock.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));

const portaLivre = () => new Promise((resolve, reject) => {
  const s = createServer();
  s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

export async function iniciarServidor(env = {}) {
  const pasta = mkdtempSync(join(tmpdir(), 'slyngym-'));
  const porta = await portaLivre();
  const filho = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SERVER], {
    env: { ...process.env, PORT: String(porta), DB_PATH: join(pasta, 'teste.db'), RATE_LIMIT_MAX: '100000', ...env },
    stdio: 'ignore',
  });
  const base = `http://localhost:${porta}`;
  for (let i = 0; i < 100; i++) {   // espera a API responder (até ~10 s)
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 100));
  }

  // Chamada JSON: devolve { status, corpo } (corpo = null quando não há JSON, ex.: 204)
  async function chamar(metodo, caminho, corpo, cabecalhos = {}) {
    const res = await fetch(`${base}/api${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...cabecalhos },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: res.status, corpo: await res.json().catch(() => null), res };
  }

  return {
    base,
    chamar,
    get: (c, h) => chamar('GET', c, undefined, h),
    post: (c, b = {}, h) => chamar('POST', c, b, h),
    put: (c, b = {}, h) => chamar('PUT', c, b, h),
    del: (c, h) => chamar('DELETE', c, undefined, h),
    async parar() {
      filho.kill();
      await new Promise((r) => setTimeout(r, 200));
      rmSync(pasta, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

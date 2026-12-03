// Ponto de entrada da API: configura o Express e registra as rotas de cada recurso.
import { timingSafeEqual } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import './db.js';
import { ErroHttp } from './erros.js';
import perfil from './routes/perfil.js';
import tiposTreino from './routes/tiposTreino.js';
import exercicios from './routes/exercicios.js';
import treinos from './routes/treinos.js';
import treinoExercicios from './routes/treinoExercicios.js';
import sessoes from './routes/sessoes.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Segurança: por padrão a API só atende o próprio computador. Para testar no celular, rode com
// HOST=0.0.0.0 e defina API_TOKEN (o app envia o mesmo valor em EXPO_PUBLIC_API_TOKEN).
const HOST = process.env.HOST || '127.0.0.1';
const LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
const API_TOKEN = process.env.API_TOKEN || '';
// Só o app web (e as origens listadas em CORS_ORIGIN, separadas por vírgula) pode chamar a API de um navegador
const ORIGENS = (process.env.CORS_ORIGIN || 'http://localhost:8081,http://127.0.0.1:8081').split(',').map((o) => o.trim());

// Atrás de um proxy reverso (Caddy, Nginx...), TRUST_PROXY=1 faz o limite de requisições enxergar o IP real do cliente
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use(helmet());        // cabeçalhos de segurança padrão (e remove o X-Powered-By)
app.use(cors({ origin: ORIGENS }));   // o frontend roda em outra porta: libera só a origem dele

// Escutando só em loopback, recusa Host estranho (DNS rebinding: site malicioso apontando seu domínio para 127.0.0.1)
if (LOCAL) {
  app.use((req, res, next) => {
    const host = (req.headers.host ?? '').replace(/:\d+$/, '');
    if (['localhost', '127.0.0.1', '[::1]'].includes(host)) return next();
    res.status(403).json({ erro: 'Host não permitido' });
  });
}

// Limite de requisições por IP (RATE_LIMIT_MAX por minuto): trava força bruta no token e abuso da API
app.use('/api', rateLimit({
  windowMs: 60_000,
  limit: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health',   // verificação de saúde (monitoramento) não gasta a cota
  message: { erro: 'Muitas requisições: aguarde um instante' },
}));

// Com API_TOKEN definido, toda rota (menos /api/health) exige "Authorization: Bearer <token>"
if (API_TOKEN) {
  const esperado = Buffer.from(API_TOKEN);
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    const cabecalho = req.headers.authorization ?? '';
    const enviado = Buffer.from(cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '');
    if (enviado.length === esperado.length && timingSafeEqual(enviado, esperado)) return next();
    res.status(401).json({ erro: 'Não autorizado' });
  });
}
app.use(express.json());  // converte o corpo JSON das requisições em req.body
// No Express 5, req.body fica undefined quando a requisição não traz corpo: garante um objeto vazio,
// para as rotas responderem 400 (campo obrigatório) em vez de estourar um 500
app.use((req, res, next) => { req.body ??= {}; next(); });

// Log de cada requisição: ótimo para mostrar a integração acontecendo durante a aula
app.use((req, res, next) => {
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode}`));
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/perfil', perfil);
app.use('/api/tipos-treino', tiposTreino);
app.use('/api/exercicios', exercicios);
app.use('/api/treinos', treinos);
app.use('/api/treino-exercicios', treinoExercicios);
app.use('/api/sessoes', sessoes);

// Rota inexistente: responde em JSON, como o resto da API (em vez da página HTML padrão do Express)
app.use((req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

// Tratamento central de erros (ex.: nome duplicado, registro em uso)
app.use((err, req, res, next) => {
  // Erros "esperados" lançados pelas rotas (validação, não encontrado, conflito)
  if (err instanceof ErroHttp) return res.status(err.status).json({ erro: err.message });
  // Erros do próprio Express (ex.: JSON malformado) já trazem o status 4xx correto
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ erro: err.type === 'entity.parse.failed' ? 'JSON inválido no corpo da requisição' : 'Requisição inválida' });
  }
  const msg = String(err.message);
  if (msg.includes('UNIQUE')) return res.status(409).json({ erro: 'Já existe um registro com esse nome' });
  if (msg.includes('FOREIGN KEY')) {
    return res.status(409).json({ erro: 'Registro em uso por outro cadastro (ou referência inexistente)' });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno no servidor' });
});

app.listen(PORT, HOST, () => console.log(`API rodando em http://${HOST}:${PORT}${API_TOKEN ? ' (com token)' : ''}`));

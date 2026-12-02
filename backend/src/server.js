// Ponto de entrada da API: configura o Express e registra as rotas de cada recurso.
import express from 'express';
import cors from 'cors';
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

app.use(cors());          // permite que o frontend (outra origem/porta) chame a API
app.use(express.json());  // converte o corpo JSON das requisições em req.body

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

app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));

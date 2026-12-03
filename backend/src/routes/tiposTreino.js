import { Router } from 'express';
import { db } from '../db.js';
import { ErroHttp } from '../erros.js';
import { texto } from '../validacao.js';

const router = Router();

// Divisões: lista separada por vírgula (ex.: "A,B,C"), até 10 itens de até 10 caracteres, sem repetir
function divisoesDe(valor) {
  const bruto = texto(valor, 'divisoes') ?? 'A';
  const itens = bruto.split(',').map((d) => d.trim()).filter(Boolean);
  if (!itens.length || itens.length > 10 || itens.some((d) => d.length > 10) || new Set(itens).size !== itens.length) {
    throw new ErroHttp(400, 'Divisões: informe de 1 a 10 itens diferentes, com até 10 caracteres cada, separados por vírgula');
  }
  return itens.join(',');
}

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM tipos_treino ORDER BY id').all());
});

router.post('/', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const descricao = texto(req.body.descricao, 'descricao');
  const divisoes = divisoesDe(req.body.divisoes);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO tipos_treino (nome, descricao, divisoes) VALUES (?, ?, ?)')
    .run(nome, descricao, divisoes);
  res.status(201).json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const descricao = texto(req.body.descricao, 'descricao');
  const divisoes = divisoesDe(req.body.divisoes);
  const { changes } = db
    .prepare('UPDATE tipos_treino SET nome = ?, descricao = ?, divisoes = ? WHERE id = ?')
    .run(nome, descricao, divisoes, req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  res.json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM tipos_treino WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  res.status(204).end();
});

export default router;

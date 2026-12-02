import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM tipos_treino ORDER BY id').all());
});

router.post('/', (req, res) => {
  const { nome, descricao, divisoes } = req.body;
  if (!nome?.trim()) return res.status(400).json({ erro: 'Nome é obrigatório' });
  const { lastInsertRowid } = db
    .prepare('INSERT INTO tipos_treino (nome, descricao, divisoes) VALUES (?, ?, ?)')
    .run(nome.trim(), descricao ?? null, divisoes?.trim() || 'A');
  res.status(201).json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const { nome, descricao, divisoes } = req.body;
  if (!nome?.trim()) return res.status(400).json({ erro: 'Nome é obrigatório' });
  const { changes } = db
    .prepare('UPDATE tipos_treino SET nome = ?, descricao = ?, divisoes = ? WHERE id = ?')
    .run(nome.trim(), descricao ?? null, divisoes || 'A', req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  res.json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM tipos_treino WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  res.status(204).end();
});

export default router;

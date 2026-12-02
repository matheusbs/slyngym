import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// GET /api/exercicios?grupo=Peito -> filtro opcional por query string
router.get('/', (req, res) => {
  const { grupo } = req.query;
  if (grupo) {
    return res.json(db.prepare('SELECT * FROM exercicios WHERE grupo_muscular = ? ORDER BY nome').all(grupo));
  }
  res.json(db.prepare('SELECT * FROM exercicios ORDER BY grupo_muscular, nome').all());
});

router.post('/', (req, res) => {
  const { nome, grupo_muscular } = req.body;
  if (!nome?.trim() || !grupo_muscular?.trim()) {
    return res.status(400).json({ erro: 'Nome e grupo muscular são obrigatórios' });
  }
  const { lastInsertRowid } = db
    .prepare('INSERT INTO exercicios (nome, grupo_muscular) VALUES (?, ?)')
    .run(nome.trim(), grupo_muscular.trim());
  res.status(201).json(db.prepare('SELECT * FROM exercicios WHERE id = ?').get(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const { nome, grupo_muscular } = req.body;
  if (!nome?.trim() || !grupo_muscular?.trim()) {
    return res.status(400).json({ erro: 'Nome e grupo muscular são obrigatórios' });
  }
  const { changes } = db
    .prepare('UPDATE exercicios SET nome = ?, grupo_muscular = ? WHERE id = ?')
    .run(nome.trim(), grupo_muscular.trim(), req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Exercício não encontrado' });
  res.json(db.prepare('SELECT * FROM exercicios WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM exercicios WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Exercício não encontrado' });
  res.status(204).end();
});

export default router;

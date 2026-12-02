import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// GET /api/perfil -> dados do usuário
router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM perfil WHERE id = 1').get() ?? null);
});

// PUT /api/perfil -> cria ou atualiza o perfil
router.put('/', (req, res) => {
  const { nome, idade, peso_kg, altura_cm, objetivo } = req.body;
  if (!nome?.trim()) return res.status(400).json({ erro: 'Nome é obrigatório' });

  db.prepare(`
    INSERT INTO perfil (id, nome, idade, peso_kg, altura_cm, objetivo)
    VALUES (1, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nome = excluded.nome, idade = excluded.idade, peso_kg = excluded.peso_kg,
      altura_cm = excluded.altura_cm, objetivo = excluded.objetivo
  `).run(nome.trim(), idade ?? null, peso_kg ?? null, altura_cm ?? null, objetivo ?? null);

  res.json(db.prepare('SELECT * FROM perfil WHERE id = 1').get());
});

export default router;

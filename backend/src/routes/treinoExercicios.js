// Rotas de um exercício dentro de um treino: séries/repetições e anotações de carga
import { Router } from 'express';
import { db } from '../db.js';
import { ErroHttp } from '../erros.js';
import { ITEM_TREINO } from '../queries.js';
import { dataPassada, inteiro, LIMITES, limiteDe, numeroDe, texto } from '../validacao.js';

const router = Router();

// Atualização parcial: só os campos enviados mudam (o app manda apenas o que o usuário ajustou)
const CAMPOS = {
  series:                 LIMITES.series,
  repeticoes:             LIMITES.repeticoes,
  descanso_series_seg:    { rotulo: 'Descanso entre séries', min: 0, max: 600 },
  descanso_exercicio_seg: { rotulo: 'Descanso entre exercícios', min: 0, max: 900 },
};

router.put('/:id', (req, res) => {
  const enviados = Object.keys(CAMPOS).filter((c) => req.body[c] !== undefined);
  if (enviados.length === 0) return res.status(400).json({ erro: 'Nada para atualizar' });
  // Tudo é número inteiro (nada de faixas como "8-12" ou texto como "30s")
  const valores = enviados.map((c) => inteiro(req.body[c], CAMPOS[c].rotulo, CAMPOS[c].min, CAMPOS[c].max));
  const { changes } = db
    .prepare(`UPDATE treino_exercicios SET ${enviados.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND ativo = 1`)
    .run(...valores, req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Item não encontrado' });
  res.json(db.prepare(ITEM_TREINO).get(req.params.id));
});

// Remover do treino é exclusão lógica (ativo = 0): as séries e cargas já registradas continuam no histórico
router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('UPDATE treino_exercicios SET ativo = 0 WHERE id = ? AND ativo = 1').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Item não encontrado' });
  res.status(204).end();
});

// GET /api/treino-exercicios/:id/cargas -> histórico de cargas (mais recente primeiro)
// Só os mais recentes (?limite=, padrão 50, máximo 200): a lista cresce a cada ajuste de carga
router.get('/:id/cargas', (req, res) => {
  const limite = limiteDe(req.query.limite, 50, 200);
  res.json(db.prepare(`
    SELECT * FROM registros_carga
    WHERE treino_exercicio_id = ?
    ORDER BY data DESC, id DESC
    LIMIT ?
  `).all(req.params.id, limite));
});

// POST /api/treino-exercicios/:id/cargas -> anota a carga de hoje (ou de uma data enviada)
router.post('/:id/cargas', (req, res) => {
  if (!db.prepare('SELECT 1 FROM treino_exercicios WHERE id = ? AND ativo = 1').get(req.params.id)) {
    throw new ErroHttp(404, 'Item não encontrado');
  }
  const data = req.body.data == null || req.body.data === '' ? null : dataPassada(req.body.data, 'Data');
  const carga = numeroDe(req.body.carga_kg, 'carga');
  if (carga === null) return res.status(400).json({ erro: 'Carga é obrigatória' });
  const observacao = texto(req.body.observacao, 'observacao');
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO registros_carga (treino_exercicio_id, data, carga_kg, observacao)
    VALUES (?, COALESCE(?, date('now', 'localtime')), ?, ?)
  `).run(req.params.id, data, carga, observacao);
  res.status(201).json(db.prepare('SELECT * FROM registros_carga WHERE id = ?').get(lastInsertRowid));
});

// DELETE /api/treino-exercicios/cargas/:cargaId -> apaga uma anotação
router.delete('/cargas/:cargaId', (req, res) => {
  const { changes } = db.prepare('DELETE FROM registros_carga WHERE id = ?').run(req.params.cargaId);
  if (!changes) return res.status(404).json({ erro: 'Registro não encontrado' });
  res.status(204).end();
});

export default router;

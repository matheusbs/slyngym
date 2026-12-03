import { Router } from 'express';
import { db } from '../db.js';
import { progressaoDoExercicio } from '../servicos/progressao.js';
import { ErroHttp } from '../erros.js';
import { exigirExistente, texto } from '../validacao.js';

const router = Router();

const buscar = (id) => db.prepare('SELECT * FROM exercicios WHERE id = ?').get(id);

// GET /api/exercicios?grupo=Peito -> filtro opcional por query string (exercícios arquivados não aparecem)
router.get('/', (req, res) => {
  const { grupo } = req.query;
  if (grupo) {
    return res.json(db.prepare('SELECT * FROM exercicios WHERE ativo = 1 AND grupo_muscular = ? ORDER BY nome').all(grupo));
  }
  res.json(db.prepare('SELECT * FROM exercicios WHERE ativo = 1 ORDER BY grupo_muscular, nome').all());
});

// GET /api/exercicios/:id/progressao -> evolução da carga por dia (pontos) + resumo (início, atual, recorde, 1RM)
router.get('/:id/progressao', (req, res) => {
  exigirExistente('exercicios', req.params.id, 404, 'Exercício não encontrado');
  res.json(progressaoDoExercicio(req.params.id));
});

router.post('/', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const grupo_muscular = texto(req.body.grupo_muscular, 'grupo', true);
  // Mesmo nome de um exercício arquivado: traz o antigo de volta (com o histórico dele) em vez de recusar
  const arquivado = db.prepare('SELECT id FROM exercicios WHERE nome = ? AND ativo = 0').get(nome);
  if (arquivado) {
    db.prepare('UPDATE exercicios SET ativo = 1, grupo_muscular = ? WHERE id = ?').run(grupo_muscular, arquivado.id);
    return res.status(201).json(buscar(arquivado.id));
  }
  const { lastInsertRowid } = db
    .prepare('INSERT INTO exercicios (nome, grupo_muscular) VALUES (?, ?)')
    .run(nome, grupo_muscular);
  res.status(201).json(buscar(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const grupo_muscular = texto(req.body.grupo_muscular, 'grupo', true);
  const { changes } = db
    .prepare('UPDATE exercicios SET nome = ?, grupo_muscular = ? WHERE id = ? AND ativo = 1')
    .run(nome, grupo_muscular, req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Exercício não encontrado' });
  res.json(buscar(req.params.id));
});

// DELETE: exercício em algum treino ativo -> 409. Com histórico (treinos antigos, cargas) é só arquivado
// (exclusão lógica: some do catálogo, mas séries e cargas passadas continuam); sem histórico, apaga de vez.
router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT 1 FROM exercicios WHERE id = ? AND ativo = 1').get(req.params.id)) {
    throw new ErroHttp(404, 'Exercício não encontrado');
  }
  const { n: emUso } = db.prepare('SELECT COUNT(*) AS n FROM treino_exercicios WHERE exercicio_id = ? AND ativo = 1').get(req.params.id);
  if (emUso) throw new ErroHttp(409, 'Este exercício está em um treino: remova-o do treino antes de excluir');
  const historico = db.prepare('SELECT 1 FROM treino_exercicios WHERE exercicio_id = ?').get(req.params.id);
  if (historico) db.prepare('UPDATE exercicios SET ativo = 0 WHERE id = ?').run(req.params.id);
  else db.prepare('DELETE FROM exercicios WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

export default router;

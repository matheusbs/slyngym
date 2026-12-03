import { Router } from 'express';
import { db } from '../db.js';
import { TREINOS } from '../queries.js';
import { exigirExistente, inteiroDe, texto } from '../validacao.js';

const router = Router();

const exigirTipo = (id) => exigirExistente('tipos_treino', id, 400, 'Tipo de treino inexistente');

// Lista de treinos com o nome do tipo e a quantidade de exercícios (JOIN + subconsulta)
router.get('/', (req, res) => {
  res.json(db.prepare(TREINOS).all());
});

// Detalhe do treino: dados + exercícios (com a última carga anotada)
router.get('/:id', (req, res) => {
  const treino = db.prepare(`
    SELECT t.*, tt.nome AS tipo_nome FROM treinos t
    JOIN tipos_treino tt ON tt.id = t.tipo_id
    WHERE t.id = ?
  `).get(req.params.id);
  if (!treino) return res.status(404).json({ erro: 'Treino não encontrado' });

  treino.exercicios = db.prepare(`
    SELECT te.id, te.series, CAST(te.repeticoes AS INTEGER) AS repeticoes, te.ordem,
           te.descanso_series_seg, te.descanso_exercicio_seg,
           e.id AS exercicio_id, e.nome, e.grupo_muscular,
           (SELECT r.carga_kg FROM registros_carga r
             WHERE r.treino_exercicio_id = te.id
             ORDER BY r.data DESC, r.id DESC LIMIT 1) AS ultima_carga
    FROM treino_exercicios te
    JOIN exercicios e ON e.id = te.exercicio_id
    WHERE te.treino_id = ?
    ORDER BY te.ordem, te.id
  `).all(req.params.id);

  // Duração média dos treinos já concluídos (ignora registros absurdos: menos de 1 min ou mais de 6 h)
  const media = db.prepare(`
    SELECT COUNT(*) AS n, AVG(min) AS media FROM (
      SELECT (julianday(finalizado_em) - julianday(iniciado_em)) * 1440 AS min
      FROM sessoes_treino WHERE treino_id = ? AND finalizado_em IS NOT NULL
    ) WHERE min >= 1 AND min <= 360
  `).get(req.params.id);
  treino.duracao_media_min = media.n ? Math.round(media.media) : null;
  treino.sessoes_concluidas = media.n;
  // Estimativa pelo plano, quando ainda não há treino concluído: ~45 s por série + descansos
  const segundos = treino.exercicios.reduce(
    (t, e) => t + e.series * (45 + e.descanso_series_seg) + e.descanso_exercicio_seg, 0);
  treino.duracao_estimada_min = Math.max(1, Math.round(segundos / 60));

  res.json(treino);
});

router.post('/', (req, res) => {
  const { tipo_id } = req.body;
  const nome = texto(req.body.nome, 'nome', true);
  if (!tipo_id) return res.status(400).json({ erro: 'Nome e tipo são obrigatórios' });
  const divisao = texto(req.body.divisao, 'divisoes');
  exigirTipo(tipo_id);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO treinos (nome, tipo_id, divisao) VALUES (?, ?, ?)')
    .run(nome, tipo_id, divisao);
  res.status(201).json(db.prepare('SELECT * FROM treinos WHERE id = ?').get(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const { tipo_id } = req.body;
  const nome = texto(req.body.nome, 'nome', true);
  if (!tipo_id) return res.status(400).json({ erro: 'Nome e tipo são obrigatórios' });
  const divisao = texto(req.body.divisao, 'divisoes');
  exigirTipo(tipo_id);
  const { changes } = db
    .prepare('UPDATE treinos SET nome = ?, tipo_id = ?, divisao = ? WHERE id = ?')
    .run(nome, tipo_id, divisao, req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.json(db.prepare('SELECT * FROM treinos WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM treinos WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.status(204).end();
});

// POST /api/treinos/:id/exercicios -> adiciona um exercício ao treino
router.post('/:id/exercicios', (req, res) => {
  const { exercicio_id } = req.body;
  if (!exercicio_id) return res.status(400).json({ erro: 'exercicio_id é obrigatório' });
  exigirExistente('treinos', req.params.id, 404, 'Treino não encontrado');
  exigirExistente('exercicios', exercicio_id, 400, 'Exercício inexistente');
  const series = inteiroDe(req.body.series ?? 3, 'series');
  const repeticoes = inteiroDe(req.body.repeticoes ?? 10, 'repeticoes');
  const { proxima } = db
    .prepare('SELECT COALESCE(MAX(ordem), -1) + 1 AS proxima FROM treino_exercicios WHERE treino_id = ?')
    .get(req.params.id);
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO treino_exercicios (treino_id, exercicio_id, series, repeticoes, ordem)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.params.id, exercicio_id, series, repeticoes, proxima);
  res.status(201).json(db.prepare('SELECT *, CAST(repeticoes AS INTEGER) AS repeticoes FROM treino_exercicios WHERE id = ?').get(lastInsertRowid));
});

export default router;

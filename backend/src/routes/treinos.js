import { Router } from 'express';
import { db, transacao } from '../db.js';
import { ErroHttp } from '../erros.js';
import { ITEM_TREINO, TREINOS } from '../queries.js';
import { exigirExistente, inteiroDe, separarDivisoes, texto } from '../validacao.js';

const router = Router();

const exigirTipo = (id) => exigirExistente('tipos_treino', id, 400, 'Tipo de treino inexistente');

// A divisão (sessão A, B, C...) é obrigatória, precisa existir no tipo escolhido e cada divisão do tipo
// tem um só treino: a quantidade de treinos de um tipo é a quantidade de divisões dele.
function validarDivisao(tipoId, divisao, ignorarId = 0, emSequencia = false) {
  const { divisoes } = db.prepare('SELECT divisoes FROM tipos_treino WHERE id = ?').get(tipoId);
  const validas = separarDivisoes(divisoes);
  if (!divisao) throw new ErroHttp(400, `Escolha a divisão do treino (${validas.join(', ')})`);
  if (!validas.includes(divisao)) throw new ErroHttp(400, `Divisão "${divisao}" não existe neste tipo (use ${validas.join(', ')})`);
  const usada = db.prepare('SELECT nome FROM treinos WHERE tipo_id = ? AND divisao = ? AND id <> ?').get(tipoId, divisao, ignorarId);
  if (usada) throw new ErroHttp(409, `A divisão ${divisao} deste tipo já tem um treino: "${usada.nome}"`);
  if (emSequencia) {   // treino novo: as sessões se cadastram em ordem (A, depois B, depois C...)
    const ocupadas = new Set(db.prepare('SELECT divisao FROM treinos WHERE tipo_id = ?').all(tipoId).map((r) => r.divisao));
    const proxima = validas.find((d) => !ocupadas.has(d));
    if (divisao !== proxima) throw new ErroHttp(409, `Cadastre as sessões em ordem: a próxima do tipo é a ${proxima}`);
  }
}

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
    WHERE te.treino_id = ? AND te.ativo = 1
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
  const tipo = db.prepare('SELECT nome, ativo FROM tipos_treino WHERE id = ?').get(tipo_id);
  if (!tipo.ativo) throw new ErroHttp(409, `Só o tipo ativo recebe treinos novos: ative "${tipo.nome}" antes`);
  validarDivisao(tipo_id, divisao, 0, true);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO treinos (nome, tipo_id, divisao) VALUES (?, ?, ?)')
    .run(nome, tipo_id, divisao);
  res.status(201).json(db.prepare('SELECT * FROM treinos WHERE id = ?').get(lastInsertRowid));
});

// Edita o treino. Tipo e divisão são opcionais: sem eles o treino só é renomeado e fica onde está.
router.put('/:id', (req, res) => {
  const atual = db.prepare('SELECT tipo_id, divisao FROM treinos WHERE id = ?').get(req.params.id);
  if (!atual) return res.status(404).json({ erro: 'Treino não encontrado' });
  const nome = texto(req.body.nome, 'nome', true);
  const tipo_id = req.body.tipo_id ?? atual.tipo_id;
  const divisao = req.body.divisao === undefined ? atual.divisao : texto(req.body.divisao, 'divisoes');
  exigirTipo(tipo_id);
  validarDivisao(tipo_id, divisao, Number(req.params.id));
  db.prepare('UPDATE treinos SET nome = ?, tipo_id = ?, divisao = ? WHERE id = ?').run(nome, tipo_id, divisao, req.params.id);
  res.json(db.prepare('SELECT * FROM treinos WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  // Excluir apagaria em cascata a sessão em andamento: peça para concluir ou cancelar antes
  const emAndamento = db.prepare('SELECT 1 FROM sessoes_treino WHERE treino_id = ? AND finalizado_em IS NULL').get(req.params.id);
  if (emAndamento) throw new ErroHttp(409, 'Há um treino em andamento: conclua ou cancele antes de excluir');
  const { changes } = db.prepare('DELETE FROM treinos WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Treino não encontrado' });
  res.status(204).end();
});

// POST /api/treinos/:id/exercicios -> adiciona um exercício ao treino
router.post('/:id/exercicios', (req, res) => {
  const { exercicio_id } = req.body;
  if (!exercicio_id) return res.status(400).json({ erro: 'exercicio_id é obrigatório' });
  exigirExistente('treinos', req.params.id, 404, 'Treino não encontrado');
  if (!db.prepare('SELECT 1 FROM exercicios WHERE id = ? AND ativo = 1').get(exercicio_id)) {
    throw new ErroHttp(400, 'Exercício inexistente');
  }
  const series = inteiroDe(req.body.series ?? 3, 'series');
  const repeticoes = inteiroDe(req.body.repeticoes ?? 10, 'repeticoes');
  const { proxima } = db
    .prepare('SELECT COALESCE(MAX(ordem), -1) + 1 AS proxima FROM treino_exercicios WHERE treino_id = ?')
    .get(req.params.id);
  // Exercício que já foi removido deste treino volta com o mesmo registro: o histórico de cargas continua ligado a ele
  const removido = db.prepare('SELECT id FROM treino_exercicios WHERE treino_id = ? AND exercicio_id = ? AND ativo = 0 ORDER BY id DESC').get(req.params.id, exercicio_id);
  if (removido) {
    db.prepare('UPDATE treino_exercicios SET ativo = 1, series = ?, repeticoes = ?, ordem = ? WHERE id = ?').run(series, repeticoes, proxima, removido.id);
    return res.status(201).json(db.prepare(ITEM_TREINO).get(removido.id));
  }
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO treino_exercicios (treino_id, exercicio_id, series, repeticoes, ordem)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.params.id, exercicio_id, series, repeticoes, proxima);
  res.status(201).json(db.prepare(ITEM_TREINO).get(lastInsertRowid));
});

// PUT /api/treinos/:id/ordem { ids: [itemId, ...] } -> nova ordem dos exercícios (a lista precisa ter todos, sem repetir)
router.put('/:id/ordem', (req, res) => {
  exigirExistente('treinos', req.params.id, 404, 'Treino não encontrado');
  const atuais = db.prepare('SELECT id FROM treino_exercicios WHERE treino_id = ? AND ativo = 1').all(req.params.id).map((r) => r.id);
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number) : null;
  if (!ids || ids.length !== atuais.length || new Set(ids).size !== ids.length || !ids.every((id) => atuais.includes(id))) {
    throw new ErroHttp(400, 'A lista de ids deve conter exatamente os exercícios do treino, sem repetir');
  }
  const gravar = db.prepare('UPDATE treino_exercicios SET ordem = ? WHERE id = ?');
  transacao(() => ids.forEach((id, i) => gravar.run(i, id)));
  res.status(204).end();
});

export default router;

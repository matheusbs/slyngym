// Sessões de treino: cada vez que o aluno inicia e conclui um treino. É o histórico que permite
// ao sistema recomendar "o treino do dia" (o próximo depois do último que foi concluído).
// As regras de negócio ficam em ../servicos/sessoes.js; aqui só a tradução HTTP.
import { Router } from 'express';
import { db, transacao } from '../db.js';
import { ErroHttp } from '../erros.js';
import { SERIES, SERIES_COM_NOME, SESSAO, TREINOS } from '../queries.js';
import { estatisticasDoHistorico } from '../servicos/estatisticas.js';
import { importarSessao, recomendar, registrarSerie } from '../servicos/sessoes.js';
import { exigirExistente, limiteDe } from '../validacao.js';

const router = Router();

const buscarSessao = (id) => db.prepare(`${SESSAO} WHERE s.id = ?`).get(id);
const emAndamento = () => db.prepare(`${SESSAO} WHERE s.finalizado_em IS NULL ORDER BY s.id DESC LIMIT 1`).get() ?? null;

// GET /api/sessoes/andamento -> só o treino em andamento (ou null): leve, usado ao abrir o app
router.get('/andamento', (req, res) => {
  res.json(emAndamento());
});

// GET /api/sessoes/treinar -> tudo que a tela "Treinar" precisa numa chamada só
router.get('/treinar', (req, res) => {
  // Só os treinos do tipo ativo entram na recomendação e na lista da tela Treinar
  const ativo = db.prepare('SELECT id, nome FROM tipos_treino WHERE ativo = 1').get() ?? null;
  const treinos = db.prepare(TREINOS).all().filter((t) => t.tipo_id === ativo?.id);
  const historico = db.prepare(`${SESSAO} WHERE s.finalizado_em IS NOT NULL ORDER BY s.finalizado_em DESC, s.id DESC LIMIT 20`).all();
  const ultimo = historico[0] ?? null;   // o mais recente do histórico é o último concluído
  const rec = recomendar(treinos, ultimo);
  res.json({
    recomendado: rec?.treino ?? null,
    motivo: rec?.motivo ?? null,
    ultimo,
    emAndamento: emAndamento(),
    historico,
    treinos,
    tipoAtivo: ativo,
  });
});

// GET /api/sessoes/historico?limite=10 -> treinos concluídos (mais recente primeiro), com a duração
// em segundos e o total de séries executadas. Vem antes de '/:id' para não ser confundido com um id.
router.get('/historico', (req, res) => {
  const limite = limiteDe(req.query.limite, 10, 100);
  res.json(db.prepare(`
    SELECT s.id, s.treino_id, t.nome AS treino_nome, t.divisao, s.iniciado_em, s.finalizado_em,
           CAST(ROUND((julianday(s.finalizado_em) - julianday(s.iniciado_em)) * 86400) AS INTEGER) AS duracao_seg,
           (SELECT COUNT(*) FROM series_executadas se WHERE se.sessao_id = s.id) AS series_feitas
    FROM sessoes_treino s
    JOIN treinos t ON t.id = s.treino_id
    WHERE s.finalizado_em IS NOT NULL
    ORDER BY s.finalizado_em DESC, s.id DESC
    LIMIT ?
  `).all(limite));
});

// GET /api/sessoes/estatisticas?semanas=8 -> treinos por semana, tempo médio e volume total do período
router.get('/estatisticas', (req, res) => {
  res.json(estatisticasDoHistorico(limiteDe(req.query.semanas, 8, 52)));
});

// POST /api/sessoes/importar { origem_id, treino_id, iniciado_em, finalizado_em, series: [...] }
// Recebe um treino concluído sem conexão. Idempotente: 201 na primeira vez, 200 se o origem_id já foi importado.
router.post('/importar', (req, res) => {
  const r = importarSessao(req.body ?? {});
  res.status(r.criada ? 201 : 200).json({ ...buscarSessao(r.id), descartadas: r.descartadas });
});

// GET /api/sessoes/:id -> a sessão com as séries já executadas, também agrupadas por exercício
// (nome, séries com carga e repetições, volume) para mostrar o detalhe de um treino do histórico
router.get('/:id', (req, res) => {
  const sessao = buscarSessao(req.params.id);
  if (!sessao) throw new ErroHttp(404, 'Sessão não encontrada');
  const exercicios = [...Map.groupBy(db.prepare(SERIES_COM_NOME).all(req.params.id), (l) => l.treino_exercicio_id).values()]
    .map((linhas) => ({
      treino_exercicio_id: linhas[0].treino_exercicio_id,
      nome: linhas[0].nome,
      grupo_muscular: linhas[0].grupo_muscular,
      series: linhas.map(({ numero, carga_kg, repeticoes }) => ({ numero, carga_kg, repeticoes })),
      volume_kg: Math.round(linhas.reduce((v, l) => v + (l.carga_kg ?? 0) * (l.repeticoes ?? 0), 0)),
    }));
  const { duracao_seg } = db.prepare(`
    SELECT CAST(ROUND((julianday(finalizado_em) - julianday(iniciado_em)) * 86400) AS INTEGER) AS duracao_seg
    FROM sessoes_treino WHERE id = ?`).get(req.params.id);
  res.json({
    ...sessao,
    duracao_seg,
    volume_kg: exercicios.reduce((v, e) => v + e.volume_kg, 0),
    series: db.prepare(SERIES).all(req.params.id),
    exercicios,
  });
});

// POST /api/sessoes/:id/series { treino_exercicio_id, carga_kg?, repeticoes?, numero? }
router.post('/:id/series', (req, res) => {
  registrarSerie(req.params.id, req.body);
  res.status(201).json(db.prepare(SERIES).all(req.params.id));
});

// DELETE /api/sessoes/:id/series/:serieId -> desfaz uma série (só a última do exercício)
router.delete('/:id/series/:serieId', (req, res) => {
  const serie = db.prepare('SELECT * FROM series_executadas WHERE id = ? AND sessao_id = ?').get(req.params.serieId, req.params.id);
  if (!serie) throw new ErroHttp(404, 'Série não encontrada');
  const { n: ultima } = db
    .prepare('SELECT MAX(numero) AS n FROM series_executadas WHERE sessao_id = ? AND treino_exercicio_id = ?')
    .get(serie.sessao_id, serie.treino_exercicio_id);
  if (serie.numero !== ultima) throw new ErroHttp(409, 'Só dá para desfazer a última série registrada');
  db.prepare('DELETE FROM series_executadas WHERE id = ?').run(serie.id);
  res.json(db.prepare(SERIES).all(req.params.id));
});

// POST /api/sessoes { treino_id } -> inicia um treino (só há um em andamento por vez)
router.post('/', (req, res) => {
  const { treino_id } = req.body;
  if (!treino_id) throw new ErroHttp(400, 'treino_id é obrigatório');
  exigirExistente('treinos', treino_id, 404, 'Treino não encontrado');
  const tipo = db.prepare('SELECT tt.nome, tt.ativo FROM treinos t JOIN tipos_treino tt ON tt.id = t.tipo_id WHERE t.id = ?').get(treino_id);
  if (!tipo.ativo) throw new ErroHttp(409, `Só treinos do tipo ativo podem ser iniciados: ative "${tipo.nome}" antes`);

  // já existe uma sessão aberta deste mesmo treino: retoma em vez de criar outra
  const aberta = db.prepare('SELECT id FROM sessoes_treino WHERE finalizado_em IS NULL AND treino_id = ?').get(treino_id);
  if (aberta) return res.json(buscarSessao(aberta.id));

  // iniciar outro treino abandona o que estava em andamento (as duas operações valem juntas ou nenhuma)
  const { lastInsertRowid } = transacao(() => {
    db.prepare('DELETE FROM sessoes_treino WHERE finalizado_em IS NULL').run();
    return db.prepare('INSERT INTO sessoes_treino (treino_id) VALUES (?)').run(treino_id);
  });
  res.status(201).json(buscarSessao(lastInsertRowid));
});

// POST /api/sessoes/:id/concluir -> marca o treino como executado
router.post('/:id/concluir', (req, res) => {
  // Treino sem nenhuma série marcada não vira histórico (nem muda a recomendação): cancele em vez de concluir
  const andamento = db.prepare('SELECT 1 FROM sessoes_treino WHERE id = ? AND finalizado_em IS NULL').get(req.params.id);
  if (andamento && !db.prepare('SELECT 1 FROM series_executadas WHERE sessao_id = ?').get(req.params.id)) {
    throw new ErroHttp(409, 'Marque ao menos uma série antes de concluir (ou cancele o treino)');
  }
  const { changes } = db
    .prepare("UPDATE sessoes_treino SET finalizado_em = datetime('now', 'localtime') WHERE id = ? AND finalizado_em IS NULL")
    .run(req.params.id);
  if (!changes) throw new ErroHttp(404, 'Treino em andamento não encontrado');
  res.json(buscarSessao(req.params.id));
});

// DELETE /api/sessoes/:id -> cancela um treino em andamento (não entra no histórico)
router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM sessoes_treino WHERE id = ? AND finalizado_em IS NULL').run(req.params.id);
  if (!changes) throw new ErroHttp(404, 'Treino em andamento não encontrado');
  res.status(204).end();
});

export default router;

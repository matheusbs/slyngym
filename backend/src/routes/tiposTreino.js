import { Router } from 'express';
import { db, transacao } from '../db.js';
import { ErroHttp } from '../erros.js';
import { separarDivisoes, texto } from '../validacao.js';

const router = Router();

// Sempre sobra um tipo ativo: se o ativo saiu, o primeiro que restou assume
function garantirTipoAtivo() {
  if (!db.prepare('SELECT 1 FROM tipos_treino WHERE ativo = 1').get()) {
    db.prepare('UPDATE tipos_treino SET ativo = 1 WHERE id = (SELECT MIN(id) FROM tipos_treino)').run();
  }
}

// Divisões: lista separada por vírgula (ex.: "A,B,C"), até 10 itens de até 10 caracteres, sem repetir
function divisoesDe(valor) {
  const bruto = texto(valor, 'divisoes') ?? 'A';
  const itens = separarDivisoes(bruto);
  if (!itens.length || itens.length > 10 || itens.some((d) => d.length > 10) || new Set(itens).size !== itens.length) {
    throw new ErroHttp(400, 'Divisões: informe de 1 a 10 itens diferentes, com até 10 caracteres cada, separados por vírgula');
  }
  return itens.join(',');
}

// Cada tipo vem com `ativo` (só um por vez) e `total_treinos`
router.get('/', (req, res) => {
  res.json(db.prepare(`SELECT tt.*, (SELECT COUNT(*) FROM treinos t WHERE t.tipo_id = tt.id) AS total_treinos
                       FROM tipos_treino tt ORDER BY tt.id`).all());
});

// PUT /api/tipos-treino/:id/ativar -> torna este o tipo ativo (os outros ficam inativos)
router.put('/:id/ativar', (req, res) => {
  const existe = db.prepare('SELECT 1 FROM tipos_treino WHERE id = ?').get(req.params.id);
  if (!existe) return res.status(404).json({ erro: 'Tipo não encontrado' });
  transacao(() => {
    db.prepare('UPDATE tipos_treino SET ativo = 0 WHERE ativo = 1').run();
    db.prepare('UPDATE tipos_treino SET ativo = 1 WHERE id = ?').run(req.params.id);
  });
  res.json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(req.params.id));
});

// DELETE /api/tipos-treino/:id/grupo -> exclui o grupo inteiro de uma vez: todos os treinos do tipo (com exercícios,
// cargas e histórico deles) e o próprio tipo. Se era o ativo, o primeiro tipo que sobrar assume.
router.delete('/:id/grupo', (req, res) => {
  const tipo = db.prepare('SELECT id FROM tipos_treino WHERE id = ?').get(req.params.id);
  if (!tipo) return res.status(404).json({ erro: 'Tipo não encontrado' });
  const emAndamento = db.prepare(`SELECT 1 FROM sessoes_treino s JOIN treinos t ON t.id = s.treino_id
                                  WHERE t.tipo_id = ? AND s.finalizado_em IS NULL`).get(tipo.id);
  if (emAndamento) return res.status(409).json({ erro: 'Há um treino deste tipo em andamento: conclua ou cancele antes de excluir' });
  let excluidos = 0;
  transacao(() => {
    excluidos = db.prepare('DELETE FROM treinos WHERE tipo_id = ?').run(tipo.id).changes;
    db.prepare('DELETE FROM tipos_treino WHERE id = ?').run(tipo.id);
    garantirTipoAtivo();
  });
  res.json({ excluidos });
});

router.post('/', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const descricao = texto(req.body.descricao, 'descricao');
  const divisoes = divisoesDe(req.body.divisoes);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO tipos_treino (nome, descricao, divisoes) VALUES (?, ?, ?)')
    .run(nome, descricao, divisoes);
  if (!db.prepare('SELECT 1 FROM tipos_treino WHERE ativo = 1').get()) {
    db.prepare('UPDATE tipos_treino SET ativo = 1 WHERE id = ?').run(lastInsertRowid);
  }
  res.status(201).json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const nome = texto(req.body.nome, 'nome', true);
  const descricao = texto(req.body.descricao, 'descricao');
  const divisoes = divisoesDe(req.body.divisoes);
  const emUso = db.prepare('SELECT DISTINCT divisao FROM treinos WHERE tipo_id = ? AND divisao IS NOT NULL').all(req.params.id)
    .map((r) => r.divisao).filter((d) => !separarDivisoes(divisoes).includes(d));
  if (emUso.length) throw new ErroHttp(409, `Não dá para remover a divisão ${emUso.join(', ')}: já há treino nela`);
  const { changes } = db
    .prepare('UPDATE tipos_treino SET nome = ?, descricao = ?, divisoes = ? WHERE id = ?')
    .run(nome, descricao, divisoes, req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  res.json(db.prepare('SELECT * FROM tipos_treino WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db.prepare('DELETE FROM tipos_treino WHERE id = ?').run(req.params.id);
  if (!changes) return res.status(404).json({ erro: 'Tipo não encontrado' });
  garantirTipoAtivo();   // se era o ativo, o primeiro tipo que sobrou assume
  res.status(204).end();
});

export default router;

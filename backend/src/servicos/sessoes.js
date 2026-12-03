// Regras de negócio das sessões de treino, sem nada de HTTP (req/res): recebem dados e lançam ErroHttp.
import { db, transacao } from '../db.js';
import { ErroHttp } from '../erros.js';
import { SESSAO } from '../queries.js';
import { inteiroDe, numeroDe } from '../validacao.js';

// Regra da recomendação: dentro do MESMO tipo do último treino concluído (ex.: AB), vem o
// treino seguinte na ordem das divisões (A → B → A → ...). Sem histórico, começa pelo primeiro.
export function recomendar(treinos, ultimo) {
  if (treinos.length === 0) return null;
  if (!ultimo) return { treino: treinos[0], motivo: 'Você ainda não concluiu nenhum treino. Comece pelo primeiro!' };
  const mesmoTipo = treinos.filter((t) => t.tipo_id === ultimo.tipo_id);
  // Último treino foi de outro tipo (o ativo mudou): recomeça pelo primeiro treino do tipo ativo
  if (mesmoTipo.length === 0) return { treino: treinos[0], motivo: 'Você trocou de tipo de treino. Comece pelo primeiro!' };
  const posicao = mesmoTipo.findIndex((t) => t.id === ultimo.treino_id);
  const proximo = mesmoTipo[(posicao + 1) % mesmoTipo.length];
  return { treino: proximo, motivo: `O último treino concluído foi "${ultimo.treino_nome}".` };
}

// Registra a próxima série de um exercício numa sessão em andamento (a numeração é do servidor).
// `numero` (opcional) é a série que o app acredita estar marcando: evita duplicar num toque duplo.
export function registrarSerie(sessaoId, { treino_exercicio_id, carga_kg, repeticoes, numero }) {
  const sessao = db.prepare(`${SESSAO} WHERE s.id = ? AND s.finalizado_em IS NULL`).get(sessaoId);
  if (!sessao) throw new ErroHttp(404, 'Treino em andamento não encontrado');

  const itemId = Number(treino_exercicio_id);
  if (treino_exercicio_id == null || !Number.isInteger(itemId)) throw new ErroHttp(400, 'treino_exercicio_id é obrigatório');
  const item = db.prepare('SELECT id, series FROM treino_exercicios WHERE id = ? AND treino_id = ? AND ativo = 1')
    .get(itemId, sessao.treino_id);
  if (!item) throw new ErroHttp(400, 'Esse exercício não faz parte do treino em andamento');

  numeroDe(carga_kg, 'carga');
  if (repeticoes != null) inteiroDe(repeticoes, 'repeticoes');

  const { n: feitas } = db
    .prepare('SELECT COUNT(*) AS n FROM series_executadas WHERE sessao_id = ? AND treino_exercicio_id = ?')
    .get(sessao.id, item.id);
  if (feitas >= item.series) throw new ErroHttp(409, 'Todas as séries deste exercício já foram registradas');
  if (numero != null && Number(numero) !== feitas + 1) throw new ErroHttp(409, 'Essa série já foi registrada');

  db.prepare(`INSERT INTO series_executadas (sessao_id, treino_exercicio_id, numero, carga_kg, repeticoes)
              VALUES (?, ?, ?, ?, ?)`)
    .run(sessao.id, item.id, feitas + 1, carga_kg == null ? null : Number(carga_kg), repeticoes == null ? null : Number(repeticoes));
}

// Data e hora local "AAAA-MM-DD HH:MM:SS" (mesmo formato que o banco grava), existente no calendário
function dataHora(valor, rotulo) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(valor));
  const [a, mes, dia, h, mi, s] = m ? m.slice(1).map(Number) : [];
  const d = m && new Date(a, mes - 1, dia, h, mi, s);
  if (!d || d.getFullYear() !== a || d.getMonth() !== mes - 1 || d.getDate() !== dia || h > 23 || mi > 59 || s > 59)
    throw new ErroHttp(400, `${rotulo} deve estar no formato AAAA-MM-DD HH:MM:SS`);
  return d;
}

// Importa um treino já concluído no aparelho, sem conexão. É idempotente: o mesmo `origem_id` enviado de
// novo devolve a sessão que já foi gravada (`criada: false`). Séries de exercícios que deixaram o treino
// (ou além do número de séries previsto) são descartadas e contadas em `descartadas`, em vez de perder o treino todo.
export function importarSessao({ origem_id, treino_id, iniciado_em, finalizado_em, series }) {
  if (typeof origem_id !== 'string' || !/^[\w-]{8,64}$/.test(origem_id)) throw new ErroHttp(400, 'origem_id inválido');
  const existente = db.prepare('SELECT id FROM sessoes_treino WHERE origem_id = ?').get(origem_id);
  if (existente) return { id: existente.id, criada: false, descartadas: 0 };

  const treinoId = Number(treino_id);
  if (treino_id == null || !Number.isInteger(treinoId)) throw new ErroHttp(400, 'treino_id é obrigatório');
  if (!db.prepare('SELECT 1 FROM treinos WHERE id = ?').get(treinoId)) throw new ErroHttp(404, 'Treino não encontrado');

  const inicio = dataHora(iniciado_em, 'iniciado_em');
  const fim = dataHora(finalizado_em, 'finalizado_em');
  if (fim < inicio) throw new ErroHttp(400, 'finalizado_em não pode ser anterior a iniciado_em');
  if (inicio.getFullYear() < 2000) throw new ErroHttp(400, 'iniciado_em é antigo demais');
  if (fim > new Date(Date.now() + 5 * 60 * 1000)) throw new ErroHttp(400, 'finalizado_em não pode ser no futuro');
  if (!Array.isArray(series) || series.length > 500) throw new ErroHttp(400, 'series deve ser uma lista com até 500 itens');

  const itens = new Map(db.prepare('SELECT id, series FROM treino_exercicios WHERE treino_id = ? AND ativo = 1').all(treinoId)
    .map((i) => [i.id, i.series]));
  const feitas = new Map();
  const validas = [];
  for (const s of series) {
    const itemId = Number(s?.treino_exercicio_id);
    numeroDe(s?.carga_kg, 'carga');
    if (s?.repeticoes != null) inteiroDe(s.repeticoes, 'repeticoes');
    const n = (feitas.get(itemId) ?? 0) + 1;
    if (!itens.has(itemId) || n > itens.get(itemId)) continue;
    feitas.set(itemId, n);
    validas.push({ itemId, numero: n, carga: s.carga_kg == null ? null : Number(s.carga_kg), reps: s.repeticoes == null ? null : Number(s.repeticoes) });
  }
  if (validas.length === 0) throw new ErroHttp(409, 'Nenhuma série do treino ainda existe no treino atual');

  const id = transacao(() => {
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO sessoes_treino (treino_id, iniciado_em, finalizado_em, origem_id) VALUES (?, ?, ?, ?)')
      .run(treinoId, iniciado_em, finalizado_em, origem_id);
    const inserir = db.prepare(`INSERT INTO series_executadas (sessao_id, treino_exercicio_id, numero, carga_kg, repeticoes, executada_em)
                                VALUES (?, ?, ?, ?, ?, ?)`);
    for (const v of validas) inserir.run(lastInsertRowid, v.itemId, v.numero, v.carga, v.reps, finalizado_em);
    return Number(lastInsertRowid);
  });
  return { id, criada: true, descartadas: series.length - validas.length };
}

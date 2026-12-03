// Regras de negócio das sessões de treino, sem nada de HTTP (req/res): recebem dados e lançam ErroHttp.
import { db } from '../db.js';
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

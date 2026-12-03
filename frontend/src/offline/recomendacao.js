// A recomendação "treino do dia" calculada no aparelho, para quando há treinos concluídos que ainda não chegaram à API.

// Mesma regra do servidor (backend/src/servicos/sessoes.js): dentro do tipo do último treino concluído,
// vem o seguinte na ordem das divisões (A → B → A → ...). Sem histórico, começa pelo primeiro.
export function recomendar(treinos, ultimo) {
  if (treinos.length === 0) return null;
  if (!ultimo) return { treino: treinos[0], motivo: 'Você ainda não concluiu nenhum treino. Comece pelo primeiro!' };
  const mesmoTipo = treinos.filter((t) => t.tipo_id === ultimo.tipo_id);
  if (mesmoTipo.length === 0) return { treino: treinos[0], motivo: 'Você trocou de tipo de treino. Comece pelo primeiro!' };
  const posicao = mesmoTipo.findIndex((t) => t.id === ultimo.treino_id);
  const proximo = mesmoTipo[(posicao + 1) % mesmoTipo.length];
  return { treino: proximo, motivo: `O último treino concluído foi "${ultimo.treino_nome}".` };
}

// Junta ao retorno de GET /sessoes/treinar os treinos concluídos que aguardam envio: entram no histórico
// (marcados com `pendente`), viram o "último concluído" e a recomendação avança. `pendentes` são operações da fila
// do tipo 'sessao'. Sem pendentes devolve `dados` como veio.
export function aplicarPendentes(dados, pendentes) {
  if (!dados || pendentes.length === 0) return dados;
  const locais = pendentes.map(({ origem_id, corpo, meta }) => ({
    id: origem_id, treino_id: corpo.treino_id, treino_nome: meta?.treino_nome ?? 'Treino', divisao: meta?.divisao ?? null,
    tipo_id: meta?.tipo_id ?? null, iniciado_em: corpo.iniciado_em, finalizado_em: corpo.finalizado_em, pendente: true,
  }));
  const historico = [...locais, ...dados.historico].sort((a, b) => (a.finalizado_em < b.finalizado_em ? 1 : a.finalizado_em > b.finalizado_em ? -1 : 0));
  const ultimo = historico[0];
  const rec = recomendar(dados.treinos, ultimo);
  return { ...dados, historico, ultimo, recomendado: rec?.treino ?? null, motivo: rec?.motivo ?? null };
}

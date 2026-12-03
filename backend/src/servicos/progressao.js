// Progressão de cargas de um exercício, juntando as duas fontes que o app já grava:
//   - séries executadas em treinos concluídos (carga e repetições de cada série)
//   - anotações de carga feitas nos botões −/+ (registros_carga), que valem para qualquer treino
// Os dados são agrupados por dia, e o exercício é o mesmo mesmo que apareça em treinos diferentes.
import { db } from '../db.js';

const arredondar = (n, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas;

// Estimativa de 1RM (carga máxima para 1 repetição) pela fórmula de Epley: carga × (1 + reps / 30)
const umRm = (carga, reps) => (reps ? carga * (1 + reps / 30) : carga);

export function progressaoDoExercicio(exercicioId) {
  const series = db.prepare(`
    SELECT date(s.finalizado_em) AS data, se.carga_kg, se.repeticoes
    FROM series_executadas se
    JOIN sessoes_treino s ON s.id = se.sessao_id
    JOIN treino_exercicios te ON te.id = se.treino_exercicio_id
    WHERE te.exercicio_id = ? AND s.finalizado_em IS NOT NULL AND se.carga_kg > 0
  `).all(exercicioId);

  const anotacoes = db.prepare(`
    SELECT r.data, r.carga_kg
    FROM registros_carga r
    JOIN treino_exercicios te ON te.id = r.treino_exercicio_id
    WHERE te.exercicio_id = ? AND r.carga_kg > 0
  `).all(exercicioId);

  const dias = new Map();
  const dia = (data) => {
    if (!dias.has(data)) dias.set(data, { data, carga_max_kg: 0, volume_kg: 0, series: 0, rm_estimado_kg: 0 });
    return dias.get(data);
  };
  for (const r of series) {
    const d = dia(r.data);
    d.carga_max_kg = Math.max(d.carga_max_kg, r.carga_kg);
    d.volume_kg += r.carga_kg * (r.repeticoes ?? 0);
    d.series += 1;
    d.rm_estimado_kg = Math.max(d.rm_estimado_kg, umRm(r.carga_kg, r.repeticoes));
  }
  for (const r of anotacoes) {
    const d = dia(r.data);
    d.carga_max_kg = Math.max(d.carga_max_kg, r.carga_kg);
    d.rm_estimado_kg = Math.max(d.rm_estimado_kg, r.carga_kg);
  }

  const pontos = [...dias.values()]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((d) => ({
      ...d,
      volume_kg: Math.round(d.volume_kg),
      rm_estimado_kg: arredondar(d.rm_estimado_kg),
    }));

  if (pontos.length === 0) return { pontos, resumo: null };

  const primeiro = pontos[0];
  const atual = pontos.at(-1);
  const recorde = pontos.reduce((m, p) => (p.carga_max_kg > m.carga_max_kg ? p : m));
  const variacao = arredondar(atual.carga_max_kg - primeiro.carga_max_kg, 2);
  return {
    pontos,
    resumo: {
      inicial_kg: primeiro.carga_max_kg,
      atual_kg: atual.carga_max_kg,
      variacao_kg: variacao,
      variacao_pct: primeiro.carga_max_kg ? arredondar((variacao / primeiro.carga_max_kg) * 100) : null,
      recorde_kg: recorde.carga_max_kg,
      recorde_data: recorde.data,
      rm_estimado_kg: Math.max(...pontos.map((p) => p.rm_estimado_kg)),
      dias_treinados: pontos.length,
    },
  };
}

// Exercícios que já têm alguma carga registrada (os sem registro ficam de fora), com o resumo de cada um.
// Mais recentemente treinados primeiro.
export function exerciciosComProgressao() {
  return db.prepare('SELECT id, nome, grupo_muscular FROM exercicios ORDER BY nome').all()
    .map((e) => {
      const { pontos, resumo } = progressaoDoExercicio(e.id);
      return resumo && { ...e, ...resumo, ultima_data: pontos.at(-1).data };
    })
    .filter(Boolean)
    .sort((a, b) => b.ultima_data.localeCompare(a.ultima_data) || a.nome.localeCompare(b.nome));
}

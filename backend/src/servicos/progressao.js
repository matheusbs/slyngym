// Progressão de cargas de um exercício, juntando as duas fontes que o app já grava:
//   - séries executadas em treinos concluídos (carga e repetições de cada série)
//   - anotações de carga feitas nos botões −/+ (registros_carga), que valem para qualquer treino
// Os dados são agrupados por dia, e o exercício é o mesmo mesmo que apareça em treinos diferentes.
import { db } from '../db.js';

const arredondar = (n, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas;

// Consultas já agrupadas por exercício e dia: o banco soma e tira o máximo, e o Node só junta as duas fontes.
// (Estimativa de 1RM pela fórmula de Epley: carga × (1 + reps / 30); sem repetições vale a própria carga.)
const SQL_SERIES = `
  SELECT te.exercicio_id, date(s.finalizado_em) AS data,
         MAX(se.carga_kg) AS carga_max_kg,
         SUM(se.carga_kg * COALESCE(se.repeticoes, 0)) AS volume_kg,
         COUNT(*) AS series,
         MAX(se.carga_kg * (1 + COALESCE(se.repeticoes, 0) / 30.0)) AS rm_estimado_kg
  FROM series_executadas se
  JOIN sessoes_treino s ON s.id = se.sessao_id
  JOIN treino_exercicios te ON te.id = se.treino_exercicio_id
  WHERE s.finalizado_em IS NOT NULL AND se.carga_kg > 0
`;
const SQL_ANOTACOES = `
  SELECT te.exercicio_id, r.data, MAX(r.carga_kg) AS carga_max_kg
  FROM registros_carga r
  JOIN treino_exercicios te ON te.id = r.treino_exercicio_id
  WHERE r.carga_kg > 0
`;
const AGRUPAR = ' GROUP BY te.exercicio_id, data';

// Junta as linhas diárias das duas fontes de UM exercício e calcula os pontos do gráfico e o resumo
function montar(linhasSeries, linhasAnotacoes) {
  const dias = new Map();
  const dia = (data) => {
    if (!dias.has(data)) dias.set(data, { data, carga_max_kg: 0, volume_kg: 0, series: 0, rm_estimado_kg: 0 });
    return dias.get(data);
  };
  for (const r of linhasSeries) {
    const d = dia(r.data);
    d.carga_max_kg = Math.max(d.carga_max_kg, r.carga_max_kg);
    d.volume_kg += r.volume_kg;
    d.series += r.series;
    d.rm_estimado_kg = Math.max(d.rm_estimado_kg, r.rm_estimado_kg);
  }
  for (const r of linhasAnotacoes) {
    const d = dia(r.data);
    d.carga_max_kg = Math.max(d.carga_max_kg, r.carga_max_kg);
    d.rm_estimado_kg = Math.max(d.rm_estimado_kg, r.carga_max_kg);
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

export function progressaoDoExercicio(exercicioId) {
  return montar(
    db.prepare(`${SQL_SERIES} AND te.exercicio_id = ?${AGRUPAR}`).all(exercicioId),
    db.prepare(`${SQL_ANOTACOES} AND te.exercicio_id = ?${AGRUPAR.replace('data', 'r.data')}`).all(exercicioId),
  );
}

// Agrupa linhas por exercício_id
const porExercicio = (linhas) => Map.groupBy(linhas, (l) => l.exercicio_id);

// Exercícios que já têm alguma carga registrada (os sem registro ficam de fora), com o resumo de cada um.
// Mais recentemente treinados primeiro. São 3 consultas no total, não importa quantos exercícios existam.
export function exerciciosComProgressao() {
  const series = porExercicio(db.prepare(SQL_SERIES + AGRUPAR).all());
  const anotacoes = porExercicio(db.prepare(SQL_ANOTACOES + AGRUPAR.replace('data', 'r.data')).all());
  return db.prepare('SELECT id, nome, grupo_muscular FROM exercicios ORDER BY nome').all()
    .map((e) => {
      const { pontos, resumo } = montar(series.get(e.id) ?? [], anotacoes.get(e.id) ?? []);
      return resumo && { ...e, ...resumo, ultima_data: pontos.at(-1).data };
    })
    .filter(Boolean)
    .sort((a, b) => b.ultima_data.localeCompare(a.ultima_data) || a.nome.localeCompare(b.nome));
}

// Estatísticas do histórico de treinos: treinos por semana, tempo médio e volume total.
// Só conta treinos concluídos. Semana = segunda a domingo, identificada pela data da segunda-feira.
import { db } from '../db.js';

const DIA_MS = 86_400_000;
const somarDias = (data, dias) => new Date(Date.parse(`${data}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);

export function estatisticasDoHistorico(semanas) {
  // Segunda-feira da semana atual, recuada até cobrir o período pedido
  const { inicio } = db.prepare(`SELECT date('now', 'localtime', 'weekday 0', '-6 days', ?) AS inicio`).get(`-${(semanas - 1) * 7} days`);
  const desde = 'finalizado_em IS NOT NULL AND date(finalizado_em) >= ?';

  // Duração média ignora registros absurdos (menos de 1 min ou mais de 6 h), como a duração média do treino
  const resumo = db.prepare(`
    SELECT COUNT(*) AS treinos,
           AVG(CASE WHEN min BETWEEN 1 AND 360 THEN min END) AS tempo_medio_min
    FROM (SELECT (julianday(finalizado_em) - julianday(iniciado_em)) * 1440 AS min FROM sessoes_treino WHERE ${desde})
  `).get(inicio);

  const volume = db.prepare(`
    SELECT COUNT(*) AS series, COALESCE(SUM(se.carga_kg * COALESCE(se.repeticoes, 0)), 0) AS volume_kg
    FROM series_executadas se JOIN sessoes_treino s ON s.id = se.sessao_id
    WHERE s.finalizado_em IS NOT NULL AND date(s.finalizado_em) >= ?
  `).get(inicio);

  const porSemana = new Map(db.prepare(`
    SELECT date(finalizado_em, 'weekday 0', '-6 days') AS semana, COUNT(*) AS treinos
    FROM sessoes_treino WHERE ${desde} GROUP BY semana
  `).all(inicio).map((r) => [r.semana, r.treinos]));

  // Semanas sem treino também entram (com 0), para o gráfico não pular datas
  const treinos_por_semana = Array.from({ length: semanas }, (_, i) => {
    const semana = somarDias(inicio, i * 7);
    return { semana, treinos: porSemana.get(semana) ?? 0 };
  });

  return {
    semanas,
    treinos: resumo.treinos,
    series: volume.series,
    tempo_medio_min: resumo.tempo_medio_min == null ? null : Math.round(resumo.tempo_medio_min),
    volume_total_kg: Math.round(volume.volume_kg),
    media_treinos_por_semana: Math.round((resumo.treinos / semanas) * 10) / 10,
    treinos_por_semana,
  };
}

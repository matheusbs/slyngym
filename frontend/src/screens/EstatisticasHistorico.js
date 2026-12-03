// Estatísticas dos treinos concluídos nas últimas semanas: treinos por semana, tempo médio e volume total.
// Os dados vêm de GET /api/sessoes/estatisticas.
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { Card, DesfoqueVidro, GraficoBarras, SkeletonCard, Stat } from '../components';
import { useDados } from '../hooks/useDados';
import { colors, efeitoVidroWeb, formatarNumero, radius, sombraVidro, spacing, type } from '../theme';
import { dataCurta } from '../utils/datas';

const SEMANAS = 8;

export function EstatisticasHistorico({ rodada }) {
  const { dados, erro } = useDados(chaves.estatisticas(SEMANAS), () => api.estatisticas(SEMANAS), { rodada });

  if (!dados) return erro ? <Card><Text style={type.caption}>{erro}</Text></Card> : <SkeletonCard linhas={3} />;
  if (dados.treinos === 0) {
    return (
      <Card>
        <Text style={type.body}>Sem treinos concluídos nas últimas {SEMANAS} semanas.</Text>
        <Text style={[type.caption, { marginTop: spacing.xs }]}>Conclua um treino na aba Treinar para ver as estatísticas.</Text>
      </Card>
    );
  }

  const volume = dados.volume_total_kg;
  return (
    <>
      <View style={s.metricas}>
        <DesfoqueVidro />
        <View style={s.metrica}><Stat label="Treinos / semana" value={formatarNumero(dados.media_treinos_por_semana)} accent /></View>
        <View style={s.metrica}>
          <Stat label="Tempo médio" value={dados.tempo_medio_min == null ? '–' : String(dados.tempo_medio_min)} unit={dados.tempo_medio_min == null ? undefined : 'min'} />
        </View>
        <View style={s.metrica}>
          <Stat label="Volume total" value={volume.toLocaleString('pt-BR')} unit="kg" />
          <Text style={[type.caption, { fontSize: 11 }]}>séries × reps × carga</Text>
        </View>
      </View>
      <GraficoBarras
        altura={90}
        formatar={(n) => String(n)}
        dados={dados.treinos_por_semana.map((x) => ({ rotulo: dataCurta(x.semana), valor: x.treinos }))}
        descricao={`Treinos por semana, a partir de segunda-feira: ${dados.treinos_por_semana.map((x) => `${dataCurta(x.semana)}, ${x.treinos}`).join('; ')}`}
      />
      <Text style={[type.caption, s.legenda]}>
        {dados.treinos} treino(s) e {dados.series} séries em {SEMANAS} semanas. As barras mostram os treinos de cada semana (a data é a segunda-feira).
      </Text>
    </>
  );
}

const s = StyleSheet.create({
  metricas: {
    ...efeitoVidroWeb, ...sombraVidro(2), overflow: 'hidden',
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, paddingVertical: spacing.lg, marginBottom: spacing.md,
  },
  metrica: { flex: 1, alignItems: 'center', paddingVertical: spacing.xs },
  legenda: { marginTop: spacing.sm },
});

// Progressão de cargas de um exercício: resumo, gráfico de barras (carga máxima por dia) e lista por dia.
// Os dados vêm de GET /api/exercicios/:id/progressao (juntam séries de treinos concluídos e anotações de carga).
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { AdaptiveModal, Banner, Button, GraficoBarras, SkeletonCard, Stat } from '../components';
import { useDados } from '../hooks/useDados';
import { colors, formatarNumero, spacing, type } from '../theme';
import { dataCurta } from '../utils/datas';

const MAX_BARRAS = 12;

export function ProgressaoModal({ exercicio, onClose }) {
  const exercicioId = exercicio?.id;
  const { dados, erro } = useDados(chaves.progressao(exercicioId), () => api.progressao(exercicioId), { habilitado: exercicioId != null });

  const r = dados?.resumo;
  const variacao = r?.variacao_kg ?? 0;
  const recentes = dados ? [...dados.pontos].reverse() : [];

  return (
    <AdaptiveModal visible={!!exercicio} onClose={onClose} rotulo={`Progressão de cargas: ${exercicio?.nome ?? ''}`}>
      <Text style={s.titulo} accessibilityRole="header">{exercicio?.nome}</Text>
      <Text style={type.caption}>Progressão de cargas</Text>

      <ScrollView style={s.rolagem} showsVerticalScrollIndicator={false}>
        {erro && <Banner erro={erro} />}
        {!dados && !erro && <SkeletonCard linhas={3} />}

        {dados && !r && (
          <Text style={[type.body, { color: colors.textSecondary, marginTop: spacing.lg }]}>
            Ainda não há cargas registradas para este exercício. Ajuste a carga num treino ou conclua um treino na aba Treinar e a evolução aparece aqui.
          </Text>
        )}

        {r && (
          <>
            <View style={s.resumo}>
              <Stat label="Atual" value={formatarNumero(r.atual_kg)} unit="kg" accent />
              <Stat label="Início" value={formatarNumero(r.inicial_kg)} unit="kg" />
              <Stat label="Recorde" value={formatarNumero(r.recorde_kg)} unit="kg" />
            </View>
            <Text style={[type.caption, { color: variacao > 0 ? colors.accent : variacao < 0 ? colors.warning : colors.textSecondary }]}>
              {r.dias_treinados === 1
                ? 'Primeiro registro: a evolução aparece a partir do próximo treino.'
                : `${variacao > 0 ? '▲ +' : variacao < 0 ? '▼ ' : ''}${formatarNumero(variacao)} kg${r.variacao_pct != null ? ` (${formatarNumero(r.variacao_pct)}%)` : ''} desde o início · 1RM estimado ${formatarNumero(r.rm_estimado_kg)} kg`}
            </Text>

            <View style={{ marginTop: spacing.lg }}>
              <GraficoBarras
                dados={dados.pontos.slice(-MAX_BARRAS).map((p) => ({ rotulo: dataCurta(p.data), valor: p.carga_max_kg }))}
                descricao={`Gráfico de carga máxima por dia: ${dados.pontos.slice(-MAX_BARRAS).map((p) => `${dataCurta(p.data)}, ${formatarNumero(p.carga_max_kg)} quilos`).join('; ')}`}
              />
            </View>
            {dados.pontos.length > MAX_BARRAS && <Text style={[type.caption, { fontSize: 11 }]}>Mostrando os últimos {MAX_BARRAS} dias</Text>}

            <Text style={[type.label, { marginTop: spacing.lg, marginBottom: spacing.xs }]}>Por dia</Text>
            {recentes.map((p, i) => {
              const anterior = recentes[i + 1];
              const d = anterior ? Math.round((p.carga_max_kg - anterior.carga_max_kg) * 100) / 100 : null;
              return (
                <View key={p.data} style={[s.linha, i > 0 && s.linhaBorda]}>
                  <View style={{ flex: 1 }}>
                    <Text style={type.title}>{formatarNumero(p.carga_max_kg)}<Text style={type.caption}> kg</Text></Text>
                    <Text style={type.caption}>
                      {p.data.split('-').reverse().join('/')}{p.series > 0 ? ` · ${p.series} séries · ${p.volume_kg} kg de volume` : ' · anotação de carga'}
                    </Text>
                  </View>
                  <Text style={[s.variacao, { color: d == null ? colors.textMuted : d > 0 ? colors.accent : d < 0 ? colors.warning : colors.textSecondary }]}>
                    {d == null ? 'início' : d === 0 ? '=' : `${d > 0 ? '▲ +' : '▼ '}${formatarNumero(d)}`}
                  </Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <View style={s.acoes}><Button title="Fechar" variant="ghost" onPress={onClose} /></View>
    </AdaptiveModal>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 22, lineHeight: 28, fontWeight: '500', color: colors.text },
  rolagem: { maxHeight: 440, marginTop: spacing.md },
  resumo: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.md },
  linha: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  linhaBorda: { borderTopWidth: 1, borderTopColor: colors.border },
  variacao: { fontSize: 13, fontWeight: '700' },
  acoes: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.lg },
});

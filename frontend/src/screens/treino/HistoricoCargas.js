import { StyleSheet, Text, View } from 'react-native';
import { Toque } from '../../components/Toque';
import { colors, formatarNumero, radius, spacing, touch, type } from '../../theme';

const formatarData = (iso) => iso.split('-').reverse().join('/');

// Variação em relação ao registro anterior (o histórico vem do mais recente para o mais antigo)
function Variacao({ atual, anterior }) {
  if (anterior == null) return <Text style={[s.variacao, { color: colors.textMuted }]}>início</Text>;
  const d = Math.round((atual - anterior) * 100) / 100;
  if (d === 0) return <Text style={[s.variacao, { color: colors.textSecondary }]}>=</Text>;
  return (
    <Text style={[s.variacao, { color: d > 0 ? colors.accent : colors.warning }]}>
      {d > 0 ? '▲ +' : '▼ '}{formatarNumero(d)}
    </Text>
  );
}

// Histórico de anotações de carga de um exercício (mais recente primeiro), com a variação de cada uma
// e um botão para apagar. `registros` = linhas de GET /treino-exercicios/:id/cargas.
export function HistoricoCargas({ registros, carregando, onApagar }) {
  return (
    <>
      <View style={s.topo}>
        <Text style={type.label}>Histórico</Text>
        {registros.length > 0 && <Text style={type.caption}>{registros.length} registro(s)</Text>}
      </View>

      {carregando && registros.length === 0 ? (
        <View style={[s.linha, { opacity: 0.5 }]}><Text style={type.caption}>Carregando…</Text></View>
      ) : registros.length === 0 ? (
        <Text style={[type.caption, { paddingVertical: spacing.md }]}>
          Nenhuma carga anotada ainda. A primeira fica como ponto de partida.
        </Text>
      ) : (
        registros.map((r, i) => (
          <View key={r.id} style={[s.linha, i === 0 && s.linhaRecente]}>
            <View style={{ flex: 1 }}>
              <View style={s.valores}>
                <Text style={s.carga}>{formatarNumero(r.carga_kg)}<Text style={s.kg}> kg</Text></Text>
                <Variacao atual={r.carga_kg} anterior={registros[i + 1]?.carga_kg} />
              </View>
              <Text style={type.caption} numberOfLines={1}>
                {formatarData(r.data)}{r.observacao ? `  ·  ${r.observacao}` : ''}
              </Text>
            </View>
            <Toque
              onPress={() => onApagar(r.id)}
              accessibilityRole="button"
              accessibilityLabel={`Apagar registro de ${formatarData(r.data)}`}
              style={({ pressed }) => [s.apagar, pressed && { backgroundColor: colors.dangerSoft }]}
            >
              <Text style={s.apagarTexto}>✕</Text>
            </Toque>
          </View>
        ))
      )}
    </>
  );
}

const s = StyleSheet.create({
  topo: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  linha: {
    flexDirection: 'row', alignItems: 'center', minHeight: touch.min + 8,
    borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm,
  },
  linhaRecente: { borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: spacing.md },
  valores: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  carga: { fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  kg: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  variacao: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  apagar: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  apagarTexto: { fontSize: 16, color: colors.textMuted, fontWeight: '700' },
});

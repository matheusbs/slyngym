import { StyleSheet, Text, View } from 'react-native';
import { Toque } from '../../components/Toque';
import { colors, radius, spacing, type } from '../../theme';

// Uma bolinha por série do exercício durante o treino: tocar na próxima marca como feita,
// tocar na última marcada desfaz. `onToque(k)` recebe o número da série tocada.
export function ChipsSeries({ feitas, total, onToque }) {
  const concluido = feitas >= total;
  return (
    <View style={s.execucao}>
      <Text style={[s.rotulo, concluido && { color: colors.accent }]}>
        {concluido ? '✓ EXERCÍCIO CONCLUÍDO' : `SÉRIES FEITAS: ${feitas} DE ${total}`}
      </Text>
      <View style={s.chips}>
        {Array.from({ length: Math.max(total, feitas) }, (_, i) => i + 1).map((k) => {
          const feita = k <= feitas;
          const proxima = k === feitas + 1;
          return (
            <Toque
              key={k}
              onPress={() => onToque(k)}
              accessibilityRole="button"
              accessibilityLabel={feita ? `Série ${k} feita${k === feitas ? ', toque para desfazer' : ''}` : `Marcar série ${k} como feita`}
              style={({ pressed }) => [s.chip, feita && s.chipFeita, proxima && s.chipProxima, pressed && { opacity: 0.8 }]}
            >
              <Text style={[s.chipTexto, feita && { color: colors.onAccent }, proxima && { color: colors.accent }]}>
                {feita ? '✓' : k}
              </Text>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  execucao: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  rotulo: { ...type.label },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    width: 48, height: 48, borderRadius: radius.acao, borderWidth: 1.5, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  chipFeita: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipProxima: { borderColor: colors.accent },
  chipTexto: { fontSize: 18, fontWeight: '700', color: colors.textMuted },
});

import { Platform, StyleSheet, Text, View } from 'react-native';
import { useResponsivo } from '../hooks/useResponsivo';
import { colors, elevacao, radius, sombraVidro, spacing } from '../theme';
import { Toque } from './Toque';

// Botão de ação flutuante (FAB) da tela. Android: FAB estendido do Material 3 (cantos de 16dp);
// iOS e web: pílula. `base` é o espaço ocupado embaixo (ex.: barra de abas translúcida do iOS).
export function AcaoFlutuante({ acao, base = 0 }) {
  const { lateral } = useResponsivo();
  return (
    <View style={[s.posicao, { bottom: base + spacing.lg, right: lateral ? spacing.xl : spacing.lg }]}>
      <Toque
        onPress={acao.onPress}
        accessibilityLabel={acao.titulo}
        rippleColor={colors.rippleOnAccent}
        hoverStyle={s.hover}
        style={s.fab}
      >
        <Text style={s.icone} accessible={false}>{acao.icone ?? '+'}</Text>
        <Text style={s.texto}>{acao.titulo}</Text>
      </Toque>
    </View>
  );
}

const s = StyleSheet.create({
  posicao: { position: 'absolute', pointerEvents: 'box-none' },
  fab: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    minHeight: 56, paddingHorizontal: spacing.lg,
    borderRadius: Platform.OS === 'android' ? 16 : radius.pill,
    backgroundColor: colors.accent,
    ...elevacao(3),
    ...sombraVidro(3),
  },
  hover: { backgroundColor: colors.accentHover },
  icone: { fontSize: 22, lineHeight: 24, fontWeight: '600', color: colors.onAccent },
  texto: { fontSize: 15, fontWeight: '700', letterSpacing: 0.1, color: colors.onAccent },
});

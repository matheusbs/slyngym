import { Platform, StyleSheet, View } from 'react-native';
import { colors, efeitoVidroWeb, elevacao, radius, sombraVidro, spacing, vidro } from '../theme';
import { DesfoqueVidro } from './Vidro';
import { Toque } from './Toque';

// Card base, com a superfície da plataforma: elevação (Android/Material 3), borda fina com
// sombra leve (iOS) e borda com hover (web). Com onPress vira pressável; highlight = borda accent.
export function Card({ children, onPress, highlight, style, accessibilityLabel }) {
  const estilo = [s.card, vidro && s.vidro, efeitoVidroWeb, highlight && s.highlight, style];
  if (!onPress) return <View style={estilo}><DesfoqueVidro />{children}</View>;
  return (
    <Toque
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hoverStyle={s.hover}
      style={({ pressed }) => [...estilo, pressed && Platform.OS !== 'ios' && s.pressionado]}
    >
      <DesfoqueVidro />
      {children}
    </Toque>
  );
}

const borda = Platform.select({
  android: { borderWidth: 0, ...elevacao(1) },
  ios: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...elevacao(1) },
  default: { borderWidth: 1, borderColor: colors.border },
});

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    ...borda,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  vidro: { overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...sombraVidro(2) },
  highlight: { borderWidth: 1.5, borderColor: colors.accent },
  hover: { backgroundColor: colors.surfaceRaised, borderColor: colors.borderStrong },
  pressionado: { backgroundColor: colors.surfaceRaised },
});

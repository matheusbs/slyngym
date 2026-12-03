import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { colors, radius, sombraVidro, spacing, touch, vidro } from '../theme';
import { Toque } from './Toque';

const VARIANTES = {
  primary: {
    bg: colors.accent, fg: colors.onAccent, border: colors.accent,
    ripple: colors.rippleOnAccent, hover: { backgroundColor: colors.accentHover, borderColor: colors.accentHover },
  },
  secondary: {
    bg: colors.surfaceRaised, fg: colors.text, border: colors.borderStrong,
    ripple: colors.ripple, hover: { backgroundColor: colors.border },
  },
  ghost: {
    bg: 'transparent', fg: colors.textSecondary, border: 'transparent',
    ripple: colors.ripple, hover: { backgroundColor: colors.hover },
  },
  danger: {
    bg: 'transparent', fg: colors.danger, border: 'transparent',
    ripple: colors.dangerSoft, hover: { backgroundColor: colors.dangerSoft },
  },
};

// Botão com o feedback de cada plataforma (ripple no Android, opacidade no iOS, hover na web),
// raio de borda da plataforma (pílula no Material 3) e área de toque de 44pt/48dp no mínimo.
export function Button({
  title, onPress, variant = 'primary', size = 'md', icon, loading, disabled, full, style, accessibilityLabel,
}) {
  const v = VARIANTES[variant] ?? VARIANTES.primary;
  const inativo = disabled || loading;
  return (
    <Toque
      onPress={onPress}
      disabled={inativo}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!inativo, busy: !!loading }}
      rippleColor={v.ripple}
      hoverStyle={v.hover}
      style={[
        s.base,
        { minHeight: size === 'lg' ? touch.large : touch.min, backgroundColor: v.bg, borderColor: v.border },
        vidro && variant === 'primary' && !inativo && sombraVidro(1),
        full && s.full,
        inativo && s.inativo,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[s.texto, size === 'lg' && s.textoLg, { color: v.fg }]}>
          {icon ? `${icon}  ` : ''}{title}
        </Text>
      )}
    </Toque>
  );
}

const s = StyleSheet.create({
  base: {
    borderRadius: radius.botao,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  full: { alignSelf: 'stretch' },
  inativo: { opacity: 0.4 },
  texto: { fontSize: 15, fontWeight: '700', letterSpacing: 0.1 },
  textoLg: { fontSize: 17, fontWeight: '800' },
});

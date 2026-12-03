// Componentes de exibição: Badge, Stat, ScreenHeader, Chips, Banner, EmptyState, SkeletonCard
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, touch, type } from '../theme';
import { Button } from './Button';
import { Icone } from './Icone';
import { Toque } from './Toque';

const TONS = {
  neutral: { bg: colors.surfaceRaised, fg: colors.textSecondary },
  accent: { bg: colors.accentSoft, fg: colors.accent },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Badge({ children, tone = 'neutral', style }) {
  const t = TONS[tone] ?? TONS.neutral;
  return (
    <View style={[s.badge, { backgroundColor: t.bg }, style]}>
      <Text style={[s.badgeTexto, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

// Número em destaque com rótulo pequeno acima (hierarquia: número > rótulo)
export function Stat({ label, value, unit, accent, size = 'md', style }) {
  return (
    <View style={style}>
      <Text style={s.statRotulo}>{label}</Text>
      <View style={s.statLinha}>
        <Text style={[size === 'lg' ? type.display : type.stat, accent && { color: colors.accent }]}>{value}</Text>
        {unit && <Text style={s.statUnidade}>{unit}</Text>}
      </View>
    </View>
  );
}

// Cabeçalho de tela adaptado: iOS usa título grande à esquerda e voltar com chevron e o nome da tela
// anterior; Android usa a seta de voltar do Material (só o ícone) e o título à esquerda; na web o
// título é um <h1> e o voltar tem foco visível por teclado.
export function ScreenHeader({ eyebrow, title, subtitle, onBack, backLabel = 'Voltar', right }) {
  const android = Platform.OS === 'android';
  return (
    <View style={s.header}>
      {onBack && (
        <Toque
          onPress={onBack}
          accessibilityLabel={`Voltar para ${backLabel}`}
          hitSlop={8}
          rippleBorderless={android}
          hoverStyle={s.voltarHover}
          style={[s.voltar, android && s.voltarAndroid]}
        >
          <Icone nome="voltar" cor={colors.accent} tamanho={android ? 24 : 28} />
          {!android && <Text style={s.voltarTexto}>{backLabel}</Text>}
        </Toque>
      )}
      <View style={s.headerLinha}>
        <View style={{ flex: 1 }}>
          {eyebrow && <Text style={s.eyebrow}>{eyebrow}</Text>}
          <Text style={type.h1} accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 1 } })}>{title}</Text>
          {subtitle && <Text style={[type.caption, { marginTop: spacing.xs }]}>{subtitle}</Text>}
        </View>
        {right}
      </View>
    </View>
  );
}

// Seleção por chips (substitui <select>), 44pt de altura mínima
// opção com `desabilitada: true` aparece apagada e não pode ser escolhida
export function Chips({ opcoes, valor, onChange, style }) {
  return (
    <View style={[s.chips, style]}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Toque
            key={String(o.valor)}
            onPress={() => onChange(o.valor)}
            disabled={o.desabilitada}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo, disabled: !!o.desabilitada }}
            hoverStyle={ativo ? undefined : s.chipHover}
            style={({ pressed }) => [s.chip, ativo && s.chipAtivo, pressed && !ativo && s.chipPressionado, o.desabilitada && { opacity: 0.35 }]}
          >
            <Text style={[s.chipTexto, ativo && s.chipTextoAtivo]}>{o.rotulo}</Text>
          </Toque>
        );
      })}
    </View>
  );
}

// Mensagem de erro ou confirmação. Some sozinha depois de alguns segundos: `aoExpirar` deixa a tela limpar
// o próprio estado (assim uma mensagem igual pode voltar a aparecer); sem ele, o Banner só se esconde.
export const TEMPO_MENSAGEM_MS = 5000;
export function Banner({ erro, sucesso, style, aoExpirar }) {
  // guarda qual mensagem já expirou: ao chegar uma mensagem diferente, o banner volta a aparecer
  const chave = `${erro ?? ''}|${sucesso ?? ''}`;
  const [expirada, setExpirada] = useState(null);
  const aoExpirarRef = useRef(aoExpirar);
  useEffect(() => { aoExpirarRef.current = aoExpirar; });
  useEffect(() => {
    if (!erro && !sucesso) return undefined;
    const t = setTimeout(() => { setExpirada(chave); aoExpirarRef.current?.(); }, TEMPO_MENSAGEM_MS);
    return () => clearTimeout(t);
  }, [erro, sucesso, chave]);
  if ((!erro && !sucesso) || expirada === chave) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.banner, { backgroundColor: erro ? colors.dangerSoft : colors.accentSoft }, style]}>
      <Text style={[s.bannerTexto, { color: erro ? colors.danger : colors.accent }]}>
        {erro ? '!  ' : '✓  '}{erro || sucesso}
      </Text>
    </View>
  );
}

export function EmptyState({ title, message, actionLabel, onAction }) {
  return (
    <View style={s.vazio}>
      <Text style={[type.h2, { textAlign: 'center' }]}>{title}</Text>
      {message && <Text style={[type.caption, s.vazioMsg]}>{message}</Text>}
      {actionLabel && <Button title={actionLabel} onPress={onAction} style={{ marginTop: spacing.lg }} />}
    </View>
  );
}

export function SkeletonCard({ linhas = 2 }) {
  return (
    <View style={s.skeleton}>
      <View style={[s.bloco, { width: '55%', height: 18 }]} />
      {Array.from({ length: linhas }, (_, i) => (
        <View key={i} style={[s.bloco, { width: i % 2 ? '35%' : '75%', height: 12, marginTop: spacing.md }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  badgeTexto: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },

  statRotulo: { ...type.label, marginBottom: 2 },
  statLinha: { flexDirection: 'row', alignItems: 'baseline' },
  statUnidade: { ...type.caption, marginLeft: 3, fontWeight: '700' },

  header: { marginBottom: spacing.xl },
  voltar: { minHeight: touch.min, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginBottom: spacing.xs, marginLeft: -spacing.xs, paddingRight: spacing.sm, borderRadius: radius.md },
  voltarAndroid: { width: 48, justifyContent: 'center', borderRadius: radius.acao, paddingRight: 0, marginLeft: -spacing.md },
  voltarHover: { backgroundColor: colors.hover },
  voltarTexto: { color: colors.accent, fontSize: 17, fontWeight: '500' },
  headerLinha: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  eyebrow: { ...type.label, color: colors.accent, marginBottom: spacing.xs },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised,
  },
  chipAtivo: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipPressionado: { borderColor: colors.borderStrong },
  chipHover: { borderColor: colors.borderStrong, backgroundColor: colors.border },
  chipTexto: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipTextoAtivo: { color: colors.onAccent, fontWeight: '800' },

  banner: { borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, marginBottom: spacing.md },
  bannerTexto: { fontSize: 14, fontWeight: '700' },

  vazio: { alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  vazioMsg: { textAlign: 'center', marginTop: spacing.sm, maxWidth: 320 },

  skeleton: {
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: spacing.lg, marginBottom: spacing.md,
  },
  bloco: { backgroundColor: colors.surfaceRaised, borderRadius: radius.sm },
});

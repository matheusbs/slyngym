import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, formatarNumero, radius, spacing, touch, type } from '../theme';
import { Toque } from './Toque';

export function TextField({ label, style, inputStyle, ...props }) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[s.campo, style]}>
      {label && <Text style={s.rotulo}>{label}</Text>}
      <TextInput
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        {...props}
        onFocus={(e) => { setFoco(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFoco(false); props.onBlur?.(e); }}
        style={[s.input, foco && s.inputFoco, inputStyle]}
      />
    </View>
  );
}

const paraNumero = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// Campo numérico grande com botões −/+ (carga, séries). Valor é string, aceita vírgula.
export function NumberStepper({ label, value, onChange, step = 1, unit, min = 0, placeholder = '0', style }) {
  const ajustar = (delta) => {
    const novo = Math.max(min, Math.round((paraNumero(value) + delta) * 100) / 100);
    onChange(formatarNumero(novo));
  };
  return (
    <View style={[s.campo, style]}>
      {label && <Text style={s.rotulo}>{label}</Text>}
      <View style={s.stepper}>
        <Toque
          onPress={() => ajustar(-step)}
          accessibilityRole="button"
          accessibilityLabel={`Diminuir ${formatarNumero(step)}`}
          style={({ pressed }) => [s.passo, pressed && s.passoPressionado]}
        >
          <Text style={s.passoTexto}>−</Text>
        </Toque>
        <View style={s.valorCaixa}>
          <TextInput
            value={value}
            onChangeText={onChange}
            keyboardType="decimal-pad"
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            selectTextOnFocus
            style={s.valor}
            accessibilityLabel={label}
          />
          {unit && <Text style={s.unidade}>{unit}</Text>}
        </View>
        <Toque
          onPress={() => ajustar(step)}
          accessibilityRole="button"
          accessibilityLabel={`Aumentar ${formatarNumero(step)}`}
          style={({ pressed }) => [s.passo, pressed && s.passoPressionado]}
        >
          <Text style={s.passoTexto}>+</Text>
        </Toque>
      </View>
    </View>
  );
}

// Ajuste rápido dentro de um card, no estilo Material Design 3: item de lista de 56dp com o
// rótulo à esquerda e, à direita, um campo "pílula" com botões tonais − / + (alvo de toque 48dp).
// Valor do MiniStepper que também aceita digitação: tocar no número abre o teclado, e ao sair do campo
// (ou confirmar) o valor é aplicado. Aceita vírgula ou ponto; texto inválido é descartado.
function ValorDigitavel({ value, accent, onEditar, teclado, rotulo }) {
  const [texto, setTexto] = useState(null);   // null = não está editando
  const confirmar = () => {
    if (texto == null) return;
    const n = Number(texto.trim().replace(',', '.'));
    setTexto(null);
    if (texto.trim() !== '' && Number.isFinite(n)) onEditar(n);
  };
  return (
    <TextInput
      value={texto ?? String(value)}
      onFocus={() => setTexto(String(value))}
      onChangeText={setTexto}
      onBlur={confirmar}
      onSubmitEditing={confirmar}
      keyboardType={teclado}
      selectTextOnFocus
      returnKeyType="done"
      accessibilityLabel={`${rotulo}, digite o valor`}
      style={[s.miniNumero, s.miniEntrada, accent && { color: colors.accent }, texto != null && s.miniEntradaFoco]}
    />
  );
}

// Com `onEditar`, o valor vira um campo de texto (`teclado` = 'decimal-pad' ou 'number-pad').
export function MiniStepper({ label, value, unit, accent, onMinus, onPlus, labelMinus, labelPlus, onEditar, teclado = 'decimal-pad', style }) {
  const botao = (texto, onPress, rotulo) => (
    <Toque
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      rippleColor={colors.accentPressed}
      hoverStyle={s.miniBotaoPressionado}
      style={({ pressed }) => [s.miniBotao, pressed && s.miniBotaoPressionado]}
    >
      <Text style={s.miniBotaoTexto}>{texto}</Text>
    </Toque>
  );
  return (
    <View style={[s.mini, style]}>
      <Text style={s.miniRotulo}>{label}</Text>
      <View style={s.miniPilula}>
        {botao('−', onMinus, labelMinus)}
        <View style={s.miniValor}>
          {onEditar
            ? <ValorDigitavel value={value} accent={accent} onEditar={onEditar} teclado={teclado} rotulo={label} />
            : <Text style={[s.miniNumero, accent && { color: colors.accent }]} numberOfLines={1}>{value}</Text>}
          {unit && <Text style={s.miniUnidade}>{unit}</Text>}
        </View>
        {botao('+', onPlus, labelPlus)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  mini: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 56,
  },
  miniRotulo: { flex: 1, paddingRight: 8, fontSize: 14, fontWeight: '500', letterSpacing: 0.25, color: colors.textSecondary },
  miniPilula: {
    flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 4,
    borderRadius: radius.acao, borderWidth: 1, borderColor: colors.inputBorder,
  },
  miniBotao: {
    width: 40, height: 40, borderRadius: Math.min(20, radius.acao),
    backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center',
  },
  miniBotaoPressionado: { backgroundColor: colors.accentPressed },
  miniBotaoTexto: { fontSize: 22, lineHeight: 24, fontWeight: '500', color: colors.accent },
  miniValor: { minWidth: 76, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', paddingHorizontal: 8 },
  miniNumero: { fontSize: 22, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  miniEntrada: { minWidth: 56, padding: 0, textAlign: 'center', ...Platform.select({ web: { outlineStyle: 'none' } }) },
  miniEntradaFoco: { backgroundColor: colors.accentSoft, borderRadius: radius.sm },
  miniUnidade: { fontSize: 12, fontWeight: '500', color: colors.textSecondary, marginLeft: 4 },
  campo: { marginBottom: spacing.lg },
  rotulo: { ...type.label, marginBottom: spacing.sm },
  input: {
    minHeight: touch.min,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: 16,
    color: colors.text,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  // Foco: borda accent; Android engrossa a borda (Material 3) e a web ganha um anel visível (WCAG 2.4.7)
  inputFoco: Platform.select({
    web: { borderColor: colors.accent, boxShadow: `0 0 0 3px ${colors.accentPressed}` },
    android: { borderColor: colors.accent, borderWidth: 2 },
    default: { borderColor: colors.accent },
  }),
  stepper: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  passo: {
    width: touch.large,
    minHeight: 72,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passoPressionado: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  passoTexto: { fontSize: 28, fontWeight: '700', color: colors.text },
  valorCaixa: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  valor: { ...type.display, minWidth: 60, maxWidth: 160, textAlign: 'center', padding: 0 },
  unidade: { ...type.title, color: colors.textSecondary, marginLeft: spacing.xs },
});

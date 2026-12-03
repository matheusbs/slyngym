import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { mensagemLimite } from '../limites';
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
// `min`/`max` limitam o valor (botões, digitação e saída do campo); `inteiro` aceita só dígitos.
// O sinal de menos nunca é aceito. Valor fora dos limites é corrigido ao sair do campo, com um aviso.
export function NumberStepper({ label, value, onChange, step = 1, unit, min = 0, max = Infinity, inteiro, rotulo, placeholder = '0', style }) {
  const [aviso, setAviso] = useState(null);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);
  const limitar = (n) => Math.min(max, Math.max(min, n));
  const ajustar = (delta) => {
    setAviso(null);
    onChange(formatarNumero(limitar(Math.round((paraNumero(value) + delta) * 100) / 100)));
  };
  // Digitação: só dígitos (e um separador decimal quando não é inteiro)
  const digitar = (texto) => onChange(inteiro ? texto.replace(/\D/g, '') : texto.replace(/[^0-9.,]/g, ''));
  const confirmar = () => {
    if (String(value).trim() === '') return;
    const n = paraNumero(value);
    const ajustado = limitar(inteiro ? Math.round(n) : n);
    if (ajustado !== n || (inteiro && !Number.isInteger(n))) {
      setAviso(mensagemLimite({ rotulo: rotulo ?? label, min, max }));
      onChange(formatarNumero(ajustado));
    }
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
            onChangeText={digitar}
            onBlur={confirmar}
            keyboardType={inteiro ? 'number-pad' : 'decimal-pad'}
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
      {aviso && <Text style={s.aviso} accessibilityLiveRegion="polite">{aviso}</Text>}
    </View>
  );
}

// Ajuste rápido dentro de um card, no estilo Material Design 3: item de lista de 56dp com o
// rótulo à esquerda e, à direita, um campo "pílula" com botões tonais − / + (alvo de toque 48dp).
// Valor do MiniStepper que também aceita digitação: tocar no número abre o teclado, e ao sair do campo
// (ou confirmar) o valor é aplicado. Aceita vírgula ou ponto; texto inválido é descartado.
function ValorDigitavel({ value, accent, onEditar, teclado, rotulo, limites, onAviso }) {
  const [texto, setTexto] = useState(null);   // null = não está editando
  const inteiro = teclado === 'number-pad';
  // Nunca aceita sinal de menos nem letras
  const digitar = (v) => setTexto(inteiro ? v.replace(/\D/g, '') : v.replace(/[^0-9.,]/g, ''));
  const confirmar = () => {
    if (texto == null) return;
    const n = Number(texto.trim().replace(',', '.'));
    setTexto(null);
    if (texto.trim() === '' || !Number.isFinite(n)) return;
    if (limites && (n < limites.min || n > limites.max || (inteiro && !Number.isInteger(n)))) onAviso?.(mensagemLimite(limites));
    onEditar(n);   // o hook corrige para dentro dos limites
  };
  return (
    <TextInput
      value={texto ?? String(value)}
      onFocus={() => setTexto(String(value))}
      onChangeText={digitar}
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
export function MiniStepper({ label, value, unit, accent, onMinus, onPlus, labelMinus, labelPlus, onEditar, teclado = 'decimal-pad', limites, style }) {
  const [aviso, setAviso] = useState(null);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);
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
    <View style={style}>
    <View style={s.mini}>
      <Text style={s.miniRotulo}>{label}</Text>
      <View style={s.miniPilula}>
        {botao('−', onMinus, labelMinus)}
        <View style={s.miniValor}>
          {onEditar
            ? <ValorDigitavel value={value} accent={accent} onEditar={onEditar} teclado={teclado} rotulo={label} limites={limites} onAviso={setAviso} />
            : <Text style={[s.miniNumero, accent && { color: colors.accent }]} numberOfLines={1}>{value}</Text>}
          {unit && <Text style={s.miniUnidade}>{unit}</Text>}
        </View>
        {botao('+', onPlus, labelPlus)}
      </View>
    </View>
    {aviso && <Text style={s.aviso} accessibilityLiveRegion="polite">{aviso}</Text>}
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
  miniValor: { width: 96, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', paddingHorizontal: 8 },
  miniNumero: { fontSize: 22, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  miniEntrada: { flexShrink: 1, width: 64, minWidth: 0, padding: 0, textAlign: 'center', ...Platform.select({ web: { outlineStyle: 'none' } }) },
  miniEntradaFoco: { backgroundColor: colors.accentSoft, borderRadius: radius.sm },
  miniUnidade: { fontSize: 12, fontWeight: '500', color: colors.textSecondary, marginLeft: 4 },
  aviso: { fontSize: 12, color: colors.danger, marginTop: 4, textAlign: 'right' },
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

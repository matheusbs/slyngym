import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, touch } from '../theme';
import { AdaptiveModal } from './AdaptiveModal';
import { Toque } from './Toque';

// Diálogo para confirmar ações ou, com `children`, pedir um valor. Usa o AdaptiveModal: folha
// (sheet) no celular e janela centralizada na web. Fechar ou voltar equivale a "Cancelar".
export function ConfirmDialog({
  visible, title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar',
  destructive, loading, confirmDisabled, onConfirm, onCancel, children,
}) {
  const cor = destructive ? colors.danger : colors.accent;
  return (
    <AdaptiveModal visible={visible} onClose={loading ? () => {} : onCancel} rotulo={title}>
      <Text style={s.titulo} accessibilityRole="header">{title}</Text>
      {!!message && <Text style={s.mensagem}>{message}</Text>}
      {children && <View style={{ marginTop: spacing.lg }}>{children}</View>}
      <View style={s.acoes}>
        <Toque
          onPress={onCancel}
          disabled={loading}
          hoverStyle={s.acaoHover}
          style={s.acao}
        >
          <Text style={[s.acaoTexto, { color: colors.textSecondary }]}>{cancelLabel}</Text>
        </Toque>
        <Toque
          onPress={onConfirm}
          disabled={loading || confirmDisabled}
          hoverStyle={s.acaoHover}
          rippleColor={destructive ? colors.dangerSoft : colors.accentPressed}
          style={[s.acao, (loading || confirmDisabled) && { opacity: 0.5 }]}
        >
          {loading
            ? <ActivityIndicator color={cor} />
            : <Text style={[s.acaoTexto, { color: cor }]}>{confirmLabel}</Text>}
        </Toque>
      </View>
    </AdaptiveModal>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 22, lineHeight: 28, fontWeight: '500', color: colors.text },
  mensagem: { fontSize: 14, lineHeight: 20, letterSpacing: 0.25, color: colors.textSecondary, marginTop: spacing.lg },
  acoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.xl },
  acao: {
    minHeight: touch.min, minWidth: 64, paddingHorizontal: spacing.md, borderRadius: radius.acao,
    alignItems: 'center', justifyContent: 'center',
  },
  acaoHover: { backgroundColor: colors.hover },
  acaoTexto: { fontSize: 14, fontWeight: '600', letterSpacing: 0.1 },
});

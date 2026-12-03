import { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, efeitoVidroWeb, elevacao, radius, sombraVidro, spacing, vidro } from '../theme';
import { DesfoqueVidro } from './Vidro';

// Modal adaptado à plataforma:
//   iOS      folha (sheet) que sobe de baixo, cantos de 14pt e "alça" discreta
//   Android  bottom sheet do Material 3, cantos de 28dp e drag handle
//   Web      diálogo centralizado (largura máxima 480px), fecha com Esc, foco preso dentro dele
export function AdaptiveModal({ visible, onClose, rotulo, children }) {
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  const caixa = useRef(null);

  // Web: leva o foco para dentro do diálogo e o mantém lá (Tab circula), Esc fecha
  useEffect(() => {
    if (!web || !visible) return undefined;
    const foco = () => caixa.current?.querySelectorAll('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])');
    const inicio = setTimeout(() => foco()?.[0]?.focus(), 50);
    const aoTeclar = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const itens = [...(foco() ?? [])].filter((el) => !el.disabled);
      if (itens.length === 0) return;
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => { clearTimeout(inicio); window.removeEventListener('keydown', aoTeclar); };
  }, [web, visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType={web ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={[s.cena, web ? s.centro : s.base]}>
        {/* Toque fora fecha. Fica atrás do cartão e fora da árvore de acessibilidade (há o botão Cancelar) */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
        <View
          ref={caixa}
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          accessibilityLabel={rotulo}
          style={[web ? s.dialogo : s.folha, vidro && s.vidro, efeitoVidroWeb, !web && { paddingBottom: spacing.lg + insets.bottom }]}
        >
          <DesfoqueVidro intensidade={70} />
          {!web && <View style={s.alca} />}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  vidro: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderStrong, overflow: 'hidden', ...sombraVidro(5) },
  cena: { flex: 1, backgroundColor: colors.scrim },
  centro: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  base: { justifyContent: 'flex-end', alignItems: 'center' },
  dialogo: {
    width: '100%', maxWidth: 480, backgroundColor: colors.surfaceRaised, borderRadius: radius.xl,
    paddingTop: spacing.xl, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg,
    ...elevacao(5),
  },
  folha: {
    width: '100%', maxWidth: 560, backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    paddingTop: spacing.sm, paddingHorizontal: spacing.xl,
  },
  alca: {
    alignSelf: 'center', width: Platform.OS === 'android' ? 32 : 36, height: 4, borderRadius: 2,
    backgroundColor: colors.inputBorder, marginBottom: spacing.lg,
  },
});

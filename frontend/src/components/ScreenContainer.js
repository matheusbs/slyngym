import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import Head from 'expo-router/head';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsivo } from '../hooks/useResponsivo';
import { alturaAbas, fundoTela, spacing, vidro } from '../theme';
import { AcaoFlutuante } from './AcaoFlutuante';

// Contêiner de uma tela: respeita a área segura (notch, barras do sistema), rola, centraliza o
// conteúdo com largura máxima (não estica em monitor largo) e desenha o botão flutuante da tela.
//   tela: o objeto de useTela() (scrollRef + acao)
//   titulo: título da página (aba do navegador)
//   comAbas: a tela fica sob a barra de abas (no iOS ela é translúcida e fica por cima do conteúdo)
export function ScreenContainer({ tela, titulo, comAbas = true, children }) {
  const insets = useSafeAreaInsets();
  const { larguraConteudo } = useResponsivo();
  const sobAbas = comAbas && Platform.OS === 'ios' ? alturaAbas + insets.bottom : 0;
  const acao = tela?.acao;
  // Web + vidro: as telas que saíram de foco continuam montadas (abas) ou por baixo (pilha) e, como o
  // fundo é transparente, apareceriam atrás da tela nova. Escondê-las resolve; no celular as telas
  // inativas já são desanexadas pela navegação, e esconder estragaria a animação de transição.
  const focada = useIsFocused();
  const escondida = Platform.OS === 'web' && vidro && !focada;
  return (
    <View style={[s.raiz, { paddingTop: insets.top }, escondida && s.escondida]}>
      {titulo && <Head><title>{`${titulo} · SlynGym`}</title></Head>}
      <ScrollView
        ref={tela?.scrollRef}
        contentContainerStyle={[s.conteudo, { paddingBottom: (acao ? 96 : spacing.xxl) + sobAbas }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[s.coluna, { maxWidth: larguraConteudo }]} role="main">{children}</View>
      </ScrollView>
      {acao && <AcaoFlutuante acao={acao} base={sobAbas} />}
    </View>
  );
}

const s = StyleSheet.create({
  escondida: { display: 'none' },
  raiz: { flex: 1, backgroundColor: fundoTela },
  conteudo: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, alignItems: 'center' },
  coluna: { width: '100%' },
});

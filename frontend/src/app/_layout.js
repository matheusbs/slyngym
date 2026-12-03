// Layout raiz (Expo Router): provedores globais, estilos da web e o cronômetro de descanso, que
// fica por cima de qualquer tela. As telas ficam em src/screens; aqui só montamos as rotas.
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { definirAoGravar } from '../api';
import { criarClienteCache, invalidarTudo } from '../cache';
import { CronometroDescanso, FundoVidro } from '../components';
import { AppProvider, useApp } from '../state/AppContext';
import { colors, esquema, fundoTela } from '../theme';

// Tema da navegação: no estilo vidro o fundo das telas é transparente, então o fundo padrão da
// biblioteca (cinza claro) também precisa ser transparente para o FundoVidro aparecer
const temaNavegacao = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: fundoTela, card: fundoTela } };

// Web: idioma da página, esquema de cor e estilos globais que o react-native-web não cobre:
// anel de foco visível só na navegação por teclado (WCAG 2.4.7) e respeito a "reduzir movimento"
function useConfiguracaoWeb() {
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    document.documentElement.lang = 'pt-BR';
    document.documentElement.style.colorScheme = esquema;
    document.body.style.backgroundColor = colors.bg;
    const estilo = document.createElement('style');
    estilo.textContent = `
      /* Barras de rolagem finas e discretas (sem setas nem trilho grosso), em todas as listas */
      * { scrollbar-width: thin; scrollbar-color: ${colors.borderStrong} transparent; }
      :focus-visible { outline: 3px solid ${colors.focus}; outline-offset: 2px; }
      input:focus-visible, textarea:focus-visible { outline: none; }
      @media (prefers-reduced-motion: reduce) {
        * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
      }
    `;
    document.head.appendChild(estilo);
    return () => estilo.remove();
  }, []);
}

function DescansoGlobal() {
  const { descanso, somarDescanso, fecharDescanso } = useApp();
  return <CronometroDescanso descanso={descanso} onAdicionar={somarDescanso} onFechar={fecharDescanso} />;
}

export default function RootLayout() {
  useConfiguracaoWeb();
  // Cache das leituras: toda gravação na API marca os dados guardados como velhos (as telas se atualizam ao voltar ao foco)
  const [cache] = useState(criarClienteCache);
  useEffect(() => {
    definirAoGravar(() => invalidarTudo(cache));
    return () => definirAoGravar(null);
  }, [cache]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {}); }, []);
  return (
    <QueryClientProvider client={cache}>
    <SafeAreaProvider>
      <AppProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <FundoVidro />
          <ThemeProvider value={temaNavegacao}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: fundoTela } }} />
          </ThemeProvider>
          <DescansoGlobal />
        </View>
        <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
      </AppProvider>
    </SafeAreaProvider>
    </QueryClientProvider>
  );
}

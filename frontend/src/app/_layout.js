// Layout raiz (Expo Router): provedores globais, estilos da web e o cronômetro de descanso, que
// fica por cima de qualquer tela. As telas ficam em src/screens; aqui só montamos as rotas.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CronometroDescanso } from '../components';
import { AppProvider, useApp } from '../state/AppContext';
import { colors, esquema } from '../theme';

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
  useEffect(() => { SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {}); }, []);
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        <DescansoGlobal />
        <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
      </AppProvider>
    </SafeAreaProvider>
  );
}

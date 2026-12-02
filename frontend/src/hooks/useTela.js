import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

// Estado de uma tela de rota (aba ou detalhe):
//   scrollRef/acao  -> usados pelo ScreenContainer (rolagem e botão flutuante da tela)
//   definirAcao     -> a tela registra o botão flutuante; ao tocar, a rolagem volta ao topo
//                      (é lá que o formulário abre)
//   rodada          -> sobe a cada vez que a tela volta a ficar em foco (menos na primeira).
//                      Use como `key` para recarregar os dados: as abas continuam montadas.
export function useTela() {
  const scrollRef = useRef(null);
  const [acao, setAcao] = useState(null);
  const [rodada, setRodada] = useState(0);
  const primeira = useRef(true);

  useFocusEffect(useCallback(() => {
    if (!primeira.current) setRodada((r) => r + 1);
    primeira.current = false;
  }, []));

  const definirAcao = useCallback((nova) => {
    setAcao(nova && {
      ...nova,
      onPress: () => {
        nova.onPress();
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      },
    });
  }, []);

  return { scrollRef, acao, definirAcao, rodada };
}

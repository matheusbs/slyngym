import { useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ScreenContainer } from '../../../components';
import { useTela } from '../../../hooks/useTela';
import TreinarScreen from '../../../screens/TreinarScreen';
import { useApp } from '../../../state/AppContext';

export default function TreinarRota() {
  const router = useRouter();
  const tela = useTela();
  const { sessao, aviso, iniciarSessao, descartarSessao, limparAviso } = useApp();
  // O aviso "Treino concluído" some quando o usuário sai da tela
  useFocusEffect(useCallback(() => () => limparAviso(), [limparAviso]));
  return (
    <ScreenContainer tela={tela} titulo="Treinar">
      <TreinarScreen
        rodada={tela.rodada}
        aviso={aviso}
        sessao={sessao}
        onIniciar={iniciarSessao}
        onContinuar={iniciarSessao}
        onCancelarSessao={descartarSessao}
        onIrParaTreinos={() => router.navigate('/treinos')}
      />
    </ScreenContainer>
  );
}

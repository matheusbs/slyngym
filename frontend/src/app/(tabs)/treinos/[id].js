import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '../../../components';
import { useTela } from '../../../hooks/useTela';
import TreinoDetalheScreen from '../../../screens/TreinoDetalheScreen';
import { voltar } from '../../../state/AppContext';

// Treino aberto pela aba Treinos: modo de planejamento (só monta o treino, não executa)
export default function TreinoPlanejarRota() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const tela = useTela();
  return (
    <ScreenContainer tela={tela} titulo="Planejar treino">
      <TreinoDetalheScreen
        treinoId={Number(id)}
        modo="planejar"
        voltarRotulo="Treinos"
        onVoltar={() => voltar(router, '/treinos')}
        definirAcao={tela.definirAcao}
      />
    </ScreenContainer>
  );
}

import { useRouter } from 'expo-router';
import { ScreenContainer } from '../../../components';
import { useTela } from '../../../hooks/useTela';
import TreinosScreen from '../../../screens/TreinosScreen';

export default function TreinosRota() {
  const router = useRouter();
  const tela = useTela();
  return (
    <ScreenContainer tela={tela} titulo="Treinos">
      <TreinosScreen rodada={tela.rodada} onAbrir={(id) => router.push(`/treinos/${id}`)} definirAcao={tela.definirAcao} />
    </ScreenContainer>
  );
}

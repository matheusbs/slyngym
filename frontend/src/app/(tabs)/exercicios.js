import { ScreenContainer } from '../../components';
import { useTela } from '../../hooks/useTela';
import ExerciciosScreen from '../../screens/ExerciciosScreen';

export default function ExerciciosRota() {
  const tela = useTela();
  return (
    <ScreenContainer tela={tela} titulo="Exercícios">
      <ExerciciosScreen key={tela.rodada} definirAcao={tela.definirAcao} />
    </ScreenContainer>
  );
}

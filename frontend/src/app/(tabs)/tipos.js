import { ScreenContainer } from '../../components';
import { useTela } from '../../hooks/useTela';
import TiposScreen from '../../screens/TiposScreen';

export default function TiposRota() {
  const tela = useTela();
  return (
    <ScreenContainer tela={tela} titulo="Tipos de treino">
      <TiposScreen rodada={tela.rodada} definirAcao={tela.definirAcao} />
    </ScreenContainer>
  );
}

import { ScreenContainer } from '../../components';
import { useTela } from '../../hooks/useTela';
import PerfilScreen from '../../screens/PerfilScreen';

export default function PerfilRota() {
  const tela = useTela();
  return (
    <ScreenContainer tela={tela} titulo="Perfil">
      <PerfilScreen rodada={tela.rodada} />
    </ScreenContainer>
  );
}

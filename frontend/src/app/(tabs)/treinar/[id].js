import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '../../../components';
import { useTela } from '../../../hooks/useTela';
import TreinoDetalheScreen from '../../../screens/TreinoDetalheScreen';
import { useApp, voltar } from '../../../state/AppContext';

// Treino aberto pela aba Treinar: modo de execução (séries, carga e cronômetros)
export default function TreinarTreinoRota() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const tela = useTela();
  const { sessao, atualizarSessao, iniciarDescanso, encerrarSessao } = useApp();
  const treinoId = Number(id);
  return (
    <ScreenContainer tela={tela} titulo="Treino em andamento">
      <TreinoDetalheScreen
        treinoId={treinoId}
        modo="executar"
        voltarRotulo="Treinar"
        onVoltar={() => voltar(router, '/treinar')}
        definirAcao={tela.definirAcao}
        sessao={sessao && sessao.treino_id === treinoId ? sessao : null}
        onSessaoMudou={atualizarSessao}
        iniciarDescanso={iniciarDescanso}
        onConcluida={(naFila) => encerrarSessao(naFila
          ? 'Treino concluído e guardado no aparelho. Ele será enviado quando houver conexão.'
          : 'Treino concluído! Bom trabalho. O próximo já está recomendado abaixo.')}
        onCancelada={() => encerrarSessao()}
      />
    </ScreenContainer>
  );
}

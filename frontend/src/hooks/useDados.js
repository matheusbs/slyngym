import { useCallback, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

// Busca dados da API com cache. Substitui o par useEffect + useRespostaAtual nas telas:
//   const { dados, erro, carregando, recarregar } = useDados(chaves.exercicios, api.exercicios, { rodada });
// - `dados`: o último resultado (continua à mostra se uma atualização falhar)
// - `erro`: mensagem da falha de carga, ou null. Sem conexão e com dados guardados no aparelho não é erro:
//   as telas mostram a cópia e a faixa de conexão (components/FaixaConexao.js) avisa
// - `rodada`: sobe quando a aba volta ao foco; só busca de novo se o cache já estiver velho
//   (passou o tempo de frescor ou houve uma gravação desde a última busca)
// - `habilitado`: false não busca (ex.: modal fechado, ainda sem id)
// - `recarregar()`: busca agora (use depois de gravar algo que mexe nesta tela)
export function useDados(chave, buscar, { rodada = 0, habilitado = true } = {}) {
  const cliente = useQueryClient();
  const consulta = useQuery({ queryKey: chave, queryFn: buscar, enabled: habilitado });
  const { refetch } = consulta;
  const recarregar = useCallback(() => refetch(), [refetch]);   // sem argumentos: serve de callback para eventos

  const chaveAtual = useRef(chave);
  useEffect(() => { chaveAtual.current = chave; });
  useEffect(() => {
    if (!rodada) return;
    const guardada = cliente.getQueryCache().find({ queryKey: chaveAtual.current, exact: true });
    if (!guardada || guardada.isStale()) refetch();
  }, [rodada, cliente, refetch]);

  const temDados = consulta.data !== undefined;
  const pausada = consulta.fetchStatus === 'paused';   // o navegador está sem rede: a busca espera a conexão voltar
  return {
    dados: consulta.data,
    erro: !temDados && pausada ? 'Sem conexão e sem dados guardados neste aparelho'
      : temDados && consulta.error?.rede ? null : consulta.error?.message ?? null,
    carregando: consulta.isPending && !pausada,
    recarregar,
  };
}

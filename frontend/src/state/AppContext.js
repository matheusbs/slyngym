import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { lerPreferencia, gravarPreferencia } from '../theme/preferencias';
import { CHAVE_SESSAO, restaurarSessao, serializarSessao } from '../offline/sessaoLocal';
import { CHAVE_DESCANSO, restaurarDescanso, serializarDescanso } from '../utils/descansoSalvo';

// Estado compartilhado entre as telas: treino em andamento, cronômetro de descanso e o aviso
// mostrado na tela Treinar. O que é de uma tela só fica no estado dela.
const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

// Volta uma tela; se não houver histórico (ex.: abriu a URL direto), vai para `alternativa`
export function voltar(router, alternativa) {
  if (router.canGoBack()) router.back();
  else router.replace(alternativa);
}

export function AppProvider({ children }) {
  const router = useRouter();
  // Treino em andamento, guardado no aparelho (ver offline/sessaoLocal.js): ao recarregar a página ou sem conexão ele continua.
  // null = nenhum. As séries marcadas ficam dentro dele e só vão para a API quando o treino é concluído.
  const [sessao, setSessao] = useState(() => restaurarSessao(lerPreferencia(CHAVE_SESSAO)));
  useEffect(() => { gravarPreferencia(CHAVE_SESSAO, serializarSessao(sessao)); }, [sessao]);
  // Cronômetro de descanso (fica no topo, visível em qualquer tela): { fim, total, titulo, detalhe }.
  // Fica guardado no aparelho: ao recarregar a página, um descanso que ainda não terminou continua.
  const [descanso, setDescanso] = useState(() => restaurarDescanso(lerPreferencia(CHAVE_DESCANSO)));
  useEffect(() => { gravarPreferencia(CHAVE_DESCANSO, serializarDescanso(descanso)); }, [descanso]);
  const [aviso, setAviso] = useState(null);

  const iniciarDescanso = useCallback((cfg) => {
    setDescanso(cfg && cfg.segundos > 0
      ? { fim: Date.now() + cfg.segundos * 1000, total: cfg.segundos, titulo: cfg.titulo, detalhe: cfg.detalhe }
      : null);
  }, []);
  const fecharDescanso = useCallback(() => setDescanso(null), []);
  const somarDescanso = useCallback((seg) => setDescanso((d) => d && { ...d, fim: d.fim + seg * 1000, total: d.total + seg }), []);

  const iniciarSessao = useCallback((s) => {
    setSessao(s);
    setAviso(null);
    router.push(`/treinar/${s.treino_id}`);
  }, [router]);

  // Descarta o treino em andamento sem sair da tela (cancelar na tela Treinar)
  const descartarSessao = useCallback(() => setSessao(null), []);

  const encerrarSessao = useCallback((mensagem) => {
    setSessao(null);
    setDescanso(null);
    setAviso(mensagem ?? null);
    router.navigate('/treinar');
  }, [router]);

  const limparAviso = useCallback(() => setAviso(null), []);

  const valor = useMemo(() => ({
    sessao, descanso, aviso,
    iniciarSessao, atualizarSessao: setSessao, descartarSessao, encerrarSessao, limparAviso,
    iniciarDescanso, fecharDescanso, somarDescanso,
  }), [sessao, descanso, aviso, iniciarSessao, descartarSessao, encerrarSessao, limparAviso, iniciarDescanso, fecharDescanso, somarDescanso]);

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}

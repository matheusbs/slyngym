import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// Ciclo comum dos diálogos de confirmação: abrir → confirmar (com "carregando") → fechar.
// Em caso de erro o diálogo fecha e `aoErro` recebe o erro. Use assim:
//   const excluir = useConfirmacao(() => api.removerTreino(id), { aoSucesso: voltar, aoErro: mostrar });
//   <Button onPress={excluir.abrir} />  <ConfirmDialog {...excluir.dialogo} title="…" />
export function useConfirmacao(acao, { aoSucesso, aoErro } = {}) {
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const atual = useRef({});
  useEffect(() => { atual.current = { acao, aoSucesso, aoErro }; });

  const abrir = useCallback(() => setAberto(true), []);
  const fechar = useCallback(() => setAberto(false), []);
  const confirmar = useCallback(async () => {
    setCarregando(true);
    try {
      await atual.current.acao();
      setAberto(false);
      atual.current.aoSucesso?.();
    } catch (e) {
      setAberto(false);
      atual.current.aoErro?.(e);
    } finally {
      setCarregando(false);
    }
  }, []);

  const dialogo = useMemo(
    () => ({ visible: aberto, loading: carregando, onConfirm: confirmar, onCancel: fechar }),
    [aberto, carregando, confirmar, fechar],
  );
  return { abrir, dialogo };
}

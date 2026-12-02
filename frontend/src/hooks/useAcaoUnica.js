import { useCallback, useEffect, useRef } from 'react';

// Envolve uma ação assíncrona para que ela não rode duas vezes ao mesmo tempo: chamadas feitas
// enquanto a anterior não terminou (ex.: toque duplo num botão) são ignoradas.
export function useAcaoUnica(acao) {
  const emAndamento = useRef(false);
  const acaoAtual = useRef(acao);
  useEffect(() => { acaoAtual.current = acao; });

  return useCallback(async (...args) => {
    if (emAndamento.current) return undefined;
    emAndamento.current = true;
    try {
      return await acaoAtual.current(...args);
    } finally {
      emAndamento.current = false;
    }
  }, []);
}

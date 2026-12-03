import { useCallback, useEffect, useRef } from 'react';

// Protege carregamentos de dados contra respostas atrasadas: ignora a resposta se a tela já foi
// fechada (nada de setState em tela desmontada) ou se uma busca mais nova da mesma `chave` já foi feita
// (a resposta antiga não sobrescreve a nova). Uso:
//   const atual = useRespostaAtual();
//   atual('lista', api.exercicios(), setExercicios, (e) => setErro(e.message));
export function useRespostaAtual() {
  const montado = useRef(true);
  const versoes = useRef({});
  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);
  return useCallback((chave, promessa, aoOk, aoErro) => {
    const minha = (versoes.current[chave] = (versoes.current[chave] ?? 0) + 1);
    const vale = () => montado.current && versoes.current[chave] === minha;
    return promessa.then(
      (dados) => { if (vale()) aoOk?.(dados); },
      (erro) => { if (vale()) aoErro?.(erro); },
    );
  }, []);
}

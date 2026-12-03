// Cache das leituras da API (React Query). Cada tela pede seus dados por uma chave; ao voltar para uma
// aba, o que ainda está "fresco" vem do cache na hora, sem nova requisição. Qualquer gravação (POST/PUT/DELETE)
// marca todo o cache como velho: as telas abertas se atualizam ao voltar ao foco (ver hooks/useDados.js).
import { QueryClient } from '@tanstack/react-query';

export const TEMPO_FRESCO_MS = 30_000;
// Quanto tempo uma leitura sem tela usando continua guardada (e vai para o aparelho: ver offline/persistirCache.js)
export const GUARDAR_MS = 7 * 24 * 60 * 60 * 1000;

export const criarClienteCache = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: TEMPO_FRESCO_MS,
      gcTime: typeof window === 'undefined' ? Infinity : GUARDAR_MS,   // (fora do app, ex.: nos testes, um prazo longo seguraria o processo aberto)
      retry: 1,                      // uma nova tentativa; mais que isso esconderia por segundos que o servidor caiu
      retryDelay: 600,
      refetchOnWindowFocus: false,   // quem decide recarregar é a tela, ao ganhar foco
    },
  },
});

// Chaves das consultas: lista e detalhes ficam aqui para não se repetirem (e errarem) pelas telas
export const chaves = {
  perfil: ['perfil'],
  medidas: ['medidas'],
  progressoes: ['progressoes'],
  progressao: (exercicioId) => ['progressao', exercicioId],
  historico: (limite) => ['historico', limite],
  estatisticas: (semanas) => ['estatisticas', semanas],
  sessao: (id) => ['sessao', id],
  treinar: ['treinar'],
  treinos: ['treinos'],
  treino: (id) => ['treino', id],
  tipos: ['tipos'],
  exercicios: ['exercicios'],
};

// Marca tudo como velho sem recarregar agora (só o que a tela pedir ao ganhar foco volta ao servidor)
export const invalidarTudo = (cliente) => cliente.invalidateQueries({ refetchType: 'none' });

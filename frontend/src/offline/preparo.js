// Deixa no aparelho o que o app precisa para funcionar sem conexão: as telas principais e o detalhe de cada treino
// (é ele que abre ao iniciar um treino). Só busca o que já está velho (o mesmo prazo de frescor das telas).
import { api } from '../api.js';
import { chaves } from '../cache.js';

const COM_CACHE = [
  [chaves.treinar, api.treinar],
  [chaves.treinos, api.treinos],
  [chaves.tipos, api.tipos],
  [chaves.exercicios, api.exercicios],
  [chaves.perfil, api.perfil],
  [chaves.medidas, api.medidasCorporais],
  [chaves.progressoes, api.progressaoPerfil],
  [chaves.historico(30), () => api.historico(30)],
  [chaves.estatisticas(8), () => api.estatisticas(8)],
];

export async function prepararOffline(cliente) {
  await Promise.allSettled(COM_CACHE.map(([queryKey, queryFn]) => cliente.prefetchQuery({ queryKey, queryFn })));
  const treinos = cliente.getQueryData(chaves.treinos) ?? [];
  await Promise.allSettled(treinos.map((t) => cliente.prefetchQuery({ queryKey: chaves.treino(t.id), queryFn: () => api.treino(t.id) })));
}

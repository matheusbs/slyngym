// Camada de integração com o backend: TODA comunicação HTTP passa por aqui.
// No emulador Android use http://10.0.2.2:3001/api; num celular físico, o IP da sua máquina.
const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001/api';

// Só necessário quando a API roda com API_TOKEN (ex.: acesso pelo celular); vazio = sem token
const TOKEN = process.env.EXPO_PUBLIC_API_TOKEN || '';

const TEMPO_LIMITE_MS = 10000;

// fetch com tempo limite e mensagens legíveis no lugar do "Failed to fetch" do navegador
async function comTimeout(url, opcoes) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    return await fetch(url, { ...opcoes, signal: controle.signal });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'O servidor demorou demais para responder' : 'Não foi possível conectar ao servidor');
  } finally {
    clearTimeout(timer);
  }
}

// Converte a resposta em dados; lança Error com a mensagem da API quando o status não é 2xx
async function lerResposta(res) {
  if (res.status === 204) return null;                // DELETE bem-sucedido não tem corpo
  const dados = await res.json().catch(() => null);   // resposta que não é JSON (ex.: página de erro de um proxy)
  if (!res.ok) throw new Error(dados?.erro || `Erro HTTP ${res.status}`);
  return dados;
}

// Avisado a cada gravação bem-sucedida (POST/PUT/DELETE): o cache de dados usa para marcar o que já está velho
let aoGravar = null;
export const definirAoGravar = (funcao) => { aoGravar = funcao; };

async function req(caminho, { metodo = 'GET', corpo } = {}) {
  const dados = await lerResposta(await comTimeout(`${BASE_URL}${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(TOKEN && { Authorization: `Bearer ${TOKEN}` }) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  }));
  if (metodo !== 'GET') aoGravar?.();
  return dados;
}

export const api = {
  // Perfil
  perfil: () => req('/perfil'),
  medidasCorporais: () => req('/perfil/medidas'),
  treinoEmAndamento: () => req('/sessoes/andamento'),
  progressaoPerfil: () => req('/perfil/progressao'),
  salvarPerfil: (dados) => req('/perfil', { metodo: 'PUT', corpo: dados }),

  // Tipos de treino
  tipos: () => req('/tipos-treino'),
  criarTipo: (dados) => req('/tipos-treino', { metodo: 'POST', corpo: dados }),
  atualizarTipo: (id, dados) => req(`/tipos-treino/${id}`, { metodo: 'PUT', corpo: dados }),
  removerTipo: (id) => req(`/tipos-treino/${id}`, { metodo: 'DELETE' }),
  ativarTipo: (id) => req(`/tipos-treino/${id}/ativar`, { metodo: 'PUT' }),
  excluirGrupo: (id) => req(`/tipos-treino/${id}/grupo`, { metodo: 'DELETE' }),

  // Exercícios
  exercicios: () => req('/exercicios'),
  progressao: (id) => req(`/exercicios/${id}/progressao`),
  criarExercicio: (dados) => req('/exercicios', { metodo: 'POST', corpo: dados }),
  atualizarExercicio: (id, dados) => req(`/exercicios/${id}`, { metodo: 'PUT', corpo: dados }),
  removerExercicio: (id) => req(`/exercicios/${id}`, { metodo: 'DELETE' }),

  // Treinos
  treinos: () => req('/treinos'),
  treino: (id) => req(`/treinos/${id}`),
  criarTreino: (dados) => req('/treinos', { metodo: 'POST', corpo: dados }),
  renomearTreino: (id, nome) => req(`/treinos/${id}`, { metodo: 'PUT', corpo: { nome } }),
  reordenarTreino: (id, ids) => req(`/treinos/${id}/ordem`, { metodo: 'PUT', corpo: { ids } }),
  removerTreino: (id) => req(`/treinos/${id}`, { metodo: 'DELETE' }),
  adicionarExercicio: (treinoId, dados) =>
    req(`/treinos/${treinoId}/exercicios`, { metodo: 'POST', corpo: dados }),

  // Sessões: "treino do dia" recomendado, iniciar, concluir e cancelar
  treinar: () => req('/sessoes/treinar'),
  iniciarSessao: (treinoId) => req('/sessoes', { metodo: 'POST', corpo: { treino_id: treinoId } }),
  concluirSessao: (id) => req(`/sessoes/${id}/concluir`, { metodo: 'POST' }),
  cancelarSessao: (id) => req(`/sessoes/${id}`, { metodo: 'DELETE' }),
  historico: (limite = 10) => req(`/sessoes/historico?limite=${limite}`),
  estatisticas: (semanas = 8) => req(`/sessoes/estatisticas?semanas=${semanas}`),
  sessao: (id) => req(`/sessoes/${id}`),
  registrarSerie: (sessaoId, dados) => req(`/sessoes/${sessaoId}/series`, { metodo: 'POST', corpo: dados }),
  desfazerSerie: (sessaoId, serieId) => req(`/sessoes/${sessaoId}/series/${serieId}`, { metodo: 'DELETE' }),

  // Exercício dentro do treino + anotações de carga
  atualizarItem: (id, dados) => req(`/treino-exercicios/${id}`, { metodo: 'PUT', corpo: dados }),
  removerItem: (id) => req(`/treino-exercicios/${id}`, { metodo: 'DELETE' }),
  cargas: (itemId) => req(`/treino-exercicios/${itemId}/cargas`),
  anotarCarga: (itemId, dados) => req(`/treino-exercicios/${itemId}/cargas`, { metodo: 'POST', corpo: dados }),
  removerCarga: (cargaId) => req(`/treino-exercicios/cargas/${cargaId}`, { metodo: 'DELETE' }),
};

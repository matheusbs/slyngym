// Guarda as leituras da API (o cache do React Query) no aparelho, para o app abrir sem conexão já com os últimos dados vistos.
// Só entram consultas que terminaram com sucesso. Um cache guardado há mais de 14 dias ou de outra versão é ignorado.
import { dehydrate, hydrate } from '@tanstack/react-query';

export const CHAVE_CACHE = 'slyngym.cache';
const VERSAO = 1;
export const IDADE_MAXIMA_MS = 14 * 24 * 60 * 60 * 1000;

export function serializarCache(cliente, agora = Date.now()) {
  const estado = dehydrate(cliente, { shouldDehydrateQuery: (q) => q.state.status === 'success' });
  return JSON.stringify({ versao: VERSAO, salvoEm: agora, estado });
}

// Devolve true se havia um cache aproveitável e ele foi carregado em `cliente`
export function restaurarCache(cliente, texto, agora = Date.now()) {
  try {
    const guardado = JSON.parse(texto);
    if (guardado?.versao !== VERSAO || !(agora - guardado.salvoEm < IDADE_MAXIMA_MS)) return false;
    hydrate(cliente, guardado.estado);
    return true;
  } catch {
    return false;
  }
}

// Grava no aparelho depois que o cache mudar (esperando `esperaMs` sem novas mudanças) e ao esconder a página.
// Devolve a função que desfaz tudo.
export function persistirCache(cliente, gravar, { esperaMs = 1000 } = {}) {
  let timer = null;
  const salvar = () => { clearTimeout(timer); timer = null; gravar(serializarCache(cliente)); };
  const agendar = () => { if (!timer) timer = setTimeout(salvar, esperaMs); };
  const cancelar = cliente.getQueryCache().subscribe(agendar);
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && timer) salvar(); };
  const temPagina = typeof document !== 'undefined' && document.addEventListener;
  if (temPagina) document.addEventListener('visibilitychange', aoEsconder);
  return () => {
    cancelar();
    clearTimeout(timer);
    if (temPagina) document.removeEventListener('visibilitychange', aoEsconder);
  };
}

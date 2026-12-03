// Conexão e envio pendente. Gravações do treino (séries marcadas, cargas, treino concluído) passam por `enviar`:
// vão para a API na hora quando há conexão e, sem ela, ficam numa fila guardada no aparelho e seguem quando a rede volta.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { gravarPreferencia, lerPreferencia } from '../theme/preferencias';
import { enfileirar, novoId, processar, restaurarFila, serializarFila } from './fila';
import { prepararOffline } from './preparo';

const CHAVE_FILA = 'slyngym.fila';
const TENTAR_DE_NOVO_MS = 20_000;   // enquanto houver algo na fila
const PREPARO_MIN_MS = 60_000;      // no máximo uma recarga geral por minuto

const OfflineContext = createContext(null);
export const useOffline = () => useContext(OfflineContext);

const executar = (op) => {
  if (op.tipo === 'sessao') return api.importarSessao(op.corpo);
  if (op.tipo === 'item') return api.atualizarItem(op.itemId, op.dados);
  return api.anotarCarga(op.itemId, op.dados);
};

// Mostra já, nos treinos guardados no aparelho, o que foi gravado na fila (a API só confirma depois)
function refletirNoCache(cliente, op) {
  if (op.tipo === 'sessao') return;
  const ajuste = op.tipo === 'item' ? op.dados : { ultima_carga: op.dados.carga_kg };
  cliente.setQueriesData({ queryKey: ['treino'] }, (treino) => treino?.exercicios && ({
    ...treino,
    exercicios: treino.exercicios.map((e) => (e.id === op.itemId ? { ...e, ...ajuste } : e)),
  }));
}

export function OfflineProvider({ children }) {
  const cliente = useQueryClient();
  const [fila, setFila] = useState(() => restaurarFila(lerPreferencia(CHAVE_FILA)));
  const filaRef = useRef(fila);
  const [semRede, setSemRedeEstado] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const semRedeRef = useRef(semRede);
  const setSemRede = useCallback((v) => { semRedeRef.current = v; setSemRedeEstado(v); }, []);
  const [sincronizando, setSincronizando] = useState(false);
  const [recusadas, setRecusadas] = useState([]);   // treinos que a API recusou (não adianta tentar de novo)
  const aguardando = useRef(new Set());             // ids de operações cujo chamador recebe o erro na hora
  const cadeia = useRef(Promise.resolve());          // um envio de cada vez, na ordem

  const guardarFila = useCallback((nova) => {
    filaRef.current = nova;
    setFila(nova);
    gravarPreferencia(CHAVE_FILA, serializarFila(nova));
  }, []);

  const rodarFila = useCallback(async () => {
    const atual = filaRef.current;
    if (atual.length === 0) return { rejeitadas: [] };
    setSincronizando(true);
    try {
      const r = await processar(atual, executar);
      // tira só o que foi tratado, pela mesma operação (um ajuste que se juntou a ela durante o envio continua na fila)
      // o que chegou à API muda o histórico e a recomendação: atualiza as telas abertas ANTES de tirar os pendentes da lista,
      // para o treino não sumir do histórico por um instante
      if (r.enviadas.length) await cliente.invalidateQueries();
      const tratadas = new Set([...r.enviadas, ...r.rejeitadas.map((x) => x.op)]);
      guardarFila(filaRef.current.filter((o) => !tratadas.has(o)));
      setSemRede(r.interrompida);
      const surpresas = r.rejeitadas.filter((x) => x.op.tipo === 'sessao' && !aguardando.current.has(x.op.id));
      if (surpresas.length) setRecusadas((l) => [...l, ...surpresas.map(({ op, mensagem }) => `${op.meta?.treino_nome ?? 'Treino'}: ${mensagem}`)]);
      return r;
    } finally {
      setSincronizando(false);
    }
  }, [cliente, guardarFila, setSemRede]);

  // Envia o que está na fila agora. Várias chamadas seguidas esperam a sua vez.
  const sincronizar = useCallback(() => {
    const rodada = cadeia.current.then(rodarFila);
    cadeia.current = rodada.catch(() => {});
    return rodada;
  }, [rodarFila]);

  // Grava na API; sem conexão, guarda na fila. Resolve com { pendente } e só rejeita se a API recusar o valor.
  const enviar = useCallback(async (parcial) => {
    const { fila: nova, id } = enfileirar(filaRef.current, { id: novoId(), ...parcial });
    guardarFila(nova);
    const op = nova.find((o) => o.id === id);
    refletirNoCache(cliente, op);
    // sem rede conhecida: não faz o usuário esperar a tentativa (ela segue em segundo plano e a fila fica guardada)
    if (semRedeRef.current) { sincronizar(); return { pendente: true }; }
    aguardando.current.add(id);
    try {
      const r = await sincronizar();
      const recusa = r.rejeitadas.find((x) => x.op.id === id);
      if (recusa) throw new Error(recusa.mensagem);
      return { pendente: filaRef.current.some((o) => o.id === id) };
    } finally {
      aguardando.current.delete(id);
    }
  }, [cliente, guardarFila, sincronizar]);

  // Primeira abertura, volta da rede e volta ao app: envia a fila e atualiza as cópias locais
  const ultimoPreparo = useRef(0);
  useEffect(() => {
    const preparar = () => {
      if (Date.now() - ultimoPreparo.current < PREPARO_MIN_MS) return;
      ultimoPreparo.current = Date.now();
      prepararOffline(cliente);
    };
    const retomar = async () => { await sincronizar(); if (!filaRef.current.length) preparar(); };
    retomar();
    const aoVoltar = () => { setSemRede(false); retomar(); };
    const aoCair = () => setSemRede(true);
    const aoMostrar = () => { if (document.visibilityState === 'visible') retomar(); };
    const temJanela = typeof window !== 'undefined' && window.addEventListener;
    if (temJanela) {
      window.addEventListener('online', aoVoltar);
      window.addEventListener('offline', aoCair);
      document.addEventListener('visibilitychange', aoMostrar);
    }
    const timer = setInterval(() => { if (filaRef.current.length) sincronizar(); }, TENTAR_DE_NOVO_MS);
    // uma consulta que falhou por rede (ou deu certo) diz se o servidor está ao alcance
    const cancelar = cliente.getQueryCache().subscribe((e) => {
      if (e.type !== 'updated') return;
      if (e.action.type === 'error' && e.action.error?.rede) setSemRede(true);
      if (e.action.type === 'success') setSemRede(false);
    });
    return () => {
      clearInterval(timer);
      cancelar();
      if (temJanela) {
        window.removeEventListener('online', aoVoltar);
        window.removeEventListener('offline', aoCair);
        document.removeEventListener('visibilitychange', aoMostrar);
      }
    };
  }, [cliente, sincronizar, setSemRede]);

  const sessoesPendentes = useMemo(() => fila.filter((o) => o.tipo === 'sessao'), [fila]);
  const valor = useMemo(() => ({
    semRede, sincronizando, fila, sessoesPendentes, recusadas,
    enviar, sincronizar,
    limparRecusadas: () => setRecusadas([]),
  }), [semRede, sincronizando, fila, sessoesPendentes, recusadas, enviar, sincronizar]);

  return <OfflineContext.Provider value={valor}>{children}</OfflineContext.Provider>;
}


import { useCallback, useEffect, useRef, useState } from 'react';
import { LIMITES, NUMEROS } from '../limites';
import { useOffline } from '../offline/OfflineContext';
import { dataLocal } from '../offline/sessaoLocal';

const ESPERA_MS = 700;

// Campos ajustáveis com −/+ : limites e, quando vão para treino_exercicios, o nome da coluna na API
const CAMPOS = {
  series:     { ...LIMITES.series,     coluna: 'series' },
  repeticoes: { ...LIMITES.repeticoes, coluna: 'repeticoes' },
  descSerie:  { min: 0, max: 600, coluna: 'descanso_series_seg' },
  descExerc:  { min: 0, max: 900, coluna: 'descanso_exercicio_seg' },
  carga:      { min: NUMEROS.carga.min, max: NUMEROS.carga.max },   // vai para registros_carga, não para treino_exercicios
};

// Ajuste rápido (−/+) de um exercício do treino. Os valores locais respondem na hora e o salvamento
// é "debounced": só vai para a API quando o usuário para de tocar por um instante. Se a tela for
// fechada antes disso, o que estiver pendente é gravado na saída (em vez de se perder).
// A gravação passa pela fila offline: sem conexão ela espera no aparelho e segue quando a rede voltar.
//   observacao()        -> texto que acompanha o registro de carga
//   aoCargaRegistrada() -> chamado depois de gravar uma carga
//   aoSalvar()          -> chamado depois de qualquer gravação (para recarregar o treino)
//   aoErro(mensagem)    -> chamado com a mensagem de erro, ou null em caso de sucesso
export function useSalvamentoRapido(item, { observacao, aoCargaRegistrada, aoSalvar, aoErro }) {
  const [valores, setValores] = useState({
    series: item.series,
    repeticoes: Number(item.repeticoes),
    carga: item.ultima_carga ?? 0,
    descSerie: item.descanso_series_seg ?? 60,
    descExerc: item.descanso_exercicio_seg ?? 90,
  });
  const pendente = useRef({});   // { meta: { coluna: valor }, carga }  (só o que foi mexido)
  const timer = useRef(null);
  const { enviar } = useOffline();
  const retornos = useRef({});
  useEffect(() => { retornos.current = { observacao, aoCargaRegistrada, aoSalvar, aoErro, enviar }; });

  const gravar = useCallback(async () => {
    clearTimeout(timer.current);
    const { meta, carga } = pendente.current;
    if (!meta && carga == null) return;
    pendente.current = {};
    const r = retornos.current;
    try {
      if (meta) await r.enviar({ tipo: 'item', itemId: item.id, dados: meta });
      if (carga != null) {
        await r.enviar({ tipo: 'carga', itemId: item.id, dados: { carga_kg: carga, observacao: r.observacao(), data: dataLocal() } });
        r.aoCargaRegistrada(carga);
      }
      r.aoErro(null);
      r.aoSalvar();
    } catch (e) {
      r.aoErro(e.message);
    }
  }, [item.id]);

  // ao desmontar: grava o que ainda estava esperando o debounce
  useEffect(() => () => { gravar(); }, [gravar]);

  // Aplica um valor (vindo de −/+ ou digitado): respeita os limites e agenda o salvamento
  function definir(campo, bruto) {
    const { min, max, coluna } = CAMPOS[campo];
    const arredondado = campo === 'carga' ? Math.round(Number(bruto) * 100) / 100 : Math.round(Number(bruto));
    const novo = Math.min(max, Math.max(min, arredondado));
    setValores((v) => ({ ...v, [campo]: novo }));
    if (coluna) pendente.current.meta = { ...pendente.current.meta, [coluna]: novo };
    else pendente.current.carga = novo;
    clearTimeout(timer.current);
    timer.current = setTimeout(gravar, ESPERA_MS);
  }

  const ajustar = (campo, delta) => definir(campo, Number(valores[campo]) + delta);

  return { valores, ajustar, definir };
}

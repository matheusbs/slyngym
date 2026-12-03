// Fila de envio (outbox): gravações feitas sem conexão esperam aqui e seguem para a API, em ordem, quando a rede volta.
// Funções puras (sem React nem fetch): quem envia de verdade é passado em `executar`. Cada operação é um objeto simples:
//   { id, tipo: 'sessao', origem_id, corpo, meta }   treino concluído no aparelho (POST /sessoes/importar)
//   { id, tipo: 'item',   itemId, dados }            ajuste de séries/repetições/descansos (PUT /treino-exercicios/:id)
//   { id, tipo: 'carga',  itemId, dados }            anotação de carga (POST /treino-exercicios/:id/cargas)

// Acrescenta uma operação. Dois ajustes seguidos do mesmo exercício viram um só (o último valor de cada campo vence),
// e a mesma sessão (origem_id) não entra duas vezes. Devolve a fila nova e o id da operação que representa `op`.
export function enfileirar(fila, op) {
  if (op.tipo === 'item') {
    const anterior = fila.find((o) => o.tipo === 'item' && o.itemId === op.itemId);
    if (anterior) {
      return { fila: fila.map((o) => (o === anterior ? { ...o, dados: { ...o.dados, ...op.dados } } : o)), id: anterior.id };
    }
  }
  if (op.tipo === 'sessao') {
    const igual = fila.find((o) => o.tipo === 'sessao' && o.origem_id === op.origem_id);
    if (igual) return { fila, id: igual.id };
  }
  return { fila: [...fila, op], id: op.id };
}

// Falhas que valem a pena tentar de novo mais tarde: sem rede, tempo esgotado, servidor com problema ou limite de uso
const transitoria = (e) => e?.rede === true || e?.status >= 500 || e?.status === 408 || e?.status === 429;

// Envia a fila em ordem. Para na primeira falha transitória (o resto continua na fila, na mesma ordem).
// Uma recusa definitiva da API (4xx: o treino foi apagado, valor inválido...) tira a operação da fila e é devolvida em
// `rejeitadas` com o motivo: tentar de novo daria sempre o mesmo erro e travaria tudo que vem depois.
export async function processar(fila, executar) {
  const enviadas = [];
  const rejeitadas = [];
  let restante = [...fila];
  let interrompida = false;
  while (restante.length > 0) {
    const [op, ...resto] = restante;
    try {
      await executar(op);
      enviadas.push(op);
    } catch (e) {
      if (transitoria(e)) { interrompida = true; break; }
      rejeitadas.push({ op, mensagem: e?.message ?? 'Erro desconhecido' });
    }
    restante = resto;
  }
  return { restante, enviadas, rejeitadas, interrompida };
}

// Texto guardado no aparelho. Lê de volta só o que tem a forma de uma operação (qualquer outra coisa é descartada).
export const serializarFila = (fila) => JSON.stringify(fila);

export function restaurarFila(texto) {
  try {
    const fila = JSON.parse(texto);
    return Array.isArray(fila) ? fila.filter((o) => o && typeof o.id === 'string' && ['sessao', 'item', 'carga'].includes(o.tipo)) : [];
  } catch {
    return [];
  }
}

// Gera o id de uma operação (único o bastante para identificar itens da fila neste aparelho)
export const novoId = (prefixo = 'op') => `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

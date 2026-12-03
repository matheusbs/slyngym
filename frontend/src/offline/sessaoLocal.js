// Treino em andamento guardado no aparelho. Cada série marcada é registrada aqui na hora, sem depender da rede;
// ao concluir, o treino todo segue para a API de uma vez (POST /sessoes/importar), com o `origem_id` que impede duplicar.
import { novoId } from './fila.js';   // com .js: estes módulos também rodam nos testes, no Node

const dois = (n) => String(n).padStart(2, '0');

// "2026-12-02 18:30:00" no horário do aparelho (o mesmo formato que o servidor grava e que utils/datas.js lê)
export const dataHoraLocal = (d = new Date()) =>
  `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())} ${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;

// "2026-12-02" no horário do aparelho (data da anotação de carga)
export const dataLocal = (d = new Date()) => dataHoraLocal(d).slice(0, 10);

export function novaSessao(treino, agora = new Date()) {
  const origem = novoId('local');
  return {
    id: origem, origem_id: origem, local: true,
    treino_id: treino.id, treino_nome: treino.nome, divisao: treino.divisao ?? null, tipo_id: treino.tipo_id ?? null,
    iniciado_em: dataHoraLocal(agora),
    series: [],
  };
}

const doItem = (sessao, itemId) => sessao.series.filter((s) => s.treino_exercicio_id === itemId);

// Marca a próxima série de um exercício. Devolve a sessão nova (a anterior não muda). As mesmas regras do servidor:
// não passa do número de séries previstas e `numero` (a série que a tela acha estar marcando) evita contar um toque duplo.
export function registrarSerieLocal(sessao, { itemId, total, numero, carga_kg = null, repeticoes = null }) {
  const feitas = doItem(sessao, itemId).length;
  if (feitas >= total) throw new Error('Todas as séries deste exercício já foram registradas');
  if (numero != null && numero !== feitas + 1) throw new Error('Essa série já foi registrada');
  const serie = { id: `${itemId}-${feitas + 1}`, treino_exercicio_id: itemId, numero: feitas + 1, carga_kg, repeticoes };
  return { ...sessao, series: [...sessao.series, serie] };
}

// Desfaz a última série marcada de um exercício (só a última, como no servidor)
export function desfazerSerieLocal(sessao, serie) {
  const ultima = Math.max(0, ...doItem(sessao, serie.treino_exercicio_id).map((s) => s.numero));
  if (serie.numero !== ultima) throw new Error('Só dá para desfazer a última série registrada');
  return { ...sessao, series: sessao.series.filter((s) => s.id !== serie.id) };
}

// Treino sem nenhuma série marcada não vira histórico: cancele em vez de concluir
export const podeConcluir = (sessao) => sessao.series.length > 0;

// Corpo de POST /sessoes/importar (séries na ordem em que foram marcadas)
export const paraImportacao = (sessao, finalizadoEm = dataHoraLocal()) => ({
  origem_id: sessao.origem_id,
  treino_id: sessao.treino_id,
  iniciado_em: sessao.iniciado_em,
  finalizado_em: finalizadoEm,
  series: sessao.series.map(({ treino_exercicio_id, carga_kg, repeticoes }) => ({ treino_exercicio_id, carga_kg, repeticoes })),
});

export const CHAVE_SESSAO = 'slyngym.sessao';
export const serializarSessao = (sessao) => (sessao ? JSON.stringify(sessao) : '');

// Lê de volta a sessão guardada; texto vazio, quebrado ou de outra forma = nenhuma sessão
export function restaurarSessao(texto) {
  try {
    const s = JSON.parse(texto);
    const serieOk = (x) => x && Number.isInteger(x.treino_exercicio_id) && Number.isInteger(x.numero) && typeof x.id === 'string';
    const ok = s && typeof s.origem_id === 'string' && Number.isInteger(s.treino_id) && typeof s.iniciado_em === 'string'
      && Array.isArray(s.series) && s.series.every(serieOk);
    return ok ? { ...s, id: s.origem_id, local: true } : null;
  } catch {
    return null;
  }
}

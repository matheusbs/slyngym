// Validações reutilizadas pelas rotas. Todas lançam ErroHttp, então a rota fica só com o caminho feliz.
import { db } from './db.js';
import { ErroHttp } from './erros.js';

// Número inteiro (sem faixas como "8-12" nem texto como "30s") dentro de [min, max]. Devolve um Number.
export function inteiro(valor, rotulo, min = 1, max = Infinity) {
  if (!/^\d+$/.test(String(valor)) || Number(valor) < min || Number(valor) > max) {
    const regra = Number.isFinite(max) ? `entre ${min} e ${max}` : min >= 1 ? 'maior que zero' : 'maior ou igual a zero';
    throw new ErroHttp(400, `${rotulo} deve ser um número inteiro ${regra}`);
  }
  return Number(valor);
}

// Número decimal (aceita null/vazio = não informado) dentro de [min, max]. Devolve Number ou null.
export function decimalOpcional(valor, rotulo, min, max) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < min || n > max) throw new ErroHttp(400, `${rotulo} deve ser um número entre ${min} e ${max}`);
  return n;
}

// Só nomes desta lista entram no SQL (o nome da tabela não pode ser um parâmetro `?`)
const TABELAS = new Set(['treinos', 'tipos_treino', 'exercicios', 'sessoes_treino']);

// Garante que o registro existe; senão responde com o status e a mensagem dados (404 ou 400)
export function exigirExistente(tabela, id, status, mensagem) {
  if (!TABELAS.has(tabela)) throw new Error(`Tabela não permitida: ${tabela}`);
  if (!db.prepare(`SELECT 1 FROM ${tabela} WHERE id = ?`).get(id)) throw new ErroHttp(status, mensagem);
}

// Limites de séries e repetições, iguais aos do backend (backend/src/validacao.js: mantenha as duas listas iguais).
// A tela valida antes de enviar; o servidor valida de novo, porque a API também pode ser chamada de fora.
export const LIMITES = {
  series:     { rotulo: 'Séries',     min: 1, max: 20 },
  repeticoes: { rotulo: 'Repetições', min: 1, max: 100 },
};

// Tamanho máximo dos textos digitados (iguais aos de TEXTO em backend/src/validacao.js)
export const TEXTO = {
  nome: 60, grupo: 40, descricao: 200, objetivo: 40, observacao: 200, divisoes: 40, busca: 60,
};

// Faixas dos números digitados (iguais aos de NUMEROS no backend). `decimal`: aceita casas decimais.
export const NUMEROS = {
  idade:  { rotulo: 'Idade',  min: 10,  max: 120, inteiro: true },
  peso:   { rotulo: 'Peso',   min: 20,  max: 400 },
  altura: { rotulo: 'Altura', min: 100, max: 260 },
  carga:  { rotulo: 'Carga',  min: 0,   max: 1000, decimal: true },
};

export const mensagemLimite = ({ rotulo, min, max, decimal }) =>
  `${rotulo}: use ${decimal ? 'um valor' : 'um número inteiro'} de ${min} a ${max}`;

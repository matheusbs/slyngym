// Consultas SQL compartilhadas por mais de uma rota.

// Treinos com o nome do tipo e a quantidade de exercícios (JOIN + subconsulta)
export const TREINOS = `
  SELECT t.*, tt.nome AS tipo_nome,
         (SELECT COUNT(*) FROM treino_exercicios te WHERE te.treino_id = t.id AND te.ativo = 1) AS total_exercicios
  FROM treinos t
  JOIN tipos_treino tt ON tt.id = t.tipo_id
  ORDER BY tt.id, t.divisao, t.id
`;

// Um exercício do treino (repeticoes é guardada como texto no banco: devolve como número)
export const ITEM_TREINO = 'SELECT *, CAST(repeticoes AS INTEGER) AS repeticoes FROM treino_exercicios WHERE id = ?';

// Sessão com os dados do treino (acrescente WHERE/ORDER BY ao usar)
export const SESSAO = `
  SELECT s.id, s.treino_id, s.iniciado_em, s.finalizado_em, t.nome AS treino_nome, t.divisao, t.tipo_id
  FROM sessoes_treino s
  JOIN treinos t ON t.id = s.treino_id
`;

// Séries executadas de uma sessão (parâmetro: id da sessão)
export const SERIES = `
  SELECT id, treino_exercicio_id, numero, carga_kg, CAST(repeticoes AS INTEGER) AS repeticoes, executada_em
  FROM series_executadas WHERE sessao_id = ? ORDER BY id
`;

// Séries de uma sessão com o nome do exercício, na ordem do treino (parâmetro: id da sessão)
export const SERIES_COM_NOME = `
  SELECT te.id AS treino_exercicio_id, e.nome, e.grupo_muscular,
         se.numero, se.carga_kg, CAST(se.repeticoes AS INTEGER) AS repeticoes
  FROM series_executadas se
  JOIN treino_exercicios te ON te.id = se.treino_exercicio_id
  JOIN exercicios e ON e.id = te.exercicio_id
  WHERE se.sessao_id = ?
  ORDER BY te.ordem, te.id, se.numero
`;

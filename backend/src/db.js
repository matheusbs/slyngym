// Camada de dados: cria o banco SQLite (nativo do Node 22+, sem instalar nada),
// as tabelas e alguns dados de exemplo na primeira execução.
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const caminho = process.env.DB_PATH || fileURLToPath(new URL('../academia.db', import.meta.url));
export const db = new DatabaseSync(caminho);

db.exec('PRAGMA foreign_keys = ON');
// WAL: leitores não bloqueiam quem grava (e vice-versa); busy_timeout: em vez de "database is locked",
// espera até 5 s quando outro processo (ex.: npm run popular) está gravando
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA busy_timeout = 5000');

// Executa várias operações como uma só: ou tudo é gravado, ou nada (ROLLBACK em caso de erro)
export function transacao(fn) {
  db.exec('BEGIN');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

db.exec(`
  -- Perfil do usuário (app de um usuário só: sempre id = 1)
  CREATE TABLE IF NOT EXISTS perfil (
    id        INTEGER PRIMARY KEY CHECK (id = 1),
    nome      TEXT NOT NULL,
    idade     INTEGER,
    peso_kg   REAL,
    altura_cm REAL,
    objetivo  TEXT,
    percentual_gordura REAL    -- % de gordura corporal (massa livre de gordura e basal são calculados)
  );

  -- Evolução corporal: uma medida por dia (salvar o perfil de novo no mesmo dia atualiza a do dia)
  CREATE TABLE IF NOT EXISTS medidas_corporais (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    data               TEXT NOT NULL UNIQUE DEFAULT (date('now', 'localtime')),
    peso_kg            REAL NOT NULL,
    altura_cm          REAL,
    percentual_gordura REAL
  );

  -- Tipos de treino: Full Body, AB, ABC...
  CREATE TABLE IF NOT EXISTS tipos_treino (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nome      TEXT NOT NULL UNIQUE,
    descricao TEXT,
    divisoes  TEXT NOT NULL DEFAULT 'A'   -- ex.: 'A,B' ou 'A,B,C'
  );

  -- Catálogo de exercícios
  CREATE TABLE IF NOT EXISTS exercicios (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    nome           TEXT NOT NULL UNIQUE,
    grupo_muscular TEXT NOT NULL,
    ativo          INTEGER NOT NULL DEFAULT 1   -- 0 = arquivado (exclusão lógica: some do catálogo, o histórico fica)
  );

  -- Um treino (ex.: "Treino A - Superiores") pertence a um tipo
  CREATE TABLE IF NOT EXISTS treinos (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    nome     TEXT NOT NULL,
    tipo_id  INTEGER NOT NULL REFERENCES tipos_treino(id) ON DELETE RESTRICT,
    divisao  TEXT
  );

  -- Exercícios de um treino, com séries e repetições (relação N:N)
  CREATE TABLE IF NOT EXISTS treino_exercicios (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    treino_id    INTEGER NOT NULL REFERENCES treinos(id) ON DELETE CASCADE,
    exercicio_id INTEGER NOT NULL REFERENCES exercicios(id) ON DELETE RESTRICT,
    series       INTEGER NOT NULL DEFAULT 3,
    repeticoes   INTEGER NOT NULL DEFAULT 10, -- sempre um número inteiro (sem faixas)
    ordem        INTEGER NOT NULL DEFAULT 0,
    ativo        INTEGER NOT NULL DEFAULT 1,  -- 0 = removido do treino (exclusão lógica: séries e cargas antigas ficam)
    descanso_series_seg    INTEGER NOT NULL DEFAULT 60,  -- descanso entre cada série
    descanso_exercicio_seg INTEGER NOT NULL DEFAULT 90   -- descanso antes do próximo exercício
  );

  -- Anotações de carga (histórico) de cada exercício do treino
  CREATE TABLE IF NOT EXISTS registros_carga (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    treino_exercicio_id INTEGER NOT NULL REFERENCES treino_exercicios(id) ON DELETE CASCADE,
    data                TEXT NOT NULL DEFAULT (date('now', 'localtime')),
    carga_kg            REAL NOT NULL,
    observacao          TEXT
  );

  -- Sessões de treino: cada execução de um treino (finalizado_em NULL = em andamento)
  CREATE TABLE IF NOT EXISTS sessoes_treino (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    treino_id     INTEGER NOT NULL REFERENCES treinos(id) ON DELETE CASCADE,
    iniciado_em   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    finalizado_em TEXT
  );

  -- Séries executadas durante uma sessão (uma linha por série feita, com a carga e as reps do momento)
  CREATE TABLE IF NOT EXISTS series_executadas (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    sessao_id           INTEGER NOT NULL REFERENCES sessoes_treino(id) ON DELETE CASCADE,
    treino_exercicio_id INTEGER NOT NULL REFERENCES treino_exercicios(id) ON DELETE CASCADE,
    numero              INTEGER NOT NULL,
    carga_kg            REAL,
    repeticoes          INTEGER,
    executada_em        TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
`);

// Índices nas colunas usadas em JOIN/WHERE (SQLite não cria índice automático para chaves estrangeiras)
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_treinos_tipo          ON treinos(tipo_id);
  CREATE INDEX IF NOT EXISTS idx_te_treino             ON treino_exercicios(treino_id);
  CREATE INDEX IF NOT EXISTS idx_te_exercicio          ON treino_exercicios(exercicio_id);
  CREATE INDEX IF NOT EXISTS idx_carga_item_data       ON registros_carga(treino_exercicio_id, data);
  CREATE INDEX IF NOT EXISTS idx_sessoes_treino        ON sessoes_treino(treino_id);
  CREATE INDEX IF NOT EXISTS idx_sessoes_finalizado    ON sessoes_treino(finalizado_em);
  CREATE INDEX IF NOT EXISTS idx_series_sessao_item    ON series_executadas(sessao_id, treino_exercicio_id);
  CREATE INDEX IF NOT EXISTS idx_series_item           ON series_executadas(treino_exercicio_id);
`);

// Migração: bancos criados antes dos tempos de descanso ganham as duas colunas (com valores padrão)
const colunas = db.prepare('PRAGMA table_info(treino_exercicios)').all().map((c) => c.name);
if (!colunas.includes('descanso_series_seg'))
  db.exec('ALTER TABLE treino_exercicios ADD COLUMN descanso_series_seg INTEGER NOT NULL DEFAULT 60');
if (!colunas.includes('descanso_exercicio_seg'))
  db.exec('ALTER TABLE treino_exercicios ADD COLUMN descanso_exercicio_seg INTEGER NOT NULL DEFAULT 90');

// Migração: exclusão lógica. Exercícios do catálogo e itens de treino ganham a coluna `ativo` (1 = em uso)
if (!colunas.includes('ativo')) db.exec('ALTER TABLE treino_exercicios ADD COLUMN ativo INTEGER NOT NULL DEFAULT 1');
if (!db.prepare('PRAGMA table_info(exercicios)').all().some((c) => c.name === 'ativo'))
  db.exec('ALTER TABLE exercicios ADD COLUMN ativo INTEGER NOT NULL DEFAULT 1');

// Migração: treinos feitos offline chegam com um identificador gerado no aparelho (origem_id). O índice único
// faz o reenvio da mesma sessão (rede caiu antes da resposta) ser reconhecido em vez de duplicado.
if (!db.prepare('PRAGMA table_info(sessoes_treino)').all().some((c) => c.name === 'origem_id'))
  db.exec('ALTER TABLE sessoes_treino ADD COLUMN origem_id TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_sessoes_origem ON sessoes_treino(origem_id) WHERE origem_id IS NOT NULL');

// Migração: treinos feitos offline chegam com um identificador gerado no aparelho (origem_id). O índice único
// faz o reenvio da mesma sessão (a rede caiu antes da resposta) ser reconhecido em vez de duplicado.
if (!db.prepare('PRAGMA table_info(sessoes_treino)').all().some((c) => c.name === 'origem_id'))
  db.exec('ALTER TABLE sessoes_treino ADD COLUMN origem_id TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_sessoes_origem ON sessoes_treino(origem_id) WHERE origem_id IS NOT NULL');

// Migração: só um tipo de treino fica ativo por vez (índice único parcial garante). Bancos antigos ativam o tipo
// do último treino concluído; sem histórico, o primeiro tipo que já tem treino.
const colunasTipos = db.prepare('PRAGMA table_info(tipos_treino)').all().map((c) => c.name);
if (!colunasTipos.includes('ativo')) db.exec('ALTER TABLE tipos_treino ADD COLUMN ativo INTEGER NOT NULL DEFAULT 0');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_tipo_ativo_unico ON tipos_treino(ativo) WHERE ativo = 1');
if (!db.prepare('SELECT 1 FROM tipos_treino WHERE ativo = 1').get()) {
  const alvo = db.prepare(`SELECT t.tipo_id AS id FROM sessoes_treino s JOIN treinos t ON t.id = s.treino_id
                           WHERE s.finalizado_em IS NOT NULL ORDER BY s.finalizado_em DESC, s.id DESC LIMIT 1`).get()
    ?? db.prepare('SELECT tipo_id AS id FROM treinos ORDER BY tipo_id LIMIT 1').get()
    ?? db.prepare('SELECT id FROM tipos_treino ORDER BY id LIMIT 1').get();
  if (alvo) db.prepare('UPDATE tipos_treino SET ativo = 1 WHERE id = ?').run(alvo.id);
}

// Migração: bancos criados antes da composição corporal ganham a coluna de % de gordura
const colunasPerfil = db.prepare('PRAGMA table_info(perfil)').all().map((c) => c.name);
if (!colunasPerfil.includes('percentual_gordura'))
  db.exec('ALTER TABLE perfil ADD COLUMN percentual_gordura REAL');

// Migração: bancos criados antes do histórico corporal começam com a medida atual do perfil (se houver peso)
if (db.prepare('SELECT COUNT(*) AS n FROM medidas_corporais').get().n === 0)
  db.exec(`INSERT INTO medidas_corporais (peso_kg, altura_cm, percentual_gordura)
           SELECT peso_kg, altura_cm, percentual_gordura FROM perfil WHERE id = 1 AND peso_kg IS NOT NULL`);

// Migração (roda uma vez só, controlada por PRAGMA user_version): bancos antigos aceitavam faixas
// ('8-12') ou texto ('30s') em repeticoes. Passa a valer só o inteiro: primeiro número (8-12 → 8) ou 10.
if (db.prepare('PRAGMA user_version').get().user_version < 1) {
  transacao(() => {
    const atualizar = db.prepare('UPDATE treino_exercicios SET repeticoes = ? WHERE id = ?');
    for (const r of db.prepare('SELECT id, repeticoes FROM treino_exercicios').all()) {
      const n = parseInt(String(r.repeticoes).match(/\d+/)?.[0] ?? '10', 10) || 10;
      if (String(r.repeticoes) !== String(n)) atualizar.run(n, r.id);
    }
    db.exec('PRAGMA user_version = 1');
  });
}

// ---------- Dados de exemplo (só se o banco estiver vazio) ----------
const vazio = db.prepare('SELECT COUNT(*) AS n FROM exercicios').get().n === 0;

if (vazio) transacao(() => {
  db.prepare(`INSERT INTO perfil (id, nome, idade, peso_kg, altura_cm, objetivo, percentual_gordura)
              VALUES (1, 'Aluno', 25, 75, 175, 'Hipertrofia', 15)`).run();

  const tipo = db.prepare('INSERT INTO tipos_treino (nome, descricao, divisoes) VALUES (?, ?, ?)');
  tipo.run('Full Body', 'Corpo inteiro em uma única sessão', 'A');
  const ab = tipo.run('AB', 'A: superiores / B: inferiores', 'A,B').lastInsertRowid;
  tipo.run('ABC', 'A: peito e tríceps / B: costas e bíceps / C: pernas e ombros', 'A,B,C');
  db.prepare('UPDATE tipos_treino SET ativo = 1 WHERE id = ?').run(ab);   // o treino de exemplo é do AB

  const exercicios = [
    ['Supino reto', 'Peito'], ['Supino inclinado com halteres', 'Peito'], ['Crucifixo', 'Peito'],
    ['Puxada frontal', 'Costas'], ['Remada curvada', 'Costas'], ['Remada baixa', 'Costas'],
    ['Agachamento livre', 'Pernas'], ['Leg press 45°', 'Pernas'], ['Cadeira extensora', 'Pernas'],
    ['Mesa flexora', 'Pernas'], ['Stiff', 'Pernas'], ['Elevação pélvica', 'Glúteos'],
    ['Desenvolvimento com halteres', 'Ombros'], ['Elevação lateral', 'Ombros'],
    ['Rosca direta', 'Bíceps'], ['Rosca martelo', 'Bíceps'],
    ['Tríceps pulley', 'Tríceps'], ['Tríceps testa', 'Tríceps'],
    ['Panturrilha em pé', 'Panturrilha'], ['Prancha', 'Abdômen'], ['Abdominal crunch', 'Abdômen'],
  ];
  const insEx = db.prepare('INSERT INTO exercicios (nome, grupo_muscular) VALUES (?, ?)');
  const ids = {};
  for (const [nome, grupo] of exercicios) ids[nome] = insEx.run(nome, grupo).lastInsertRowid;

  const insTreino = db.prepare('INSERT INTO treinos (nome, tipo_id, divisao) VALUES (?, ?, ?)');
  const insItem = db.prepare(
    'INSERT INTO treino_exercicios (treino_id, exercicio_id, series, repeticoes, ordem) VALUES (?, ?, ?, ?, ?)'
  );
  const treinoA = insTreino.run('Treino A — Superiores', ab, 'A').lastInsertRowid;
  [['Supino reto', 4, 8], ['Puxada frontal', 4, 10], ['Desenvolvimento com halteres', 3, 10],
   ['Rosca direta', 3, 12], ['Tríceps pulley', 3, 12]]
    .forEach(([n, s, r], i) => insItem.run(treinoA, ids[n], s, r, i));

  const treinoB = insTreino.run('Treino B — Inferiores', ab, 'B').lastInsertRowid;
  [['Agachamento livre', 4, 8], ['Leg press 45°', 4, 12], ['Mesa flexora', 3, 12],
   ['Panturrilha em pé', 4, 15], ['Prancha', 3, 30]]
    .forEach(([n, s, r], i) => insItem.run(treinoB, ids[n], s, r, i));

  console.log('Banco criado com dados de exemplo.');
});

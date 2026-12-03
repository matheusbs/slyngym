// Limpa o banco e popula tudo de novo com uma simulação realista: perfil, 12 semanas de evolução corporal,
// catálogo de exercícios, tipos e treinos, e 8 semanas de treinos feitos (séries com cargas que progridem).
// Uso (na pasta backend):  npm run popular
// Antes de apagar, guarda uma cópia do banco atual em backups/academia.backup-AAAA-MM-DD-HHMMSS.db (pasta fora do Git;
// os dados de saúde ficam sem criptografia: apague as cópias antigas ou guarde-as em local protegido).
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, transacao } from './db.js';

// ---------- Datas (horário local, como o banco grava) ----------
const dois = (n) => String(n).padStart(2, '0');
const data = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const dataHora = (d) => `${data(d)} ${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
const somarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);

// Números "aleatórios" repetíveis: a mesma simulação toda vez que o script roda
let semente = 20261202;
const sorteio = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
const entre = (a, b) => a + sorteio() * (b - a);
const arredondar = (n, passo) => Math.round(n / passo) * passo;

// ---------- Cópia de segurança ----------
const agora = new Date();
const carimbo = `${data(agora)}-${dois(agora.getHours())}${dois(agora.getMinutes())}${dois(agora.getSeconds())}`;
const pastaBackups = fileURLToPath(new URL('../backups/', import.meta.url));
mkdirSync(pastaBackups, { recursive: true });
const arquivoBackup = `${pastaBackups}academia.backup-${carimbo}.db`;
db.exec(`VACUUM INTO '${arquivoBackup.replace(/'/g, "''")}'`);
console.log(`Cópia do banco atual: ${arquivoBackup}`);

// ---------- Dados da simulação ----------
const EXERCICIOS = [
  ['Supino reto', 'Peito'], ['Supino inclinado com halteres', 'Peito'], ['Crucifixo', 'Peito'], ['Crossover', 'Peito'],
  ['Puxada frontal', 'Costas'], ['Remada curvada', 'Costas'], ['Remada baixa', 'Costas'], ['Pulldown', 'Costas'],
  ['Agachamento livre', 'Pernas'], ['Leg press 45°', 'Pernas'], ['Cadeira extensora', 'Pernas'],
  ['Mesa flexora', 'Pernas'], ['Stiff', 'Pernas'], ['Afundo', 'Pernas'],
  ['Elevação pélvica', 'Glúteos'], ['Cadeira abdutora', 'Glúteos'],
  ['Desenvolvimento com halteres', 'Ombros'], ['Elevação lateral', 'Ombros'], ['Crucifixo inverso', 'Ombros'],
  ['Rosca direta', 'Bíceps'], ['Rosca martelo', 'Bíceps'], ['Rosca scott', 'Bíceps'],
  ['Tríceps pulley', 'Tríceps'], ['Tríceps testa', 'Tríceps'], ['Mergulho no banco', 'Tríceps'],
  ['Panturrilha em pé', 'Panturrilha'], ['Panturrilha sentado', 'Panturrilha'],
  ['Prancha', 'Abdômen'], ['Abdominal crunch', 'Abdômen'], ['Abdominal infra', 'Abdômen'],
];

const TIPOS = [
  { nome: 'Full Body', descricao: 'Corpo inteiro em uma única sessão', divisoes: 'A' },
  { nome: 'AB', descricao: 'A: superiores / B: inferiores', divisoes: 'A,B', ativo: true },
  { nome: 'ABC', descricao: 'A: peito e tríceps / B: costas e bíceps / C: pernas e ombros', divisoes: 'A,B,C' },
];

// [exercício, séries, repetições, carga inicial (kg), carga atual (kg), descanso entre séries, descanso após o exercício]
const TREINOS = [
  { tipo: 'Full Body', divisao: 'A', nome: 'Treino Full Body', itens: [
    ['Agachamento livre', 3, 10, 40, 40, 90, 120], ['Supino reto', 3, 10, 30, 30, 90, 120], ['Remada curvada', 3, 10, 30, 30, 90, 120],
    ['Desenvolvimento com halteres', 3, 12, 10, 10, 60, 90], ['Prancha', 3, 30, 0, 0, 45, 60]] },
  { tipo: 'AB', divisao: 'A', nome: 'Treino A — Superiores', itens: [
    ['Supino reto', 4, 8, 40, 52.5, 90, 120], ['Puxada frontal', 4, 10, 40, 52.5, 75, 105],
    ['Desenvolvimento com halteres', 3, 10, 14, 20, 75, 90], ['Remada baixa', 3, 10, 35, 45, 60, 90],
    ['Rosca direta', 3, 12, 15, 22.5, 60, 75], ['Tríceps pulley', 3, 12, 20, 30, 60, 75]] },
  { tipo: 'AB', divisao: 'B', nome: 'Treino B — Inferiores', itens: [
    ['Agachamento livre', 4, 8, 50, 72.5, 120, 150], ['Leg press 45°', 4, 12, 120, 180, 90, 120],
    ['Mesa flexora', 3, 12, 30, 42.5, 60, 90], ['Cadeira extensora', 3, 12, 30, 45, 60, 90],
    ['Elevação pélvica', 3, 10, 50, 80, 75, 90], ['Panturrilha em pé', 4, 15, 40, 60, 45, 60]] },
  { tipo: 'ABC', divisao: 'A', nome: 'Treino A — Peito e Tríceps', itens: [
    ['Supino reto', 4, 8, 40, 40, 90, 120], ['Supino inclinado com halteres', 3, 10, 14, 14, 75, 90],
    ['Crucifixo', 3, 12, 10, 10, 60, 90], ['Tríceps testa', 3, 10, 15, 15, 60, 75], ['Tríceps pulley', 3, 12, 20, 20, 60, 75]] },
  { tipo: 'ABC', divisao: 'B', nome: 'Treino B — Costas e Bíceps', itens: [
    ['Puxada frontal', 4, 10, 40, 40, 75, 105], ['Remada curvada', 4, 8, 30, 30, 90, 105],
    ['Remada baixa', 3, 10, 35, 35, 60, 90], ['Rosca direta', 3, 10, 15, 15, 60, 75], ['Rosca martelo', 3, 12, 10, 10, 60, 75]] },
  { tipo: 'ABC', divisao: 'C', nome: 'Treino C — Pernas e Ombros', itens: [
    ['Agachamento livre', 4, 8, 50, 50, 120, 150], ['Leg press 45°', 4, 12, 120, 120, 90, 120],
    ['Stiff', 3, 10, 30, 30, 75, 90], ['Desenvolvimento com halteres', 3, 10, 14, 14, 75, 90], ['Elevação lateral', 3, 15, 6, 6, 45, 60]] },
];

const SEMANAS_EVOLUCAO = 12;   // peso e gordura medidos de 7 em 7 dias
const SEMANAS_TREINO = 8;      // histórico de treinos feitos (tipo AB, o ativo)

// ---------- Limpar e popular, tudo numa transação ----------
transacao(() => {
  for (const tabela of ['series_executadas', 'sessoes_treino', 'registros_carga', 'treino_exercicios', 'treinos',
    'exercicios', 'tipos_treino', 'medidas_corporais', 'perfil']) db.exec(`DELETE FROM ${tabela}`);
  db.exec('DELETE FROM sqlite_sequence');   // os ids recomeçam do 1

  // Perfil e evolução corporal: perde ~5,7 kg e ~3 pontos de gordura em 12 semanas, com oscilação semanal
  const PESO_INICIAL = 108.0, PESO_ATUAL = 102.3, GORDURA_INICIAL = 32.0, GORDURA_ATUAL = 29.0, ALTURA = 177;
  const insMedida = db.prepare('INSERT INTO medidas_corporais (data, peso_kg, altura_cm, percentual_gordura) VALUES (?, ?, ?, ?)');
  let pesoFinal = PESO_ATUAL, gorduraFinal = GORDURA_ATUAL;
  for (let i = 0; i <= SEMANAS_EVOLUCAO; i++) {
    const t = i / SEMANAS_EVOLUCAO;
    const ultima = i === SEMANAS_EVOLUCAO;
    const peso = ultima ? PESO_ATUAL : arredondar(PESO_INICIAL + (PESO_ATUAL - PESO_INICIAL) * t + entre(-0.5, 0.5), 0.1);
    const gordura = ultima ? GORDURA_ATUAL : arredondar(GORDURA_INICIAL + (GORDURA_ATUAL - GORDURA_INICIAL) * t + entre(-0.3, 0.3), 0.1);
    insMedida.run(data(somarDias(hoje, -7 * (SEMANAS_EVOLUCAO - i))), peso, ALTURA, gordura);
    if (ultima) { pesoFinal = peso; gorduraFinal = gordura; }
  }
  db.prepare(`INSERT INTO perfil (id, nome, idade, peso_kg, altura_cm, objetivo, percentual_gordura)
              VALUES (1, 'Matheus', 36, ?, ?, 'Emagrecimento', ?)`).run(pesoFinal, ALTURA, gorduraFinal);

  // Catálogo e tipos
  const idExercicio = {};
  const insEx = db.prepare('INSERT INTO exercicios (nome, grupo_muscular) VALUES (?, ?)');
  for (const [nome, grupo] of EXERCICIOS) idExercicio[nome] = Number(insEx.run(nome, grupo).lastInsertRowid);

  const idTipo = {};
  const insTipo = db.prepare('INSERT INTO tipos_treino (nome, descricao, divisoes, ativo) VALUES (?, ?, ?, ?)');
  for (const t of TIPOS) idTipo[t.nome] = Number(insTipo.run(t.nome, t.descricao, t.divisoes, t.ativo ? 1 : 0).lastInsertRowid);

  // Treinos e seus exercícios
  const insTreino = db.prepare('INSERT INTO treinos (nome, tipo_id, divisao) VALUES (?, ?, ?)');
  const insItem = db.prepare(`INSERT INTO treino_exercicios (treino_id, exercicio_id, series, repeticoes, ordem, descanso_series_seg, descanso_exercicio_seg)
                              VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const treinosAB = {};   // divisão -> { id, itens: [{ id, series, reps, inicial, atual }] }
  for (const t of TREINOS) {
    const id = Number(insTreino.run(t.nome, idTipo[t.tipo], t.divisao).lastInsertRowid);
    const itens = t.itens.map(([nome, series, reps, inicial, atual, dSerie, dExerc], ordem) => ({
      id: Number(insItem.run(id, idExercicio[nome], series, reps, ordem, dSerie, dExerc).lastInsertRowid),
      nome, series, reps, inicial, atual,
    }));
    if (t.tipo === 'AB') treinosAB[t.divisao] = { id, itens };
  }

  // Histórico do tipo ativo (AB): seg A, ter B, qui A, sex B, com ~12% de faltas. Termina ontem.
  // A carga de cada exercício sobe em degraus a cada ~2 semanas, até a carga atual do treino.
  const insSessao = db.prepare('INSERT INTO sessoes_treino (treino_id, iniciado_em, finalizado_em) VALUES (?, ?, ?)');
  const insSerie = db.prepare(`INSERT INTO series_executadas (sessao_id, treino_exercicio_id, numero, carga_kg, repeticoes, executada_em)
                               VALUES (?, ?, ?, ?, ?, ?)`);
  const insCarga = db.prepare('INSERT INTO registros_carga (treino_exercicio_id, data, carga_kg, observacao) VALUES (?, ?, ?, ?)');
  const ultimaCarga = new Map();   // item -> carga da sessão anterior (para anotar quando muda)
  const DEGRAUS = 4;
  const divisaoDoDia = { 1: 'A', 2: 'B', 4: 'A', 5: 'B' };   // dia da semana -> divisão
  const OBSERVACOES = ['Subi a carga, últimas reps pesadas', 'Boa execução, sem dor', 'Última série até a falha', 'Aumentei 2,5 kg', 'Descanso curto, cansei mais'];
  let sessoes = 0, series = 0;

  for (let dia = -7 * SEMANAS_TREINO; dia <= -1; dia++) {
    const d = somarDias(hoje, dia);
    const divisao = divisaoDoDia[d.getDay()];
    if (!divisao || sorteio() < 0.12) continue;
    const { id: treinoId, itens } = treinosAB[divisao];
    const progresso = (dia + 7 * SEMANAS_TREINO) / (7 * SEMANAS_TREINO);         // 0 → 1
    const degrau = Math.min(DEGRAUS, Math.floor(progresso * (DEGRAUS + 1)));   // 0..4

    const inicio = new Date(d); inicio.setHours(18, Math.floor(entre(0, 40)), Math.floor(entre(0, 59)));
    let relogio = new Date(inicio);
    const sessaoId = Number(insSessao.run(treinoId, dataHora(inicio), dataHora(inicio)).lastInsertRowid);

    for (const item of itens) {
      const passo = (item.atual - item.inicial) / DEGRAUS;
      const carga = item.atual === 0 ? 0 : arredondar(item.inicial + passo * degrau, 0.5);
      const subiu = ultimaCarga.has(item.id) && carga > ultimaCarga.get(item.id);
      if (!ultimaCarga.has(item.id) || carga !== ultimaCarga.get(item.id)) {
        insCarga.run(item.id, data(d), carga, subiu && sorteio() < 0.5 ? OBSERVACOES[Math.floor(sorteio() * OBSERVACOES.length)] : null);
      }
      ultimaCarga.set(item.id, carga);
      for (let n = 1; n <= item.series; n++) {
        // Reps: normalmente a meta; quando a carga acabou de subir ou na última série, cai 1 ou 2
        let reps = item.reps;
        if (subiu && n >= item.series - 1) reps -= 1 + Math.floor(sorteio() * 2);
        else if (n === item.series && sorteio() < 0.35) reps -= 1;
        relogio = new Date(relogio.getTime() + Math.floor(entre(70, 130)) * 1000);
        insSerie.run(sessaoId, item.id, n, carga, Math.max(1, reps), dataHora(relogio));
        series++;
      }
      relogio = new Date(relogio.getTime() + Math.floor(entre(60, 100)) * 1000);   // troca de aparelho
    }
    db.prepare('UPDATE sessoes_treino SET finalizado_em = ? WHERE id = ?').run(dataHora(relogio), sessaoId);
    sessoes++;
  }
  console.log(`Perfil, ${SEMANAS_EVOLUCAO + 1} medidas corporais, ${EXERCICIOS.length} exercícios, ${TIPOS.length} tipos, ${TREINOS.length} treinos, ${sessoes} sessões e ${series} séries.`);
});

console.log('Banco populado com a simulação.');

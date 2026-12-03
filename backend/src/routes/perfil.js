import { Router } from 'express';
import { db } from '../db.js';
import { exerciciosComProgressao } from '../servicos/progressao.js';
import { decimalOpcional, numeroDe, texto } from '../validacao.js';

const router = Router();

// Composição corporal derivada (não é gravada, para nunca ficar defasada em relação a peso e % de gordura):
//   massa livre de gordura (kg) = peso × (1 − %gordura / 100)
//   taxa metabólica basal (kcal/dia) = 370 + 21,6 × massa livre de gordura   (Katch-McArdle)
function comComposicao(p) {
  if (!p) return null;
  const mlg = p.peso_kg && p.percentual_gordura != null ? p.peso_kg * (1 - p.percentual_gordura / 100) : null;
  return {
    ...p,
    massa_livre_gordura_kg: mlg == null ? null : Math.round(mlg * 10) / 10,
    basal_kcal: mlg == null ? null : Math.round(370 + 21.6 * mlg),
  };
}

// Cálculos de uma medida (peso, altura e % de gordura) - os mesmos usados no perfil atual
function derivar(m) {
  const imc = m.peso_kg && m.altura_cm ? m.peso_kg / (m.altura_cm / 100) ** 2 : null;
  const gorda = m.percentual_gordura != null ? m.peso_kg * (m.percentual_gordura / 100) : null;
  const livre = gorda == null ? null : m.peso_kg - gorda;
  return {
    ...m,
    imc: imc == null ? null : Math.round(imc * 10) / 10,
    massa_gorda_kg: gorda == null ? null : Math.round(gorda * 10) / 10,
    massa_livre_gordura_kg: livre == null ? null : Math.round(livre * 10) / 10,
    basal_kcal: livre == null ? null : Math.round(370 + 21.6 * livre),
  };
}

const buscar = () => comComposicao(db.prepare('SELECT * FROM perfil WHERE id = 1').get());

// GET /api/perfil -> dados do usuário (com massa livre de gordura e basal calculados)
router.get('/', (req, res) => {
  res.json(buscar());
});

// GET /api/perfil/progressao -> histórico de progressão de cargas do usuário: só exercícios com carga registrada
router.get('/progressao', (req, res) => {
  res.json(exerciciosComProgressao());
});

// GET /api/perfil/medidas -> evolução corporal (peso, IMC, composição e basal por dia, do mais antigo ao mais novo)
router.get('/medidas', (req, res) => {
  // As 365 medidas mais recentes (um ano), devolvidas da mais antiga para a mais nova
  res.json(db.prepare('SELECT * FROM (SELECT * FROM medidas_corporais ORDER BY data DESC LIMIT 365) ORDER BY data').all().map(derivar));
});

// PUT /api/perfil -> cria ou atualiza o perfil
router.put('/', (req, res) => {
  const { percentual_gordura } = req.body;
  const nome = texto(req.body.nome, 'nome', true);
  const objetivo = texto(req.body.objetivo, 'objetivo');
  const idade = numeroDe(req.body.idade, 'idade', true);
  const peso_kg = numeroDe(req.body.peso_kg, 'peso');
  const altura_cm = numeroDe(req.body.altura_cm, 'altura');
  const gordura = decimalOpcional(percentual_gordura, '% de gordura', 1, 70);

  db.prepare(`
    INSERT INTO perfil (id, nome, idade, peso_kg, altura_cm, objetivo, percentual_gordura)
    VALUES (1, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      nome = excluded.nome, idade = excluded.idade, peso_kg = excluded.peso_kg,
      altura_cm = excluded.altura_cm, objetivo = excluded.objetivo,
      percentual_gordura = excluded.percentual_gordura
  `).run(nome, idade, peso_kg, altura_cm, objetivo, gordura);

  // Guarda a medida de hoje no histórico (uma por dia: salvar de novo no mesmo dia atualiza)
  if (peso_kg) {
    db.prepare(`
      INSERT INTO medidas_corporais (peso_kg, altura_cm, percentual_gordura) VALUES (?, ?, ?)
      ON CONFLICT(data) DO UPDATE SET peso_kg = excluded.peso_kg, altura_cm = excluded.altura_cm,
                                      percentual_gordura = excluded.percentual_gordura
    `).run(peso_kg, altura_cm, gordura);
  }

  res.json(buscar());
});

export default router;

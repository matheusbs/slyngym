import { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../api';
import { chaves } from '../../cache';
import { Banner, Button, Card, Chips, NumberStepper } from '../../components';
import { useDados } from '../../hooks/useDados';
import { LIMITES, mensagemLimite } from '../../limites';
import { spacing, type } from '../../theme';

const SEM_EXERCICIOS = [];

// Formulário para adicionar um exercício do catálogo ao treino
export function AdicionarExercicio({ treinoId, onAdicionado }) {
  const { dados, erro: erroCatalogo } = useDados(chaves.exercicios, api.exercicios);
  const catalogo = dados ?? SEM_EXERCICIOS;
  const [grupo, setGrupo] = useState(null);
  const [exercicioId, setExercicioId] = useState(null);
  const [series, setSeries] = useState('3');
  const [reps, setReps] = useState('10');
  const [erro, setErro] = useState(null);

  const grupos = [...new Set(catalogo.map((e) => e.grupo_muscular))];

  async function adicionar() {
    const valido = (v, { min, max }) => /^\d+$/.test(String(v).trim()) && Number(v) >= min && Number(v) <= max;
    if (!valido(series, LIMITES.series)) return setErro(mensagemLimite(LIMITES.series));
    if (!valido(reps, LIMITES.repeticoes)) return setErro(mensagemLimite(LIMITES.repeticoes));
    try {
      await api.adicionarExercicio(treinoId, { exercicio_id: exercicioId, series: Number(series), repeticoes: Number(reps) });
      setExercicioId(null); setErro(null);
      onAdicionado();
    } catch (e) { setErro(e.message); }
  }

  return (
    <Card>
      <Text style={[type.h2, { marginBottom: spacing.md }]}>Adicionar exercício</Text>
      <Text style={[type.label, { marginBottom: spacing.sm }]}>Grupo muscular</Text>
      <Chips opcoes={grupos.map((g) => ({ valor: g, rotulo: g }))} valor={grupo} onChange={(g) => { setGrupo(g); setExercicioId(null); }} />
      {grupo && (
        <>
          <Text style={[type.label, { marginBottom: spacing.sm }]}>Exercício</Text>
          <Chips
            opcoes={catalogo.filter((e) => e.grupo_muscular === grupo).map((e) => ({ valor: e.id, rotulo: e.nome }))}
            valor={exercicioId}
            onChange={setExercicioId}
          />
        </>
      )}
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <NumberStepper style={{ flex: 1.3 }} label="Séries" value={series} onChange={setSeries} step={1} min={LIMITES.series.min} max={LIMITES.series.max} inteiro />
        <NumberStepper style={{ flex: 1.3 }} label="Repetições" value={reps} onChange={setReps} step={1} min={LIMITES.repeticoes.min} max={LIMITES.repeticoes.max} inteiro />
      </View>
      <Banner erro={erro ?? erroCatalogo} aoExpirar={() => setErro(null)} />
      <Button title="Adicionar ao treino" size="lg" full onPress={adicionar} disabled={!exercicioId} />
    </Card>
  );
}

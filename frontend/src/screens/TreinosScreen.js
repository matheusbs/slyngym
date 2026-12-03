// Tela principal (Dashboard): resumo + treinos agrupados por tipo + criação de treino.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Grade } from '../components/Grade';
import { useResponsivo } from '../hooks/useResponsivo';
import {
  Badge, Banner, Button, Card, Chips, EmptyState, ScreenHeader, SkeletonCard, Stat, TextField,
} from '../components';
import { TEXTO } from '../limites';
import { colors, radius, spacing, type } from '../theme';

export default function TreinosScreen({ onAbrir, definirAcao }) {
  const { colunas } = useResponsivo();
  const [treinos, setTreinos] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [form, setForm] = useState({ nome: '', tipo_id: null, divisao: null });
  const [msg, setMsg] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [formAberto, setFormAberto] = useState(false);

  // Duas requisições em paralelo com Promise.all
  const carregar = () =>
    Promise.all([api.treinos(), api.tipos()])
      .then(([t, ti]) => { setTreinos(t); setTipos(ti); })
      .catch((e) => setMsg({ erro: e.message }))
      .finally(() => setCarregando(false));
  useEffect(() => { carregar(); }, []);

  // Botão flutuante "+ Novo treino", fixo acima das abas enquanto o formulário está fechado
  useEffect(() => {
    if (!definirAcao) return undefined;
    definirAcao(formAberto ? null : { titulo: 'Novo treino', onPress: () => setFormAberto(true) });
    return () => definirAcao(null);
  }, [formAberto, definirAcao]);

  const tipoSelecionado = tipos.find((t) => t.id === form.tipo_id);

  async function criar() {
    try {
      const novo = await api.criarTreino(form);
      setForm({ nome: '', tipo_id: null, divisao: null });
      setMsg({});
      onAbrir(novo.id);          // já abre o treino para adicionar exercícios
    } catch (e) { setMsg({ erro: e.message }); }
  }

  // Agrupa os treinos pelo nome do tipo (Full Body, AB, ABC...)
  const porTipo = {};
  for (const t of treinos) (porTipo[t.tipo_nome] ??= []).push(t);
  const totalExercicios = treinos.reduce((soma, t) => soma + t.total_exercicios, 0);

  return (
    <View>
      <ScreenHeader
        eyebrow="SlynGym"
        title="Bora treinar?"
        subtitle="Escolha o treino para começar."
        right={formAberto && (
          <Button
            title="Fechar"
            icon="✕"
            variant="secondary"
            onPress={() => setFormAberto(false)}
            accessibilityLabel="Fechar cadastro de treino"
          />
        )}
      />

      {formAberto && (
        <Card>
          <Text style={[type.h2, { marginBottom: spacing.md }]}>Novo treino</Text>
          <TextField
            label="Nome"
            maxLength={TEXTO.nome}
            value={form.nome}
            onChangeText={(v) => setForm({ ...form, nome: v })}
            placeholder="Ex.: Treino C — Pernas"
          />
          <Text style={[type.label, { marginBottom: spacing.sm }]}>Tipo</Text>
          <Chips
            opcoes={tipos.map((t) => ({ valor: t.id, rotulo: t.nome }))}
            valor={form.tipo_id}
            onChange={(id) => setForm({ ...form, tipo_id: id, divisao: null })}
          />
          {tipoSelecionado && (
            <>
              <Text style={[type.label, { marginBottom: spacing.sm }]}>Divisão</Text>
              <Chips
                opcoes={tipoSelecionado.divisoes.split(',').map((d) => ({ valor: d.trim(), rotulo: d.trim() }))}
                valor={form.divisao}
                onChange={(d) => setForm({ ...form, divisao: d })}
              />
            </>
          )}
          <Button title="Criar treino" size="lg" full onPress={criar} disabled={!form.nome.trim() || !form.tipo_id} />
        </Card>
      )}

      <View style={s.resumo}>
        <Stat label="Treinos" value={carregando ? '–' : treinos.length} style={s.resumoItem} />
        <View style={s.divisor} />
        <Stat label="Exercícios" value={carregando ? '–' : totalExercicios} style={s.resumoItem} />
        <View style={s.divisor} />
        <Stat label="Tipos" value={carregando ? '–' : tipos.length} style={s.resumoItem} />
      </View>

      <Banner erro={msg.erro} />

      {carregando && (<><SkeletonCard /><SkeletonCard /></>)}

      {!carregando && treinos.length === 0 && !msg.erro && (
        <EmptyState
          title="Nenhum treino ainda"
          message="Crie seu primeiro treino e adicione os exercícios com séries e repetições."
          actionLabel="Criar treino"
          onAction={() => setFormAberto(true)}
        />
      )}

      {Object.entries(porTipo).map(([tipo, lista]) => (
        <View key={tipo} style={s.grupo}>
          <View style={s.grupoTopo}>
            <Text style={type.label}>{tipo}</Text>
            <Text style={type.caption}>{lista.length} treino(s)</Text>
          </View>
          <Grade colunas={colunas}>
          {lista.map((t) => (
            <Card key={t.id} onPress={() => onAbrir(t.id)} accessibilityLabel={`Abrir ${t.nome}`} style={s.treino}>
              <View style={s.tile}>
                <Text style={s.tileLetra}>{t.divisao || '•'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.title} numberOfLines={2}>{t.nome}</Text>
                <View style={s.treinoMeta}>
                  <Badge tone={t.total_exercicios ? 'neutral' : 'danger'}>
                    {t.total_exercicios ? `${t.total_exercicios} exercício(s)` : 'Sem exercícios'}
                  </Badge>
                </View>
              </View>
              <View style={s.ir}>
                <Text style={s.irTexto}>›</Text>
              </View>
            </Card>
          ))}
          </Grade>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  resumo: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.lg,
    marginBottom: spacing.xl,
  },
  resumoItem: { flex: 1, alignItems: 'center' },
  divisor: { width: 1, backgroundColor: colors.border },
  grupo: { marginBottom: spacing.lg },
  grupoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm },
  treino: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 88 },
  tile: {
    width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  tileLetra: { fontSize: 26, fontWeight: '800', color: colors.accent },
  treinoMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  ir: {
    width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised,
    alignItems: 'center', justifyContent: 'center',
  },
  irTexto: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: -2 },
});

// Tela principal (Dashboard): resumo + treinos agrupados por tipo + criação de treino.
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { api } from '../api';
import { Grade } from '../components/Grade';
import { useResponsivo } from '../hooks/useResponsivo';
import {
  Badge, Banner, Button, Card, Chips, ConfirmDialog, EmptyState, ScreenHeader, SkeletonCard, Stat, TextField,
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
  const [excluindo, setExcluindo] = useState(null);   // { id, nome, total } do grupo a excluir
  const [apagando, setApagando] = useState(false);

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

  const tipoAtivo = tipos.find((t) => t.ativo);

  // Só o tipo ativo recebe treinos novos: ao abrir o formulário ele já vem escolhido
  useEffect(() => {
    if (formAberto && tipoAtivo && form.tipo_id !== tipoAtivo.id) escolherTipo(tipoAtivo.id);
  }, [formAberto, tipoAtivo?.id]);

  async function excluirGrupo() {
    setApagando(true);
    try {
      await api.excluirGrupo(excluindo.id);
      setExcluindo(null);
      setMsg({ sucesso: `Grupo ${excluindo.nome} excluído` });
      setForm({ nome: '', tipo_id: null, divisao: null });
      await carregar();
    } catch (e) {
      setExcluindo(null);
      setMsg({ erro: e.message });
    } finally { setApagando(false); }
  }

  const tipoSelecionado = tipos.find((t) => t.id === form.tipo_id);
  const divisoesDoTipo = tipoSelecionado ? tipoSelecionado.divisoes.split(',').map((d) => d.trim()).filter(Boolean) : [];
  // Divisões do tipo que já têm treino ficam indisponíveis: cada sessão do tipo tem um só treino
  const ocupadas = new Set(treinos.filter((t) => t.tipo_id === form.tipo_id).map((t) => t.divisao));
  // As sessões se cadastram em ordem (A, depois B, depois C...): só a primeira livre está disponível
  const livres = divisoesDoTipo.filter((d) => !ocupadas.has(d));
  const proxima = livres[0] ?? null;

  const escolherTipo = (id) => {
    const t = tipos.find((x) => x.id === id);
    const ds = t.divisoes.split(',').map((d) => d.trim()).filter(Boolean);
    const proximaDoTipo = ds.find((d) => !treinos.some((x) => x.tipo_id === id && x.divisao === d)) ?? null;
    setForm({ ...form, tipo_id: id, divisao: proximaDoTipo });   // a próxima sessão já vem escolhida
  };

  async function criar() {
    try {
      const novo = await api.criarTreino(form);
      setForm({ nome: '', tipo_id: null, divisao: null });
      setMsg({});
      onAbrir(novo.id);          // já abre o treino para adicionar exercícios
    } catch (e) { setMsg({ erro: e.message }); }
  }

  // Um grupo por tipo (Full Body, AB, ABC...), mesmo sem treinos: é aqui que se ativa o tipo
  const grupos = tipos.map((t) => [t, treinos.filter((x) => x.tipo_id === t.id)]);

  // Só um tipo fica ativo por vez: ativar um desativa o outro
  async function ativar(id) {
    try {
      await api.ativarTipo(id);
      setMsg({});
      setForm({ nome: '', tipo_id: null, divisao: null });
      await carregar();
    } catch (e) { setMsg({ erro: e.message }); }
  }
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
            opcoes={tipos.map((t) => ({ valor: t.id, rotulo: t.nome, desabilitada: !t.ativo }))}
            valor={form.tipo_id}
            onChange={escolherTipo}
          />
          <Text style={[type.caption, { marginBottom: spacing.md }]}>
            {tipoAtivo
              ? `Só o tipo ativo (${tipoAtivo.nome}) recebe treinos novos. Para usar outro, ative-o no grupo dele, abaixo.`
              : 'Nenhum tipo ativo. Ative um grupo abaixo.'}
          </Text>
          {tipoSelecionado && (
            <>
              <Text style={[type.label, { marginBottom: spacing.sm }]}>
                {`Sessão (${divisoesDoTipo.length} no tipo ${tipoSelecionado.nome})`}
              </Text>
              <Chips
                opcoes={divisoesDoTipo.map((d) => ({ valor: d, rotulo: d, desabilitada: d !== proxima }))}
                valor={form.divisao}
                onChange={(d) => setForm({ ...form, divisao: d })}
              />
              {proxima && divisoesDoTipo.length > 1 && (
                <Text style={[type.caption, { marginBottom: spacing.md }]}>
                  As sessões são cadastradas em ordem: agora é a vez da {proxima}.
                </Text>
              )}
              {livres.length === 0 && (
                <Text style={[type.caption, { marginBottom: spacing.md }]}>
                  Todas as sessões deste tipo já têm treino. Escolha outro tipo ou adicione uma divisão em Tipos.
                </Text>
              )}
            </>
          )}
          <Button title="Criar treino" size="lg" full onPress={criar} disabled={!form.nome.trim() || !form.tipo_id || !form.divisao} />
        </Card>
      )}

      <View style={s.resumo}>
        <Stat label="Treinos" value={carregando ? '–' : treinos.length} style={s.resumoItem} />
        <View style={s.divisor} />
        <Stat label="Exercícios" value={carregando ? '–' : totalExercicios} style={s.resumoItem} />
        <View style={s.divisor} />
        <Stat label="Tipos" value={carregando ? '–' : tipos.length} style={s.resumoItem} />
      </View>

      <Banner {...msg} aoExpirar={() => setMsg({})} />

      {carregando && (<><SkeletonCard /><SkeletonCard /></>)}

      {!carregando && treinos.length === 0 && !msg.erro && (
        <EmptyState
          title="Nenhum treino ainda"
          message="Crie seu primeiro treino e adicione os exercícios com séries e repetições."
          actionLabel="Criar treino"
          onAction={() => setFormAberto(true)}
        />
      )}

      {grupos.map(([tp, lista]) => (
        <View key={tp.id} style={s.grupo}>
          <View style={s.grupoTopo}>
            <View style={s.grupoTitulo}>
              <Text style={type.label}>{tp.nome}</Text>
              <Switch
                value={!!tp.ativo}
                disabled={!!tp.ativo}   // sempre há um tipo ativo: para trocar, ligue o outro
                onValueChange={() => ativar(tp.id)}
                trackColor={{ false: colors.borderStrong, true: colors.accent }}
                thumbColor={tp.ativo ? colors.onAccent : colors.textSecondary}
                activeThumbColor={colors.onAccent}
                accessibilityLabel={tp.ativo ? `Tipo ${tp.nome} ativo` : `Ativar o tipo ${tp.nome}`}
                style={s.interruptor}
              />
              <Text style={[s.ativoRotulo, tp.ativo && { color: colors.accent }]}>{tp.ativo ? 'Ativo' : 'Inativo'}</Text>
            </View>
            <View style={s.grupoTitulo}>
              <Text style={type.caption}>{lista.length} treino(s)</Text>
              <Button
                title="Excluir grupo"
                variant="danger"
                onPress={() => setExcluindo({ id: tp.id, nome: tp.nome, total: lista.length })}
                accessibilityLabel={`Excluir o grupo ${tp.nome} e seus treinos`}
              />
            </View>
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

      <ConfirmDialog
        visible={!!excluindo}
        title={excluindo ? `Excluir o grupo ${excluindo.nome}?` : ''}
        message={excluindo
          ? (excluindo.total
              ? `O grupo e os ${excluindo.total} treino(s) dele serão excluídos de uma vez, com exercícios, cargas e histórico de treinos. Não dá para desfazer.`
              : 'O grupo, que não tem treinos, será excluído. Não dá para desfazer.')
          : ''}
        confirmLabel="Excluir grupo"
        destructive
        loading={apagando}
        onConfirm={excluirGrupo}
        onCancel={() => setExcluindo(null)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  interruptor: { transform: [{ scale: 0.75 }], marginHorizontal: -4 },
  ativoRotulo: { fontSize: 11, color: colors.textMuted },
  grupoTitulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  grupoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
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

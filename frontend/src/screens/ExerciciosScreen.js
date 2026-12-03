import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { Toque } from '../components/Toque';
import { Grade } from '../components/Grade';
import { useResponsivo } from '../hooks/useResponsivo';
import { Banner, Button, Card, Chips, ConfirmDialog, EmptyState, FaixaRolavel, ScreenHeader, SkeletonCard, TextField } from '../components';
import { TEXTO } from '../limites';
import { useDados } from '../hooks/useDados';
import { colors, radius, spacing, touch, type } from '../theme';

const SEM_EXERCICIOS = [];   // referência estável enquanto os dados não chegam

export default function ExerciciosScreen({ definirAcao, rodada }) {
  const { colunas } = useResponsivo();
  const { dados, erro: erroCarga, carregando, recarregar: carregar } = useDados(chaves.exercicios, api.exercicios, { rodada });
  const exercicios = dados ?? SEM_EXERCICIOS;
  const [grupo, setGrupo] = useState('Todos');
  const [busca, setBusca] = useState('');
  const [form, setForm] = useState({ nome: '', grupo_muscular: '' });
  const [msg, setMsg] = useState({});
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState(null);   // { id, nome, grupo_muscular } do exercício em edição (null = diálogo fechado)
  const [erroEdicao, setErroEdicao] = useState(null);
  const [salvando, setSalvando] = useState(false);

  // Botão flutuante "+ Novo exercício", fixo acima das abas enquanto o formulário está fechado
  useEffect(() => {
    if (!definirAcao) return undefined;
    definirAcao(formAberto ? null : { titulo: 'Novo exercício', onPress: () => setFormAberto(true) });
    return () => definirAcao(null);
  }, [formAberto, definirAcao]);

  // Grupos musculares derivados dos dados recebidos (sem nova requisição)
  const grupos = useMemo(() => [...new Set(exercicios.map((e) => e.grupo_muscular))], [exercicios]);

  // Filtro por grupo + busca por nome, feitos no próprio app
  const termo = busca.trim().toLowerCase();
  const filtrados = exercicios.filter((e) =>
    (grupo === 'Todos' || e.grupo_muscular === grupo) && (!termo || e.nome.toLowerCase().includes(termo)));
  const secoes = {};
  for (const e of filtrados) (secoes[e.grupo_muscular] ??= []).push(e);

  async function criar() {
    try {
      await api.criarExercicio(form);
      setForm({ nome: '', grupo_muscular: form.grupo_muscular });
      setMsg({ sucesso: 'Exercício cadastrado' });
      carregar();
    } catch (e) { setMsg({ erro: e.message }); }
  }

  const abrirEdicao = (e) => { setEditando({ id: e.id, nome: e.nome, grupo_muscular: e.grupo_muscular }); setErroEdicao(null); setMsg({}); };

  // PUT /api/exercicios/:id (a API recusa nome vazio, longo demais ou repetido)
  async function salvarEdicao() {
    setSalvando(true);
    try {
      await api.atualizarExercicio(editando.id, { nome: editando.nome, grupo_muscular: editando.grupo_muscular });
      setEditando(null);
      setMsg({ sucesso: 'Exercício atualizado' });
      carregar();
    } catch (e) {
      setErroEdicao(e.message);
    } finally { setSalvando(false); }
  }

  async function remover(id) {
    try { await api.removerExercicio(id); setMsg({}); carregar(); }
    catch (e) { setMsg({ erro: e.message }); }   // 409 se estiver em algum treino
  }

  return (
    <View>
      <ScreenHeader
        eyebrow="Catálogo"
        title="Exercícios"
        subtitle={carregando ? ' ' : `${exercicios.length} exercícios em ${grupos.length} grupos musculares`}
        right={formAberto && (
          <Button
            title="Fechar"
            icon="✕"
            variant="secondary"
            onPress={() => setFormAberto(false)}
            accessibilityLabel="Fechar cadastro de exercício"
          />
        )}
      />

      {formAberto && (
        <Card>
          <Text style={[type.h2, { marginBottom: spacing.md }]}>Novo exercício</Text>
          <TextField label="Nome" maxLength={TEXTO.nome} value={form.nome} onChangeText={(v) => setForm({ ...form, nome: v })} placeholder="Ex.: Levantamento terra" />
          <TextField label="Grupo muscular" maxLength={TEXTO.grupo} value={form.grupo_muscular} onChangeText={(v) => setForm({ ...form, grupo_muscular: v })} placeholder="Escolha abaixo ou digite um novo" />
          <Chips opcoes={grupos.map((g) => ({ valor: g, rotulo: g }))} valor={form.grupo_muscular} onChange={(v) => setForm({ ...form, grupo_muscular: v })} />
          <Button
            title="Cadastrar exercício"
            size="lg"
            full
            onPress={criar}
            disabled={!form.nome.trim() || !form.grupo_muscular.trim()}
          />
        </Card>
      )}

      <TextField maxLength={TEXTO.busca} value={busca} onChangeText={setBusca} placeholder="Buscar exercício..." style={{ marginBottom: spacing.md }} />
      {/* "Todos" fica fixo à esquerda; só os grupos musculares rolam */}
      <View style={s.filtros}>
        <Chips
          opcoes={[{ valor: 'Todos', rotulo: 'Todos' }]}
          valor={grupo}
          onChange={setGrupo}
          style={s.chipFixo}
        />
        <View style={s.divisor} />
        <FaixaRolavel style={s.faixa}>
          <Chips
            opcoes={grupos.map((g) => ({ valor: g, rotulo: g }))}
            valor={grupo}
            onChange={setGrupo}
            style={{ flexWrap: 'nowrap', marginBottom: 0 }}
          />
        </FaixaRolavel>
      </View>

      <Banner {...msg} erro={msg.erro ?? erroCarga} aoExpirar={() => setMsg({})} />

      {carregando && (<><SkeletonCard linhas={3} /><SkeletonCard linhas={3} /></>)}
      {!carregando && filtrados.length === 0 && (
        <EmptyState
          title="Nenhum exercício encontrado"
          message={termo ? `Nada com "${busca}" neste grupo.` : 'Toque em "+ Novo exercício" para cadastrar o primeiro.'}
          actionLabel={termo || grupo !== 'Todos' ? 'Limpar filtros' : undefined}
          onAction={() => { setBusca(''); setGrupo('Todos'); }}
        />
      )}

      {/* pesos: cada grupo pesa 1 (título) + o número de exercícios, para as colunas ficarem equilibradas */}
      <Grade colunas={colunas} pesos={Object.values(secoes).map((lista) => lista.length + 1)}>
      {Object.entries(secoes).map(([nomeGrupo, lista]) => (
        <View key={nomeGrupo} style={{ marginBottom: spacing.lg }}>
          <View style={s.secaoTopo}>
            <Text style={type.label}>{nomeGrupo}</Text>
            <Text style={type.caption}>{lista.length}</Text>
          </View>
          <Card style={s.lista}>
            {lista.map((e, i) => (
              <View key={e.id} style={[s.linha, i > 0 && s.linhaBorda]}>
                <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>{e.nome}</Text>
                <Toque
                  onPress={() => abrirEdicao(e)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${e.nome}`}
                  style={({ pressed }) => [s.apagar, pressed && { backgroundColor: colors.accentSoft }]}
                >
                  <Text style={s.apagarTexto}>✎</Text>
                </Toque>
                <Toque
                  onPress={() => remover(e.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir ${e.nome}`}
                  style={({ pressed }) => [s.apagar, pressed && { backgroundColor: colors.dangerSoft }]}
                >
                  <Text style={s.apagarTexto}>✕</Text>
                </Toque>
              </View>
            ))}
          </Card>
        </View>
      ))}
      </Grade>

      <ConfirmDialog
        visible={!!editando}
        title="Editar exercício"
        confirmLabel="Salvar"
        loading={salvando}
        onConfirm={salvarEdicao}
        onCancel={() => setEditando(null)}
      >
        {editando && (
          <>
            <TextField
              label="Nome" maxLength={TEXTO.nome} value={editando.nome} autoFocus selectTextOnFocus
              onChangeText={(v) => { setEditando({ ...editando, nome: v }); setErroEdicao(null); }}
              onSubmitEditing={salvarEdicao}
            />
            <TextField
              label="Grupo muscular" maxLength={TEXTO.grupo} value={editando.grupo_muscular}
              onChangeText={(v) => { setEditando({ ...editando, grupo_muscular: v }); setErroEdicao(null); }}
              onSubmitEditing={salvarEdicao}
            />
            <Chips opcoes={grupos.map((g) => ({ valor: g, rotulo: g }))} valor={editando.grupo_muscular} onChange={(v) => setEditando({ ...editando, grupo_muscular: v })} />
            {erroEdicao && <Banner erro={erroEdicao} aoExpirar={() => setErroEdicao(null)} />}
          </>
        )}
      </ConfirmDialog>
    </View>
  );
}

const s = StyleSheet.create({
  filtros: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  chipFixo: { marginBottom: 0 },
  divisor: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: spacing.sm },
  faixa: { flex: 1 },
  secaoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm },
  lista: { paddingVertical: 0, paddingRight: spacing.xs },
  linha: { flexDirection: 'row', alignItems: 'center', minHeight: touch.large },
  linhaBorda: { borderTopWidth: 1, borderTopColor: colors.border },
  apagar: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  apagarTexto: { fontSize: 16, color: colors.textMuted, fontWeight: '700' },
});

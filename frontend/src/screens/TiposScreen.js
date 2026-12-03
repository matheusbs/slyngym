import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Badge, Banner, Button, Card, EmptyState, ScreenHeader, SkeletonCard, TextField } from '../components';
import { TEXTO } from '../limites';
import { colors, radius, spacing, type } from '../theme';

const separar = (divisoes) => divisoes.split(',').map((d) => d.trim()).filter(Boolean);

// Campos compartilhados entre "Novo tipo" e "Editar tipo", com prévia das divisões
const camposDoTipo = (valores, definir) => (
  <>
    <TextField label="Nome" maxLength={TEXTO.nome} value={valores.nome} onChangeText={(v) => definir({ ...valores, nome: v })} placeholder="Ex.: ABCD, Push Pull Legs" />
    <TextField label="Descrição" maxLength={TEXTO.descricao} value={valores.descricao} onChangeText={(v) => definir({ ...valores, descricao: v })} placeholder="Opcional" />
    <TextField
      label="Divisões (separadas por vírgula)"
      value={valores.divisoes}
      maxLength={TEXTO.divisoes}
      onChangeText={(v) => definir({ ...valores, divisoes: v.replace(/[^\p{L}\p{N},\s]/gu, '') })}
      placeholder="A,B,C,D"
      autoCapitalize="characters"
    />
    {separar(valores.divisoes).length > 0 && (
      <View style={[s.divisoes, { marginTop: -spacing.sm, marginBottom: spacing.lg }]}>
        {separar(valores.divisoes).map((d, i) => (
          <View key={`${d}-${i}`} style={s.divisao}><Text style={s.divisaoTexto}>{d}</Text></View>
        ))}
      </View>
    )}
  </>
);

export default function TiposScreen({ definirAcao }) {
  const [tipos, setTipos] = useState([]);
  const [form, setForm] = useState({ nome: '', descricao: '', divisoes: '' });
  const [msg, setMsg] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [formAberto, setFormAberto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);   // id do tipo em edição (null = nenhum)
  const [edicao, setEdicao] = useState({ nome: '', descricao: '', divisoes: '' });

  const carregar = () =>
    api.tipos().then(setTipos).catch((e) => setMsg({ erro: e.message })).finally(() => setCarregando(false));
  useEffect(() => { carregar(); }, []);

  // Botão flutuante "+ Novo tipo", fixo acima das abas enquanto o formulário está fechado
  useEffect(() => {
    if (!definirAcao) return undefined;
    definirAcao(formAberto ? null : {
      titulo: 'Novo tipo',
      onPress: () => { setEditandoId(null); setMsg({}); setFormAberto(true); },
    });
    return () => definirAcao(null);
  }, [formAberto, definirAcao]);

  async function criar() {
    try {
      await api.criarTipo(form);
      setForm({ nome: '', descricao: '', divisoes: '' });
      setMsg({ sucesso: 'Tipo cadastrado' });
      setFormAberto(false);
      carregar();
    } catch (e) { setMsg({ erro: e.message }); }
  }

  function iniciarEdicao(t) {
    setEdicao({ nome: t.nome, descricao: t.descricao ?? '', divisoes: t.divisoes });
    setEditandoId(t.id);
    setFormAberto(false);
    setMsg({});
  }

  async function salvarEdicao() {
    try {
      await api.atualizarTipo(editandoId, edicao);
      setEditandoId(null);
      setMsg({ sucesso: 'Tipo atualizado' });
      carregar();
    } catch (e) { setMsg({ erro: e.message }); }   // 409 se o nome já existir
  }

  async function remover(id) {
    try { await api.removerTipo(id); setMsg({}); carregar(); }
    catch (e) { setMsg({ erro: e.message }); }   // 409 se houver treinos usando o tipo
  }

  return (
    <View>
      <ScreenHeader
        eyebrow="Configuração"
        title="Tipos de treino"
        subtitle="Como você divide a semana: Full Body, AB, ABC..."
        right={formAberto && (
          <Button
            title="Fechar"
            icon="✕"
            variant="secondary"
            onPress={() => setFormAberto(false)}
            accessibilityLabel="Fechar cadastro de tipo"
          />
        )}
      />

      {formAberto && (
        <Card>
          <Text style={[type.h2, { marginBottom: spacing.md }]}>Novo tipo</Text>
          {camposDoTipo(form, setForm)}
          <Button title="Cadastrar tipo" size="lg" full onPress={criar} disabled={!form.nome.trim()} />
        </Card>
      )}

      <Banner {...msg} aoExpirar={() => setMsg({})} />

      {carregando && (<><SkeletonCard /><SkeletonCard /></>)}
      {!carregando && tipos.length === 0 && !msg.erro && (
        <EmptyState title="Nenhum tipo cadastrado" message="Cadastre uma divisão de treino para organizar seus treinos." />
      )}

      {tipos.map((t) => (
        t.id === editandoId ? (
          <Card key={t.id} highlight>
            <Text style={[type.h2, { marginBottom: spacing.md }]}>Editar tipo</Text>
            {camposDoTipo(edicao, setEdicao)}
            <View style={s.acoesForm}>
              <Button title="Cancelar" variant="secondary" onPress={() => setEditandoId(null)} style={{ flex: 1 }} />
              <Button title="Salvar" onPress={salvarEdicao} disabled={!edicao.nome.trim()} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : (
          <Card key={t.id}>
            <View style={s.topo}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text style={type.h2}>{t.nome}</Text>
                  {!!t.ativo && <Badge tone="accent">Ativo</Badge>}
                </View>
                {!!t.descricao && <Text style={[type.caption, { marginTop: spacing.xs }]}>{t.descricao}</Text>}
              </View>
              <View style={{ gap: spacing.sm }}>
                <Button title="Editar" variant="secondary" onPress={() => iniciarEdicao(t)} accessibilityLabel={`Editar ${t.nome}`} />
              </View>
            </View>
            <View style={s.divisoes}>
              {separar(t.divisoes).map((d) => (
                <View key={d} style={s.divisao}><Text style={s.divisaoTexto}>{d}</Text></View>
              ))}
              <Text style={[type.caption, { alignSelf: 'center' }]}>
                {separar(t.divisoes).length} {separar(t.divisoes).length === 1 ? 'sessão' : 'sessões'}
              </Text>
            </View>
            <Button
              title="Excluir"
              variant="danger"
              onPress={() => remover(t.id)}
              accessibilityLabel={`Excluir ${t.nome}`}
              style={s.excluir}
            />
          </Card>
        )
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  divisoes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  divisao: {
    minWidth: 44, height: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md,
    backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center',
  },
  divisaoTexto: { fontSize: 18, fontWeight: '800', color: colors.accent },
  excluir: { alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: 0 },
  acoesForm: { flexDirection: 'row', gap: spacing.md },
});

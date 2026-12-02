import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Toque } from '../components/Toque';
import { dataHora, duracao } from '../utils/datas';
import { Banner, Card, Chips, ConfirmDialog, ScreenHeader, SkeletonCard, Stat, TextField } from '../components';
import { colors, formatarNumero, radius, spacing, type } from '../theme';

const OBJETIVOS = ['Hipertrofia', 'Emagrecimento', 'Força', 'Condicionamento', 'Saúde'];

// Campos que o usuário edita tocando na própria informação
const CAMPOS = {
  nome: { rotulo: 'Nome', teclado: 'default' },
  idade: { rotulo: 'Idade', unidade: 'anos', teclado: 'numeric', inteiro: true, max: 120 },
  peso_kg: { rotulo: 'Peso', unidade: 'kg', teclado: 'decimal-pad', max: 400 },
  altura_cm: { rotulo: 'Altura', unidade: 'cm', teclado: 'numeric', max: 260 },
  objetivo: { rotulo: 'Objetivo' },
};

// Converte o texto do campo em número (ou null se vazio) antes de enviar à API
const numero = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')));

// Faixas de IMC da OMS, só para dar contexto visual ao número
const faixaImc = (imc) =>
  imc < 18.5 ? 'Abaixo do peso' : imc < 25 ? 'Peso normal' : imc < 30 ? 'Sobrepeso' : 'Obesidade';

export default function PerfilScreen() {
  const [form, setForm] = useState({ nome: '', idade: '', peso_kg: '', altura_cm: '', objetivo: '' });
  const [msg, setMsg] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [historico, setHistorico] = useState(null);   // últimos treinos concluídos (null = carregando)

  // 1) Ao abrir a tela: GET /api/perfil
  useEffect(() => {
    api.perfil()
      .then((p) => p && setForm({
        nome: p.nome ?? '', objetivo: p.objetivo ?? '',
        idade: p.idade?.toString() ?? '', peso_kg: p.peso_kg?.toString() ?? '', altura_cm: p.altura_cm?.toString() ?? '',
      }))
      .catch((e) => setMsg({ erro: e.message }))
      .finally(() => setCarregando(false));
  }, []);

  // Últimos treinos concluídos: GET /api/sessoes/historico
  useEffect(() => {
    api.historico(10).then(setHistorico).catch(() => setHistorico([]));
  }, []);

  // Edição pontual: `editando` guarda o campo tocado e o valor digitado; null = diálogo fechado
  const [editando, setEditando] = useState(null);
  const [erroCampo, setErroCampo] = useState(null);
  const abrir = (campo) => { setEditando({ campo, valor: form[campo] }); setErroCampo(null); setMsg({}); };

  function validar({ campo, valor }) {
    const def = CAMPOS[campo];
    if (campo === 'nome') return valor.trim() ? null : 'Informe o nome';
    if (campo === 'objetivo') return null;
    if (valor === '') return null;                       // vazio limpa o dado
    const n = numero(valor);
    if (!Number.isFinite(n) || n <= 0) return `${def.rotulo} deve ser um número maior que zero`;
    if (def.inteiro && !Number.isInteger(n)) return `${def.rotulo} deve ser um número inteiro`;
    if (n > def.max) return `${def.rotulo} deve ser no máximo ${def.max}`;
    return null;
  }

  // PUT /api/perfil com o perfil inteiro, já com o campo alterado
  async function salvarCampo() {
    const problema = validar(editando);
    if (problema) { setErroCampo(problema); return; }
    const novo = { ...form, [editando.campo]: editando.campo === 'nome' ? editando.valor.trim() : editando.valor };
    setSalvando(true);
    try {
      await api.salvarPerfil({
        nome: novo.nome, objetivo: novo.objetivo,
        idade: numero(novo.idade), peso_kg: numero(novo.peso_kg), altura_cm: numero(novo.altura_cm),
      });
      setForm(novo);
      setEditando(null);
      setMsg({ sucesso: `${CAMPOS[editando.campo].rotulo} atualizado` });
    } catch (e) {
      setErroCampo(e.message);
    } finally {
      setSalvando(false);
    }
  }

  const peso = numero(form.peso_kg);
  const altura = numero(form.altura_cm);
  const imc = peso && altura ? Math.round((peso / (altura / 100) ** 2) * 10) / 10 : null;
  const iniciais = form.nome.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';

  if (carregando) {
    return (
      <View>
        <ScreenHeader eyebrow="Perfil" title="Meu perfil" />
        <SkeletonCard linhas={1} /><SkeletonCard linhas={4} />
      </View>
    );
  }

  return (
    <View>
      <ScreenHeader eyebrow="Perfil" title="Meu perfil" />

      <Card style={s.cartaoAtleta}>
        <View style={s.avatar}><Text style={s.avatarTexto}>{iniciais}</Text></View>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Toque
            onPress={() => abrir('nome')}
            accessibilityRole="button"
            accessibilityLabel={`Nome: ${form.nome || 'sem nome'}. Toque para editar`}
            style={({ pressed }) => [s.editavel, pressed && s.pressionado]}
          >
            <Text style={type.h2} numberOfLines={1}>{form.nome || 'Sem nome'}<Text style={s.lapis}>  ✎</Text></Text>
          </Toque>
          <Toque
            onPress={() => abrir('objetivo')}
            accessibilityRole="button"
            accessibilityLabel={`Objetivo: ${form.objetivo || 'não definido'}. Toque para editar`}
            style={({ pressed }) => [s.editavel, pressed && s.pressionado]}
          >
            <Text style={[type.caption, { color: colors.accent }]}>{form.objetivo || 'Defina um objetivo'}<Text style={s.lapis}>  ✎</Text></Text>
          </Toque>
        </View>
      </Card>

      <View style={s.metricas}>
        {[
          ['peso_kg', 'Peso', formatarNumero(peso), peso ? 'kg' : undefined],
          ['altura_cm', 'Altura', formatarNumero(altura), altura ? 'cm' : undefined],
          ['idade', 'Idade', formatarNumero(numero(form.idade)), numero(form.idade) ? 'anos' : undefined],
        ].map(([campo, rotulo, valor, unidade]) => (
          <Toque
            key={campo}
            onPress={() => abrir(campo)}
            accessibilityRole="button"
            accessibilityLabel={`${rotulo}: ${valor}${unidade ? ` ${unidade}` : ''}. Toque para editar`}
            style={({ pressed }) => [s.metrica, pressed && s.pressionado]}
          >
            <Stat label={rotulo} value={valor} unit={unidade} />
            <Text style={s.dica}>✎ editar</Text>
          </Toque>
        ))}
        <View style={s.metrica}>
          <Stat label="IMC" value={formatarNumero(imc)} accent={!!imc} />
          {imc && <Text style={[type.caption, { fontSize: 11 }]}>{faixaImc(imc)}</Text>}
        </View>
      </View>

      <Banner {...msg} />

      <Text style={[type.label, s.secao]}>Histórico de treinos</Text>
      {historico === null ? (
        <SkeletonCard linhas={3} />
      ) : historico.length === 0 ? (
        <Card>
          <Text style={type.body}>Nenhum treino concluído ainda.</Text>
          <Text style={[type.caption, { marginTop: spacing.xs }]}>Inicie um treino na aba Treinar e conclua para ele aparecer aqui.</Text>
        </Card>
      ) : (
        <View style={s.historico}>
          {historico.map((h, i) => (
            <View key={h.id} style={[s.itemHistorico, i > 0 && s.separador]}>
              <View style={{ flex: 1 }}>
                <Text style={type.title} numberOfLines={1}>{h.treino_nome}</Text>
                <Text style={type.caption}>{dataHora(h.iniciado_em)}</Text>
              </View>
              <View style={s.duracao}>
                <Text style={s.duracaoValor}>{duracao(h.duracao_seg)}</Text>
                {h.series_feitas > 0 && <Text style={type.caption}>{h.series_feitas} séries</Text>}
              </View>
            </View>
          ))}
        </View>
      )}

      <ConfirmDialog
        visible={!!editando}
        title={editando ? `Editar ${CAMPOS[editando.campo].rotulo.toLowerCase()}` : ''}
        confirmLabel="Salvar"
        loading={salvando}
        onConfirm={salvarCampo}
        onCancel={() => setEditando(null)}
      >
        {editando?.campo === 'objetivo' ? (
          <Chips
            opcoes={OBJETIVOS.map((o) => ({ valor: o, rotulo: o }))}
            valor={editando.valor}
            onChange={(v) => setEditando({ ...editando, valor: v })}
          />
        ) : editando && (
          <TextField
            label={CAMPOS[editando.campo].unidade ? `${CAMPOS[editando.campo].rotulo} (${CAMPOS[editando.campo].unidade})` : CAMPOS[editando.campo].rotulo}
            value={editando.valor}
            onChangeText={(v) => { setEditando({ ...editando, valor: v }); setErroCampo(null); }}
            keyboardType={CAMPOS[editando.campo].teclado}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={salvarCampo}
          />
        )}
        {erroCampo && <Banner erro={erroCampo} />}
      </ConfirmDialog>
    </View>
  );
}

const s = StyleSheet.create({
  cartaoAtleta: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTexto: { fontSize: 20, fontWeight: '800', color: colors.onAccent },
  secao: { marginTop: spacing.lg, marginBottom: spacing.md },
  historico: {
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  itemHistorico: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  separador: { borderTopWidth: 1, borderTopColor: colors.border },
  duracao: { alignItems: 'flex-end' },
  duracaoValor: { fontSize: 18, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] },
  metricas: {
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, paddingVertical: spacing.lg, marginBottom: spacing.md,
  },
  metrica: { flex: 1, alignItems: 'center', paddingVertical: spacing.xs, borderRadius: radius.md },
  pressionado: { backgroundColor: colors.accentSoft },
  editavel: { paddingVertical: 2, borderRadius: radius.sm },
  lapis: { fontSize: 13, color: colors.textMuted },
  dica: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  divisor: { width: 1, backgroundColor: colors.border },
});

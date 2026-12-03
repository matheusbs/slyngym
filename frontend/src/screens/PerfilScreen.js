import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { api } from '../api';
import { Toque } from '../components/Toque';
import { chaves } from '../cache';
import { EstatisticasHistorico } from './EstatisticasHistorico';
import { ProgressaoModal } from './ProgressaoModal';
import { SessaoModal } from './SessaoModal';
import { dataCurta, dataHora, duracao } from '../utils/datas';
import { Banner, Card, Chips, ConfirmDialog, DesfoqueVidro, GraficoLinha, GraficoPilha, ScreenHeader, SkeletonCard, Stat, TextField } from '../components';
import { useDados } from '../hooks/useDados';
import { NUMEROS, TEXTO } from '../limites';
import { colors, efeitoVidroWeb, estilo, formatarNumero, radius, sombraVidro, spacing, trocarEstilo, type } from '../theme';

const OBJETIVOS = ['Hipertrofia', 'Emagrecimento', 'Força', 'Condicionamento', 'Saúde'];

// Campos que o usuário edita tocando na própria informação
const CAMPOS = {
  nome: { rotulo: 'Nome', teclado: 'default', maxLength: TEXTO.nome },
  idade: { ...NUMEROS.idade, unidade: 'anos', teclado: 'numeric' },
  peso_kg: { ...NUMEROS.peso, unidade: 'kg', teclado: 'decimal-pad' },
  altura_cm: { ...NUMEROS.altura, unidade: 'cm', teclado: 'numeric' },
  percentual_gordura: { rotulo: '% de gordura', unidade: '%', teclado: 'decimal-pad', min: 1, max: 70 },
  objetivo: { rotulo: 'Objetivo' },
};

// Converte o texto do campo em número (ou null se vazio) antes de enviar à API
const numero = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')));

// Faixas de IMC da OMS, só para dar contexto visual ao número
const faixaImc = (imc) =>
  imc < 18.5 ? 'Abaixo do peso' : imc < 25 ? 'Peso normal' : imc < 30 ? 'Sobrepeso' : 'Obesidade';

const MAX_MEDIDAS = 20;

// Escolhe o gráfico: linha de peso, linha de IMC ou barras empilhadas (massa livre de gordura + massa gorda)
function Grafico({ serie, medidas }) {
  if (serie === 'peso') {
    return <GraficoLinha unidade="kg" pontos={medidas.map((m) => ({ rotulo: dataCurta(m.data), valor: m.peso_kg }))} />;
  }
  if (serie === 'imc') {
    const com = medidas.filter((m) => m.imc != null);
    return com.length === 0
      ? <Card><Text style={type.caption}>O IMC precisa de peso e altura.</Text></Card>
      : <GraficoLinha unidade="" pontos={com.map((m) => ({ rotulo: dataCurta(m.data), valor: m.imc }))} />;
  }
  const com = medidas.filter((m) => m.massa_livre_gordura_kg != null);
  return com.length === 0
    ? <Card><Text style={type.caption}>A composição precisa do % de gordura. Toque em &quot;% Gordura&quot; acima para informar.</Text></Card>
    : (
      <GraficoPilha
        dados={com.map((m) => ({ rotulo: dataCurta(m.data), a: m.massa_livre_gordura_kg, b: m.massa_gorda_kg }))}
        legenda={[{ nome: 'Massa livre de gordura', cor: colors.accent }, { nome: 'Massa gorda', cor: colors.warning }]}
      />
    );
}

export default function PerfilScreen({ rodada }) {
  const [form, setForm] = useState({ nome: '', idade: '', peso_kg: '', altura_cm: '', percentual_gordura: '', objetivo: '' });
  const [msg, setMsg] = useState({});
  const [salvando, setSalvando] = useState(false);
  const [serie, setSerie] = useState('peso');             // gráfico exibido: peso | imc | composicao
  const [verProgressao, setVerProgressao] = useState(null);
  const [verSessao, setVerSessao] = useState(null);       // treino do histórico aberto no detalhe

  // Cada bloco da tela tem a sua consulta (com cache): voltar para a aba não busca de novo o que ainda está fresco.
  // GET /api/perfil, /perfil/medidas (evolução corporal), /perfil/progressao (só exercícios com carga) e /sessoes/historico
  const perfilQ = useDados(chaves.perfil, api.perfil, { rodada });
  const medidasQ = useDados(chaves.medidas, api.medidasCorporais, { rodada });
  const progressaoQ = useDados(chaves.progressoes, api.progressaoPerfil, { rodada });
  const historicoQ = useDados(chaves.historico(30), () => api.historico(30), { rodada });
  // Em caso de falha cada lista aparece vazia (a falha do perfil vai para o aviso); undefined = ainda carregando
  const medidas = medidasQ.dados ?? (medidasQ.erro ? [] : undefined);
  const progressoes = progressaoQ.dados ?? (progressaoQ.erro ? [] : undefined);
  const historico = historicoQ.dados ?? (historicoQ.erro ? [] : undefined);
  const carregando = perfilQ.dados === undefined && !perfilQ.erro;
  const perfil = perfilQ.dados;
  const carregarMedidas = medidasQ.recarregar;

  // Quando o perfil chega (ou muda no servidor), preenche o formulário
  // (ajuste durante a renderização, em vez de um efeito: https://react.dev/learn/you-might-not-need-an-effect)
  const [perfilVisto, setPerfilVisto] = useState(null);
  if (perfil && perfil !== perfilVisto) {
    setPerfilVisto(perfil);
    setForm({
      nome: perfil.nome ?? '', objetivo: perfil.objetivo ?? '',
      idade: perfil.idade?.toString() ?? '', peso_kg: perfil.peso_kg?.toString() ?? '', altura_cm: perfil.altura_cm?.toString() ?? '',
      percentual_gordura: perfil.percentual_gordura?.toString() ?? '',
    });
  }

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
    if (def.min && n < def.min) return `${def.rotulo} deve ser no mínimo ${def.min}`;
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
        percentual_gordura: numero(novo.percentual_gordura),
      });
      setForm(novo);
      carregarMedidas();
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
  // Composição corporal (mesma fórmula do backend: Katch-McArdle), recalculada na hora ao editar peso ou % de gordura
  const gordura = numero(form.percentual_gordura);
  const mlgExata = peso && gordura ? peso * (1 - gordura / 100) : null;   // a basal usa o valor sem arredondar (igual ao backend)
  const mlg = mlgExata ? Math.round(mlgExata * 10) / 10 : null;
  const basal = mlgExata ? Math.round(370 + 21.6 * mlgExata) : null;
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
      <ScreenHeader
        eyebrow="Perfil"
        title="Meu perfil"
        right={(
          <View style={s.aparencia}>
            <Text style={s.aparenciaRotulo}>Tema</Text>
            <Switch
              value={estilo === 'vidro'}
              onValueChange={() => { if (!trocarEstilo()) setMsg({ sucesso: 'Reabra o app para aplicar.' }); }}
              trackColor={{ false: colors.borderStrong, true: colors.accent }}
              thumbColor={estilo === 'vidro' ? colors.onAccent : colors.textSecondary}
              activeThumbColor={colors.onAccent}   // web: o react-native-web usa esta prop para o botão ligado
              accessibilityLabel="Tema vidro"
              style={{ transform: [{ scale: 0.8 }] }}
            />
          </View>
        )}
      />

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
        <DesfoqueVidro />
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
            <Text style={s.dica}>✎</Text>
          </Toque>
        ))}
        <View style={s.metrica}>
          <Stat label="IMC" value={formatarNumero(imc)} accent={!!imc} />
          {imc && <Text style={[type.caption, { fontSize: 11 }]}>{faixaImc(imc)}</Text>}
        </View>
      </View>

      <View style={s.metricas}>
        <DesfoqueVidro />
        <Toque
          onPress={() => abrir('percentual_gordura')}
          accessibilityRole="button"
          accessibilityLabel={`% de gordura: ${formatarNumero(gordura)}${gordura ? ' por cento' : ''}. Toque para editar`}
          style={({ pressed }) => [s.metrica, pressed && s.pressionado]}
        >
          <Stat label="% Gordura" value={formatarNumero(gordura)} unit={gordura ? '%' : undefined} />
          <Text style={s.dica}>✎</Text>
        </Toque>
        <View style={s.metrica}>
          <Stat label="Massa livre" value={formatarNumero(mlg)} unit={mlg ? 'kg' : undefined} />
          <Text style={[type.caption, { fontSize: 11 }]}>de gordura</Text>
        </View>
        <View style={s.metrica}>
          <Stat label="Basal" value={formatarNumero(basal)} unit={basal ? 'kcal/dia' : undefined} accent={!!basal} />
          <Text style={[type.caption, { fontSize: 11 }]}>Katch-McArdle</Text>
        </View>
      </View>

      <Banner {...msg} erro={msg.erro ?? (perfil ? null : perfilQ.erro)} aoExpirar={() => setMsg({})} />

      <Text style={[type.label, s.secao]}>Evolução corporal</Text>
      {medidas === undefined ? (
        <SkeletonCard linhas={3} />
      ) : medidas.length === 0 ? (
        <Card>
          <Text style={type.body}>Nenhuma medida registrada ainda.</Text>
          <Text style={[type.caption, { marginTop: spacing.xs }]}>Informe o peso acima e a evolução começa a ser registrada.</Text>
        </Card>
      ) : (
        <>
          <Chips
            opcoes={[{ valor: 'peso', rotulo: 'Peso' }, { valor: 'imc', rotulo: 'IMC' }, { valor: 'composicao', rotulo: 'Composição' }]}
            valor={serie}
            onChange={setSerie}
          />
          <Grafico serie={serie} medidas={medidas.slice(-MAX_MEDIDAS)} />
          {medidas.length === 1 && (
            <Text style={[type.caption, s.dicaGrafico]}>Primeira medida registrada. Atualize peso ou % de gordura em outros dias para ver a evolução.</Text>
          )}
        </>
      )}

      <Text style={[type.label, s.secao]}>Progressão de cargas</Text>
      {progressoes === undefined ? (
        <SkeletonCard linhas={2} />
      ) : progressoes.length === 0 ? (
        <Card>
          <Text style={type.body}>Nenhuma carga registrada ainda.</Text>
          <Text style={[type.caption, { marginTop: spacing.xs }]}>Ajuste a carga de um exercício num treino e ele aparece aqui com a evolução.</Text>
        </Card>
      ) : (
        <View style={s.historico}>
          <DesfoqueVidro />
          <ScrollView style={s.listaRolavel} contentContainerStyle={s.listaConteudo} nestedScrollEnabled>
          {progressoes.map((p, i) => (
            <Toque
              key={p.id}
              onPress={() => setVerProgressao(p)}
              accessibilityRole="button"
              accessibilityLabel={`${p.nome}: ${formatarNumero(p.atual_kg)} quilos. Ver progressão`}
              style={({ pressed }) => [s.itemHistorico, i > 0 && s.separador, pressed && s.pressionado]}
            >
              <View style={{ flex: 1 }}>
                <Text style={type.title} numberOfLines={1}>{p.nome}</Text>
                <Text style={type.caption}>{p.grupo_muscular} · {p.dias_treinados} {p.dias_treinados === 1 ? 'dia' : 'dias'}</Text>
              </View>
              <View style={s.duracao}>
                <Text style={s.duracaoValor}>{formatarNumero(p.atual_kg)} kg</Text>
                <Text style={[type.caption, { color: p.variacao_kg > 0 ? colors.accent : p.variacao_kg < 0 ? colors.warning : colors.textMuted }]}>
                  {p.dias_treinados === 1 ? 'início' : p.variacao_kg === 0 ? '=' : `${p.variacao_kg > 0 ? '▲ +' : '▼ '}${formatarNumero(p.variacao_kg)} kg`}
                </Text>
              </View>
            </Toque>
          ))}
          </ScrollView>
        </View>
      )}
      <ProgressaoModal exercicio={verProgressao} onClose={() => setVerProgressao(null)} />

      <Text style={[type.label, s.secao]}>Estatísticas do histórico</Text>
      <EstatisticasHistorico rodada={rodada} />

      <Text style={[type.label, s.secao]}>Histórico de treinos</Text>
      {historico === undefined ? (
        <SkeletonCard linhas={3} />
      ) : historico.length === 0 ? (
        <Card>
          <Text style={type.body}>Nenhum treino concluído ainda.</Text>
          <Text style={[type.caption, { marginTop: spacing.xs }]}>Inicie um treino na aba Treinar e conclua para ele aparecer aqui.</Text>
        </Card>
      ) : (
        <View style={s.historico}>
          <DesfoqueVidro />
          <ScrollView style={s.listaRolavel} contentContainerStyle={s.listaConteudo} nestedScrollEnabled>
          {historico.map((h, i) => (
            <Toque
              key={h.id}
              onPress={() => setVerSessao(h)}
              accessibilityRole="button"
              accessibilityLabel={`${h.treino_nome}, ${dataHora(h.iniciado_em)}, ${duracao(h.duracao_seg)}. Ver detalhes`}
              style={({ pressed }) => [s.itemHistorico, i > 0 && s.separador, pressed && s.pressionado]}
            >
              <View style={{ flex: 1 }}>
                <Text style={type.title} numberOfLines={1}>{h.treino_nome}</Text>
                <Text style={type.caption}>{dataHora(h.iniciado_em)}</Text>
              </View>
              <View style={s.duracao}>
                <Text style={s.duracaoValor}>{duracao(h.duracao_seg)}</Text>
                {h.series_feitas > 0 && <Text style={type.caption}>{h.series_feitas} séries</Text>}
              </View>
            </Toque>
          ))}
          </ScrollView>
        </View>
      )}

      <SessaoModal sessao={verSessao} onClose={() => setVerSessao(null)} />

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
            maxLength={CAMPOS[editando.campo].maxLength ?? 8}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={salvarCampo}
          />
        )}
        {erroCampo && <Banner erro={erroCampo} aoExpirar={() => setErroCampo(null)} />}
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
    ...efeitoVidroWeb, ...sombraVidro(2), overflow: 'hidden',
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  // Listas com rolagem interna: cerca de 4 linhas visíveis (~66 px cada); o resto rola dentro do cartão
  // A barra encosta na borda direita do cartão (margem negativa cancela o respiro lateral do cartão)
  listaRolavel: { maxHeight: 270, marginRight: -spacing.lg },
  listaConteudo: { paddingRight: spacing.lg },
  itemHistorico: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  separador: { borderTopWidth: 1, borderTopColor: colors.border },
  duracao: { alignItems: 'flex-end' },
  duracaoValor: { fontSize: 18, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] },
  metricas: {
    ...efeitoVidroWeb, ...sombraVidro(2), overflow: 'hidden',
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, paddingVertical: spacing.lg, marginBottom: spacing.md,
  },
  metrica: { flex: 1, alignItems: 'center', paddingVertical: spacing.xs, borderRadius: radius.md },
  pressionado: { backgroundColor: colors.accentSoft },
  editavel: { paddingVertical: 2, borderRadius: radius.sm },
  lapis: { fontSize: 13, color: colors.textMuted },
  dica: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  // Discreto, no alto da tela: rótulo curto e interruptor pequeno
  aparencia: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm, opacity: 0.7 },
  aparenciaRotulo: { fontSize: 12, color: colors.textMuted },
  dicaGrafico: { marginTop: spacing.sm },
  divisor: { width: 1, backgroundColor: colors.border },
});

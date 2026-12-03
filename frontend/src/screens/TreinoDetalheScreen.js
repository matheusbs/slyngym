// Tela de Treino Ativo: exercícios com séries × reps, última carga e anotação de cargas.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Toque } from '../components/Toque';
import { Grade } from '../components/Grade';
import { useResponsivo } from '../hooks/useResponsivo';
import {
  Badge, Banner, Button, Card, Chips, ConfirmDialog, EmptyState, MiniStepper, NumberStepper, ScreenHeader, SkeletonCard, Stat, TextField,
} from '../components';
import { useRespostaAtual } from '../hooks/useRespostaAtual';
import { LIMITES, NUMEROS, TEXTO, mensagemLimite } from '../limites';
import { useAcaoUnica } from '../hooks/useAcaoUnica';
import { useConfirmacao } from '../hooks/useConfirmacao';
import { useSalvamentoRapido } from '../hooks/useSalvamentoRapido';
import { colors, formatarNumero, radius, spacing, touch, type } from '../theme';
import { paraData } from '../utils/datas';
import { formatarCronometro, formatarDescanso } from '../utils/tempo';

const formatarData = (iso) => iso.split('-').reverse().join('/');

// Variação em relação ao registro anterior (o histórico vem do mais recente para o mais antigo)
function Variacao({ atual, anterior }) {
  if (anterior == null) return <Text style={[s.variacao, { color: colors.textMuted }]}>início</Text>;
  const d = Math.round((atual - anterior) * 100) / 100;
  if (d === 0) return <Text style={[s.variacao, { color: colors.textSecondary }]}>=</Text>;
  return (
    <Text style={[s.variacao, { color: d > 0 ? colors.accent : colors.warning }]}>
      {d > 0 ? '▲ +' : '▼ '}{formatarNumero(d)}
    </Text>
  );
}

// Cronômetro do treino em andamento. Tem estado próprio: a cada segundo só ESTE componente
// re-renderiza (antes a tela inteira, com todos os exercícios, re-renderizava).
function CronometroTreino({ iniciadoEm }) {
  const inicio = paraData(iniciadoEm).getTime();
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text style={s.cronometro}>{formatarCronometro(Math.max(0, Math.floor((agora - inicio) / 1000)))}</Text>;
}

const SEM_SERIES = [];   // referência estável: evita re-render de itens sem séries marcadas

// Um exercício do treino: séries × repetições, última carga e o histórico de anotações
function ItemExercicioBase({ item, indice, onMudou, planejando, emSessao, seriesFeitas = [], onSerie, onDesfazer }) {
  const [aberto, setAberto] = useState(false);
  const [historico, setHistorico] = useState([]);
  const [carregandoHist, setCarregandoHist] = useState(false);
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState(null);
  const [registrado, setRegistrado] = useState(false);   // feedback visual nesta sessão
  const [sucesso, setSucesso] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const obsRef = useRef('');
  useEffect(() => { obsRef.current = obs; }, [obs]);

  // Ajuste rápido (−/+) direto no card: valores locais respondem na hora e o hook grava na API
  // quando o usuário para de tocar (ver hooks/useSalvamentoRapido.js).
  const { valores, ajustar, definir } = useSalvamentoRapido(item, {
    observacao: () => obsRef.current,
    aoCargaRegistrada: (kg) => {
      setObs(''); setRegistrado(true);
      setSucesso(`${formatarNumero(kg)} kg registrados`);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSucesso(null), 2500);
      if (aberto) carregarHistorico();
    },
    aoSalvar: onMudou,
    aoErro: setErro,
  });
  const { series, repeticoes: reps, carga, descSerie, descExerc } = valores;

  // Execução (só durante um treino em andamento): toque na próxima série ao terminá-la
  const totalSeries = Number(series);
  const feitas = seriesFeitas.length;
  // useAcaoUnica: toque duplo na série é ignorado até a resposta do servidor chegar
  const tocarSerie = useAcaoUnica(async (k) => {
    if (k === feitas + 1) await onSerie({ item, indice, numero: k, total: totalSeries, carga, reps, descSerie, descExerc });
    else if (k === feitas) await onDesfazer(seriesFeitas[feitas - 1]);   // desfaz a última marcada
  });

  // Remover o exercício apaga também as séries já executadas dele nas sessões antigas: pede confirmação
  const remocao = useConfirmacao(() => api.removerItem(item.id), {
    aoSucesso: onMudou,
    aoErro: (e) => setErro(e.message),
  });

  const carregarHistorico = () => {
    setCarregandoHist(true);
    return api.cargas(item.id)
      .then(setHistorico)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregandoHist(false));
  };

  function alternar() {
    if (!aberto) {
      carregarHistorico();   // só busca o histórico quando o usuário abre
    }
    setAberto(!aberto);
  }

  async function apagarCarga(id) {
    try {
      await api.removerCarga(id);
      carregarHistorico();
      onMudou();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <Card highlight={registrado} style={s.item}>
      <Toque
        onPress={alternar}
        disabled={planejando}   // no planejamento tudo fica à vista: não há o que expandir
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        accessibilityLabel={`${item.nome}, ${item.series} séries de ${item.repeticoes}`}
        style={({ pressed }) => [s.itemTopo, pressed && { opacity: 0.8 }]}
      >
        <View style={s.itemCabecalho}>
          <Text style={[s.indice, registrado && { color: colors.accent }]}>
            {registrado ? '✓' : String(indice + 1).padStart(2, '0')}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={type.title}>{item.nome}</Text>
            <View style={s.badges}>
              <Badge>{item.grupo_muscular}</Badge>
              {registrado && <Badge tone="accent">Registrado</Badge>}
            </View>
          </View>
          {!planejando && <Text style={s.chevron}>{aberto ? '▴' : '▾'}</Text>}
        </View>
      </Toque>

      <View style={s.numeros}>
        <MiniStepper
          label="Séries" value={series} onEditar={(n) => definir('series', n)} teclado="number-pad" limites={LIMITES.series}
          onMinus={() => ajustar('series', -1)} onPlus={() => ajustar('series', 1)}
          labelMinus={`Diminuir séries de ${item.nome}`} labelPlus={`Aumentar séries de ${item.nome}`}
        />
        <MiniStepper
          label="Reps" value={reps} onEditar={(n) => definir('repeticoes', n)} teclado="number-pad" limites={LIMITES.repeticoes}
          onMinus={() => ajustar('repeticoes', -1)} onPlus={() => ajustar('repeticoes', 1)}
          labelMinus={`Diminuir repetições de ${item.nome}`} labelPlus={`Aumentar repetições de ${item.nome}`}
        />
        {planejando && (
          <>
            <MiniStepper
              label="Descanso entre séries" value={formatarDescanso(descSerie)}
              onMinus={() => ajustar('descSerie', -15)} onPlus={() => ajustar('descSerie', 15)}
              labelMinus={`Diminuir descanso entre séries de ${item.nome}`} labelPlus={`Aumentar descanso entre séries de ${item.nome}`}
            />
            <MiniStepper
              label="Descanso entre exercícios" value={formatarDescanso(descExerc)}
              onMinus={() => ajustar('descExerc', -15)} onPlus={() => ajustar('descExerc', 15)}
              labelMinus={`Diminuir descanso entre exercícios após ${item.nome}`} labelPlus={`Aumentar descanso entre exercícios após ${item.nome}`}
            />
          </>
        )}
        {!planejando && (
          <MiniStepper
            label="Carga" value={formatarNumero(carga)} unit="kg" accent={Number(carga) > 0}
            onEditar={(n) => definir('carga', n)} limites={NUMEROS.carga}
            onMinus={() => ajustar('carga', -2.5)} onPlus={() => ajustar('carga', 2.5)}
            labelMinus={`Diminuir carga de ${item.nome}`} labelPlus={`Aumentar carga de ${item.nome}`}
          />
        )}
      </View>
      {emSessao && (
        <View style={s.execucao}>
          <Text style={[s.execucaoRotulo, feitas >= totalSeries && { color: colors.accent }]}>
            {feitas >= totalSeries ? '✓ EXERCÍCIO CONCLUÍDO' : `SÉRIES FEITAS: ${feitas} DE ${totalSeries}`}
          </Text>
          <View style={s.chipsSeries}>
            {Array.from({ length: Math.max(totalSeries, feitas) }, (_, i) => i + 1).map((k) => {
              const feita = k <= feitas;
              const proxima = k === feitas + 1;
              return (
                <Toque
                  key={k}
                  onPress={() => tocarSerie(k)}
                  accessibilityRole="button"
                  accessibilityLabel={feita ? `Série ${k} feita${k === feitas ? ', toque para desfazer' : ''}` : `Marcar série ${k} como feita`}
                  style={({ pressed }) => [s.chipSerie, feita && s.chipSerieFeita, proxima && s.chipSerieProxima, pressed && { opacity: 0.8 }]}
                >
                  <Text style={[s.chipSerieTexto, feita && { color: colors.onAccent }, proxima && { color: colors.accent }]}>
                    {feita ? '✓' : k}
                  </Text>
                </Toque>
              );
            })}
          </View>
        </View>
      )}
      {!planejando && <Text style={s.descansoResumo}>
        ⏱  {formatarDescanso(descSerie)} entre séries  ·  {formatarDescanso(descExerc)} entre exercícios
      </Text>}
      {!aberto && <Banner erro={erro} sucesso={sucesso} aoExpirar={() => { setErro(null); setSucesso(null); }} />}

      {planejando && (
        <View style={s.rodapePlano}>
          <Button
            title="Remover exercício do treino"
            variant="danger"
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
            onPress={remocao.abrir}
          />
        </View>
      )}

      {aberto && (
        <View style={s.painel}>
          <Text style={[type.label, { marginBottom: spacing.xs }]}>Descanso</Text>
          <MiniStepper
            label="Entre séries" value={formatarDescanso(descSerie)}
            onMinus={() => ajustar('descSerie', -15)} onPlus={() => ajustar('descSerie', 15)}
            labelMinus={`Diminuir descanso entre séries de ${item.nome}`} labelPlus={`Aumentar descanso entre séries de ${item.nome}`}
          />
          <MiniStepper
            label="Entre exercícios" value={formatarDescanso(descExerc)}
            onMinus={() => ajustar('descExerc', -15)} onPlus={() => ajustar('descExerc', 15)}
            labelMinus={`Diminuir descanso entre exercícios após ${item.nome}`} labelPlus={`Aumentar descanso entre exercícios após ${item.nome}`}
          />
          {!planejando && (
            <>
            <View style={{ height: spacing.lg }} />
            <TextField label="Observação (vai junto no próximo ajuste de carga)" value={obs} onChangeText={setObs} maxLength={TEXTO.observacao} placeholder="Ex.: última série falhou na 8ª" />
            <Banner erro={erro} sucesso={sucesso} aoExpirar={() => { setErro(null); setSucesso(null); }} />
            <View style={s.historicoTopo}>
              <Text style={type.label}>Histórico</Text>
              {historico.length > 0 && <Text style={type.caption}>{historico.length} registro(s)</Text>}
            </View>
  
            {carregandoHist && historico.length === 0 ? (
              <View style={[s.linhaHist, { opacity: 0.5 }]}><Text style={type.caption}>Carregando…</Text></View>
            ) : historico.length === 0 ? (
              <Text style={[type.caption, { paddingVertical: spacing.md }]}>
                Nenhuma carga anotada ainda. A primeira fica como ponto de partida.
              </Text>
            ) : (
              historico.map((r, i) => (
                <View key={r.id} style={[s.linhaHist, i === 0 && s.linhaHistRecente]}>
                  <View style={{ flex: 1 }}>
                    <View style={s.histValores}>
                      <Text style={s.histCarga}>{formatarNumero(r.carga_kg)}<Text style={s.histKg}> kg</Text></Text>
                      <Variacao atual={r.carga_kg} anterior={historico[i + 1]?.carga_kg} />
                    </View>
                    <Text style={type.caption} numberOfLines={1}>
                      {formatarData(r.data)}{r.observacao ? `  ·  ${r.observacao}` : ''}
                    </Text>
                  </View>
                  <Toque
                    onPress={() => apagarCarga(r.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Apagar registro de ${formatarData(r.data)}`}
                    style={({ pressed }) => [s.apagar, pressed && { backgroundColor: colors.dangerSoft }]}
                  >
                    <Text style={s.apagarTexto}>✕</Text>
                  </Toque>
                </View>
              ))
            )}
            </>
          )}
          <Button
            title="Remover exercício do treino"
            variant="danger"
            style={{ marginTop: spacing.md }}
            onPress={remocao.abrir}
          />
        </View>
      )}

      <ConfirmDialog
        {...remocao.dialogo}
        title="Remover exercício do treino?"
        message={`"${item.nome}" sai do treino. As séries já registradas dele em treinos anteriores também serão apagadas.`}
        confirmLabel="Remover"
        destructive
      />
    </Card>
  );
}

// memo: só re-renderiza quando as props do próprio exercício mudam (as props de função são estáveis)
const ItemExercicio = memo(ItemExercicioBase);

// Formulário para adicionar um exercício do catálogo ao treino
function AdicionarExercicio({ treinoId, onAdicionado }) {
  const [catalogo, setCatalogo] = useState([]);
  const [grupo, setGrupo] = useState(null);
  const [exercicioId, setExercicioId] = useState(null);
  const [series, setSeries] = useState('3');
  const [reps, setReps] = useState('10');
  const [erro, setErro] = useState(null);

  const atual = useRespostaAtual();
  useEffect(() => { atual('catalogo', api.exercicios(), setCatalogo, (e) => setErro(e.message)); }, [atual]);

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
      <Banner erro={erro} aoExpirar={() => setErro(null)} />
      <Button title="Adicionar ao treino" size="lg" full onPress={adicionar} disabled={!exercicioId} />
    </Card>
  );
}

export default function TreinoDetalheScreen({
  treinoId, onVoltar, voltarRotulo = 'Treinos', modo = 'executar', definirAcao, sessao, iniciarDescanso, onConcluida, onCancelada,
}) {
  // 'planejar' (aba Treinos): só monta o treino (exercícios, séries, reps, descansos).
  // 'executar' (aba Treinar): treino em andamento, com séries, carga e cronômetro.
  const planejando = modo === 'planejar';
  const { colunas } = useResponsivo();
  const [treino, setTreino] = useState(null);
  const [erro, setErro] = useState(null);
  const [adicionando, setAdicionando] = useState(false);

  // Diálogos de confirmação: concluir e cancelar o treino em andamento, e excluir o treino
  const mostrarErro = (e) => setErro(e.message);
  const concluir = useConfirmacao(() => api.concluirSessao(sessao.id), { aoSucesso: onConcluida, aoErro: mostrarErro });
  const cancelar = useConfirmacao(() => api.cancelarSessao(sessao.id), { aoSucesso: onCancelada, aoErro: mostrarErro });
  const excluir = useConfirmacao(() => api.removerTreino(treinoId), { aoSucesso: onVoltar, aoErro: mostrarErro });

  const atual = useRespostaAtual();
  const carregar = useCallback(() => atual('treino', api.treino(treinoId), setTreino, (e) => setErro(e.message)), [treinoId, atual]);
  useEffect(() => { carregar(); }, [carregar]);

  // Botão flutuante "+ Adicionar exercício", fixo acima das abas enquanto o formulário está fechado
  // (só depois que o treino carregou)
  const pronto = !!treino && !erro;
  useEffect(() => {
    if (!definirAcao) return undefined;
    if (!pronto) definirAcao(null);
    else if (sessao) definirAcao({ titulo: 'Concluir treino', icone: '✓', onPress: concluir.abrir });
    else definirAcao(!adicionando ? { titulo: 'Adicionar exercício', onPress: () => setAdicionando(true) } : null);
    return () => definirAcao(null);
  }, [pronto, adicionando, sessao, definirAcao, concluir.abrir]);

  // Séries executadas nesta sessão (vêm do servidor) e o registro de uma nova série
  const [seriesSessao, setSeriesSessao] = useState([]);
  const [erroSerie, setErroSerie] = useState(null);
  const sessaoId = sessao?.id;
  useEffect(() => {
    if (!sessaoId) return;
    api.sessao(sessaoId).then((d) => setSeriesSessao(d.series)).catch((e) => setErroSerie(e.message));
  }, [sessaoId]);
  // Séries agrupadas por exercício, uma vez por mudança (e não um filter novo a cada render)
  const seriesPorItem = useMemo(() => {
    const mapa = new Map();
    for (const x of sessaoId ? seriesSessao : SEM_SERIES) {
      if (!mapa.has(x.treino_exercicio_id)) mapa.set(x.treino_exercicio_id, []);
      mapa.get(x.treino_exercicio_id).push(x);
    }
    return mapa;
  }, [seriesSessao, sessaoId]);

  // Marca a série como feita e inicia o descanso: entre séries, ou entre exercícios na última
  const registrarSerie = useCallback(async ({ item, indice, numero, total, carga, reps, descSerie, descExerc }) => {
    try {
      setSeriesSessao(await api.registrarSerie(sessao.id, {
        treino_exercicio_id: item.id, numero, carga_kg: Number(carga) > 0 ? Number(carga) : null, repeticoes: Number(reps),
      }));
      setErroSerie(null);
      if (numero < total) {
        iniciarDescanso({ segundos: descSerie, titulo: 'Descanso entre séries', detalhe: `${item.nome} · série ${numero}/${total} feita` });
      } else {
        const proximo = treino.exercicios[indice + 1];
        iniciarDescanso(proximo
          ? { segundos: descExerc, titulo: 'Descanso entre exercícios', detalhe: `Próximo: ${proximo.nome}` }
          : null);
      }
    } catch (e) {
      setErroSerie(e.message);
      // pode ter ficado fora de sincronia com o servidor (ex.: série já registrada): recarrega
      api.sessao(sessao.id).then((d) => setSeriesSessao(d.series)).catch(() => {});
    }
  }, [sessao, treino, iniciarDescanso]);

  const desfazerSerie = useCallback(async (serie) => {
    try {
      setSeriesSessao(await api.desfazerSerie(sessao.id, serie.id));
      iniciarDescanso(null);
      setErroSerie(null);
    } catch (e) {
      setErroSerie(e.message);
    }
  }, [sessao, iniciarDescanso]);

  if (erro) {
    return (
      <View>
        <ScreenHeader title="Treino" onBack={onVoltar} backLabel={voltarRotulo} />
        <EmptyState title="Não foi possível carregar" message={erro} actionLabel="Tentar de novo" onAction={() => { setErro(null); carregar(); }} />
      </View>
    );
  }

  if (!treino) {
    return (
      <View>
        <ScreenHeader title="Carregando…" onBack={onVoltar} backLabel={voltarRotulo} />
        <SkeletonCard linhas={3} /><SkeletonCard linhas={3} /><SkeletonCard linhas={3} />
      </View>
    );
  }

  const totalSeries = treino.exercicios.reduce((soma, e) => soma + e.series, 0);

  return (
    <View>
      <ScreenHeader
        eyebrow={`${treino.divisao ? `Treino ${treino.divisao} · ` : ''}${treino.tipo_nome}`}
        title={treino.nome}
        onBack={onVoltar}
        backLabel={voltarRotulo}
        right={adicionando && (
          <Button
            title="Fechar"
            icon="✕"
            variant="secondary"
            onPress={() => setAdicionando(false)}
            accessibilityLabel="Fechar cadastro de exercício"
          />
        )}
      />

      {sessao && (
        <View style={s.andamento}>
          <View style={{ flex: 1 }}>
            <Text style={s.andamentoRotulo}>● TREINO EM ANDAMENTO</Text>
            <CronometroTreino iniciadoEm={sessao.iniciado_em} />
          </View>
          <Button title="Cancelar" variant="secondary" onPress={cancelar.abrir} accessibilityLabel="Cancelar treino em andamento" />
        </View>
      )}

      {sessao && <Banner erro={erroSerie} aoExpirar={() => setErroSerie(null)} />}

      {adicionando && <AdicionarExercicio treinoId={treinoId} onAdicionado={carregar} />}

      <View style={s.resumo}>
        <Stat label="Exercícios" value={treino.exercicios.length} style={{ flex: 1 }} />
        <Stat label="Séries totais" value={totalSeries} style={{ flex: 1 }} />
        {planejando && (
          <Stat
            label={treino.duracao_media_min ? 'Duração média' : 'Duração estimada'}
            value={`${treino.duracao_media_min ?? treino.duracao_estimada_min}`}
            unit="min"
            style={{ flex: 1 }}
          />
        )}
      </View>
      {planejando && (
        <Text style={[type.caption, { marginBottom: spacing.sm }]}>
          {treino.duracao_media_min
            ? `Duração média de ${treino.sessoes_concluidas} treino(s) concluído(s).`
            : 'Ainda sem treinos concluídos: estimativa pelas séries e descansos.'}
        </Text>
      )}
      <Text style={[type.caption, { marginBottom: spacing.lg }]}>{planejando ? 'Ajuste séries, repetições e descansos de cada exercício. Para treinar, use a aba Treinar.' : 'Toque num exercício para ver o histórico e anotar observações.'}</Text>

      {treino.exercicios.length === 0 && (
        <EmptyState title="Treino vazio" message="Adicione exercícios do catálogo para começar." />
      )}
      <Grade colunas={colunas}>
      {treino.exercicios.map((item, i) => (
        <ItemExercicio
          key={item.id}
          item={item}
          indice={i}
          onMudou={carregar}
          planejando={planejando}
          emSessao={!!sessao}
          seriesFeitas={seriesPorItem.get(item.id) ?? SEM_SERIES}
          onSerie={registrarSerie}
          onDesfazer={desfazerSerie}
        />
      ))}
      </Grade>

      <View style={s.zonaPerigo}>
        {sessao && (
          // O "Cancelar" da faixa fica lá em cima; este é o mesmo botão no fim da lista, ao alcance de quem rolou
          <Button
            title="Cancelar treino em andamento"
            variant="danger"
            onPress={cancelar.abrir}
            style={{ marginBottom: spacing.sm }}
          />
        )}
        <Button title="Excluir este treino" variant="danger" onPress={excluir.abrir} />
      </View>

      <ConfirmDialog
        {...concluir.dialogo}
        title="Concluir treino?"
        message="Ele entra no histórico e o próximo treino da sequência passa a ser o recomendado."
        confirmLabel="Concluir"
      />
      <ConfirmDialog
        {...cancelar.dialogo}
        title="Cancelar treino?"
        message="O treino em andamento é descartado e não entra no histórico. As cargas já anotadas continuam salvas."
        confirmLabel="Cancelar treino"
        cancelLabel="Voltar"
        destructive
      />
      <ConfirmDialog
        {...excluir.dialogo}
        title="Excluir treino?"
        message={`"${treino.nome}" e todos os exercícios e cargas registradas nele serão apagados. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        destructive
      />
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
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  item: { padding: 0, overflow: 'hidden' },
  itemTopo: { padding: spacing.lg },
  itemCabecalho: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  indice: { ...type.title, color: colors.textMuted, width: 28, fontVariant: ['tabular-nums'] },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' },
  chevron: { fontSize: 18, color: colors.textSecondary, width: 24, textAlign: 'center' },
  numeros: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  numero: { flex: 1 },
  andamento: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg,
    backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.lg, padding: spacing.lg,
  },
  andamentoRotulo: { ...type.label, color: colors.accent },
  cronometro: { fontSize: 32, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], marginTop: 2 },
  execucao: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  execucaoRotulo: { ...type.label },
  chipsSeries: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chipSerie: {
    width: 48, height: 48, borderRadius: radius.acao, borderWidth: 1.5, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  chipSerieFeita: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipSerieProxima: { borderColor: colors.accent },
  chipSerieTexto: { fontSize: 18, fontWeight: '700', color: colors.textMuted },
  rodapePlano: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  descansoResumo: { ...type.caption, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  painel: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
  },
  historicoTopo: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  linhaHist: {
    flexDirection: 'row', alignItems: 'center', minHeight: touch.min + 8,
    borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm,
  },
  linhaHistRecente: { borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: spacing.md },
  histValores: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  histCarga: { fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  histKg: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  variacao: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  apagar: {
    width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
  },
  apagarTexto: { fontSize: 16, color: colors.textMuted, fontWeight: '700' },
  zonaPerigo: { marginTop: spacing.xxl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center' },
});

// Tela de um treino. Duas formas de uso (prop `modo`):
//   'planejar' (aba Treinos): monta o treino: renomear, adicionar/remover/reordenar exercícios, séries, reps e descansos.
//   'executar' (aba Treinar): treino em andamento, com séries, carga e cronômetros.
// Os pedaços ficam em ./treino: ItemExercicio (um exercício), ChipsSeries, HistoricoCargas, AdicionarExercicio...
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { Grade } from '../components/Grade';
import { Banner, Button, ConfirmDialog, EmptyState, ScreenHeader, SkeletonCard, Stat } from '../components';
import { useConfirmacao } from '../hooks/useConfirmacao';
import { useDados } from '../hooks/useDados';
import { useResponsivo } from '../hooks/useResponsivo';
import { colors, radius, spacing, type } from '../theme';
import { ProgressaoModal } from './ProgressaoModal';
import { AdicionarExercicio } from './treino/AdicionarExercicio';
import { CronometroTreino } from './treino/CronometroTreino';
import { ItemExercicio } from './treino/ItemExercicio';
import { RenomearTreino } from './treino/RenomearTreino';

const SEM_SERIES = [];   // referência estável: evita re-render de itens sem séries marcadas

export default function TreinoDetalheScreen({
  treinoId, onVoltar, voltarRotulo = 'Treinos', modo = 'executar', definirAcao, sessao, iniciarDescanso, onConcluida, onCancelada,
}) {
  const planejando = modo === 'planejar';
  const { colunas } = useResponsivo();
  const { dados: treino, erro: erroCarga, recarregar: carregar } = useDados(chaves.treino(treinoId), () => api.treino(treinoId));
  const [erro, setErro] = useState(null);                 // falha numa ação de diálogo (concluir, cancelar, excluir)
  const [msg, setMsg] = useState({});                      // aviso curto (renomear, reordenar)
  const [adicionando, setAdicionando] = useState(false);
  const [renomeando, setRenomeando] = useState(false);
  const [verEvolucao, setVerEvolucao] = useState(null);    // exercício aberto no gráfico de evolução da carga

  // Diálogos de confirmação: concluir e cancelar o treino em andamento, e excluir o treino
  const mostrarErro = (e) => setErro(e.message);
  const concluir = useConfirmacao(() => api.concluirSessao(sessao.id), { aoSucesso: onConcluida, aoErro: mostrarErro });
  const cancelar = useConfirmacao(() => api.cancelarSessao(sessao.id), { aoSucesso: onCancelada, aoErro: mostrarErro });
  const excluir = useConfirmacao(() => api.removerTreino(treinoId), { aoSucesso: onVoltar, aoErro: mostrarErro });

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

  // Troca o exercício de posição com o vizinho (delta -1 = sobe, +1 = desce) e grava a ordem nova.
  // O ref evita recriar a função (e re-renderizar todos os itens) a cada recarga do treino.
  const treinoRef = useRef(null);
  useEffect(() => { treinoRef.current = treino; });
  const mover = useCallback(async (itemId, delta) => {
    const ids = treinoRef.current.exercicios.map((e) => e.id);
    const de = ids.indexOf(itemId);
    const para = de + delta;
    if (de < 0 || para < 0 || para >= ids.length) return;
    [ids[de], ids[para]] = [ids[para], ids[de]];
    try {
      await api.reordenarTreino(treinoId, ids);
      setMsg({});
      await carregar();
    } catch (e) {
      setMsg({ erro: e.message });
    }
  }, [treinoId, carregar]);

  const abrirEvolucao = useCallback((item) => setVerEvolucao({ id: item.exercicio_id, nome: item.nome }), []);

  const falha = erro ?? (treino ? null : erroCarga);
  if (falha) {
    return (
      <View>
        <ScreenHeader title="Treino" onBack={onVoltar} backLabel={voltarRotulo} />
        <EmptyState title="Não foi possível carregar" message={falha} actionLabel="Tentar de novo" onAction={() => { setErro(null); carregar(); }} />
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
  const ultimo = treino.exercicios.length - 1;

  return (
    <View>
      <ScreenHeader
        eyebrow={`${treino.divisao ? `Treino ${treino.divisao} · ` : ''}${treino.tipo_nome}`}
        title={treino.nome}
        onBack={onVoltar}
        backLabel={voltarRotulo}
        right={adicionando ? (
          <Button
            title="Fechar"
            icon="✕"
            variant="secondary"
            onPress={() => setAdicionando(false)}
            accessibilityLabel="Fechar cadastro de exercício"
          />
        ) : planejando && !renomeando && (
          <Button title="Renomear" icon="✎" variant="secondary" onPress={() => setRenomeando(true)} accessibilityLabel={`Renomear o treino ${treino.nome}`} />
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
      <Banner {...msg} aoExpirar={() => setMsg({})} />

      {renomeando && (
        <RenomearTreino
          treino={treino}
          onCancelar={() => setRenomeando(false)}
          onRenomeado={() => { setRenomeando(false); setMsg({ sucesso: 'Treino renomeado' }); carregar(); }}
        />
      )}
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
      <Text style={[type.caption, { marginBottom: spacing.lg }]}>
        {planejando
          ? 'Ajuste séries, repetições e descansos de cada exercício e use ▲ ▼ para mudar a ordem. Para treinar, use a aba Treinar.'
          : 'Toque num exercício para ver o histórico e anotar observações.'}
      </Text>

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
          onEvolucao={abrirEvolucao}
          podeSubir={i > 0}
          podeDescer={i < ultimo}
          onMover={planejando ? mover : undefined}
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

      <ProgressaoModal exercicio={verEvolucao} onClose={() => setVerEvolucao(null)} />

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
  andamento: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg,
    backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.lg, padding: spacing.lg,
  },
  andamentoRotulo: { ...type.label, color: colors.accent },
  zonaPerigo: { marginTop: spacing.xxl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center' },
});

// Tela "Treinar": o sistema recomenda o treino do dia (o próximo depois do último concluído)
// e o aluno inicia com um toque. Também permite escolher outro treino e vê o histórico recente.
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { Badge, Banner, Button, Card, ConfirmDialog, EmptyState, ScreenHeader, SkeletonCard } from '../components';
import { useDados } from '../hooks/useDados';
import { useOffline } from '../offline/OfflineContext';
import { aplicarPendentes } from '../offline/recomendacao';
import { novaSessao } from '../offline/sessaoLocal';
import { colors, radius, sombraVidro, spacing, type } from '../theme';
import { dia, hora, quando } from '../utils/datas';

// `sessao` é o treino em andamento, guardado no aparelho (iniciar e cancelar não dependem da rede). Treinos concluídos
// que ainda esperam envio aparecem no histórico e já contam para a recomendação.
export default function TreinarScreen({ aviso, sessao: emAndamento, onIniciar, onContinuar, onCancelarSessao, onIrParaTreinos, rodada }) {
  const { dados: dadosApi, erro: erroCarga, recarregar: carregar } = useDados(chaves.treinar, api.treinar, { rodada });
  const { sessoesPendentes } = useOffline();
  const dados = useMemo(() => aplicarPendentes(dadosApi, sessoesPendentes), [dadosApi, sessoesPendentes]);
  const [cancelando, setCancelando] = useState(false);    // diálogo "cancelar treino em andamento"

  const iniciar = (treino) => onIniciar(novaSessao(treino));

  function cancelarAndamento() {
    setCancelando(false);
    onCancelarSessao();
  }

  const cabecalho = (
    <ScreenHeader
      eyebrow="Treinar"
      title="Treino do dia"
      subtitle={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
    />
  );

  if (!dados) {
    return erroCarga
      ? <View>{cabecalho}<EmptyState title="Não foi possível carregar" message={erroCarga} actionLabel="Tentar de novo" onAction={carregar} /></View>
      : <View>{cabecalho}<SkeletonCard linhas={4} /><SkeletonCard linhas={2} /></View>;
  }

  const { recomendado, motivo, ultimo, historico, treinos } = dados;
  const outros = treinos.filter((t) => t.id !== recomendado?.id);

  return (
    <View>
      {cabecalho}
      <Banner sucesso={aviso} />

      {treinos.length === 0 && (
        <EmptyState
          title="Nenhum treino cadastrado"
          message="Crie seu primeiro treino na aba Treinos para poder iniciá-lo aqui."
          actionLabel="Ir para Treinos"
          onAction={onIrParaTreinos}
        />
      )}

      {emAndamento && (
        <Card highlight>
          <Badge tone="accent" style={{ alignSelf: 'flex-start' }}>Em andamento</Badge>
          <Text style={[type.h1, s.nomeTreino]}>{emAndamento.treino_nome}</Text>
          <Text style={type.caption}>Iniciado às {hora(emAndamento.iniciado_em)}</Text>
          <Button
            title="Continuar treino"
            icon="▶"
            size="lg"
            full
            style={{ marginTop: spacing.lg }}
            onPress={() => onContinuar(emAndamento)}
          />
          <Button
            title="Cancelar treino"
            variant="danger"
            style={{ marginTop: spacing.sm, alignSelf: 'flex-start', paddingHorizontal: 0 }}
            onPress={() => setCancelando(true)}
          />
        </Card>
      )}

      {!emAndamento && recomendado && (
        <Card highlight>
          <Badge tone="accent" style={{ alignSelf: 'flex-start' }}>Recomendado para treinar</Badge>
          <Text style={[type.h1, s.nomeTreino]}>{recomendado.nome}</Text>
          <Text style={type.caption}>
            {recomendado.tipo_nome}{recomendado.divisao ? ` · Treino ${recomendado.divisao}` : ''}  ·  {recomendado.total_exercicios} exercício(s)
          </Text>
          <Text style={[type.caption, { marginTop: spacing.md }]}>{motivo}</Text>
          <Button
            title="Iniciar treino"
            icon="▶"
            size="lg"
            full
            disabled={recomendado.total_exercicios === 0}
            style={{ marginTop: spacing.lg }}
            onPress={() => iniciar(recomendado)}
          />
          {recomendado.total_exercicios === 0 && (
            <Text style={[type.caption, { marginTop: spacing.sm }]}>Este treino não tem exercícios. Adicione alguns na aba Treinos.</Text>
          )}
        </Card>
      )}

      {ultimo && (
        <View style={s.ultimo}>
          <Text style={type.label}>Último treino concluído</Text>
          <Text style={type.title}>{ultimo.treino_nome}</Text>
          <Text style={type.caption}>{quando(ultimo.finalizado_em)}  ·  {dia(ultimo.finalizado_em)} às {hora(ultimo.finalizado_em)}</Text>
        </View>
      )}

      {!emAndamento && outros.length > 0 && (
        <>
          <Text style={[type.label, s.secao]}>Ou escolha outro treino</Text>
          {outros.map((t) => (
            <Card key={t.id} onPress={() => iniciar(t)} accessibilityLabel={`Iniciar ${t.nome}`}>
              <View style={s.linha}>
                <View style={{ flex: 1 }}>
                  <Text style={type.title}>{t.nome}</Text>
                  <Text style={type.caption}>{t.tipo_nome}  ·  {t.total_exercicios} exercício(s)</Text>
                </View>
                <Text style={s.play}>▶</Text>
              </View>
            </Card>
          ))}
        </>
      )}

      {historico.length > 0 && (
        <>
          <Text style={[type.label, s.secao]}>Histórico recente</Text>
          <ScrollView style={[s.historico, s.historicoRolavel]} contentContainerStyle={s.listaConteudo} nestedScrollEnabled>
            {historico.map((h, i) => (
              <View key={h.id} style={[s.itemHistorico, i > 0 && s.separador]}>
                <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>{h.treino_nome}</Text>
                <Text style={type.caption}>{h.pendente ? 'aguardando envio · ' : ''}{dia(h.finalizado_em)}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}

      <ConfirmDialog
        visible={cancelando}
        title="Cancelar treino?"
        message="O treino em andamento será descartado e não entra no histórico. As cargas já anotadas continuam salvas."
        confirmLabel="Cancelar treino"
        cancelLabel="Voltar"
        destructive
        onConfirm={cancelarAndamento}
        onCancel={() => setCancelando(false)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  nomeTreino: { marginTop: spacing.md, marginBottom: spacing.xs },
  ultimo: { marginTop: spacing.sm, marginBottom: spacing.lg, gap: 2 },
  secao: { marginTop: spacing.lg, marginBottom: spacing.md },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  play: { fontSize: 16, color: colors.accent },
  historico: {
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  listaConteudo: { paddingRight: spacing.sm },
  historicoRolavel: { maxHeight: 270, ...sombraVidro(2) },
  itemHistorico: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  separador: { borderTopWidth: 1, borderTopColor: colors.border },
});

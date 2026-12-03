// Detalhe de um treino do histórico: duração, volume e, por exercício, cada série com carga e repetições.
// Os dados vêm de GET /api/sessoes/:id (o campo `exercicios` já vem agrupado e na ordem do treino).
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { chaves } from '../cache';
import { AdaptiveModal, Banner, Button, SkeletonCard, Stat } from '../components';
import { useDados } from '../hooks/useDados';
import { colors, formatarNumero, spacing, type } from '../theme';
import { dataHora, duracao } from '../utils/datas';

const descreverSerie = (s) => {
  const carga = s.carga_kg > 0 ? `${formatarNumero(s.carga_kg)} kg` : 'sem carga';
  return s.repeticoes ? `${carga} × ${s.repeticoes}` : carga;
};

// `sessao`: a linha do histórico tocada ({ id, treino_nome, iniciado_em, ... }); null = fechado
export function SessaoModal({ sessao, onClose }) {
  const id = sessao?.id;
  const { dados, erro } = useDados(chaves.sessao(id), () => api.sessao(id), { habilitado: id != null });

  return (
    <AdaptiveModal visible={!!sessao} onClose={onClose} rotulo={`Detalhes do treino: ${sessao?.treino_nome ?? ''}`}>
      <Text style={s.titulo} accessibilityRole="header">{sessao?.treino_nome}</Text>
      <Text style={type.caption}>{sessao ? dataHora(sessao.iniciado_em) : ''}</Text>

      <ScrollView style={s.rolagem} showsVerticalScrollIndicator={false}>
        {erro && <Banner erro={erro} />}
        {!dados && !erro && <SkeletonCard linhas={3} />}

        {dados && (
          <>
            <View style={s.resumo}>
              <Stat label="Duração" value={dados.duracao_seg == null ? '–' : duracao(dados.duracao_seg)} accent />
              <Stat label="Séries" value={dados.series.length} />
              <Stat label="Volume" value={formatarNumero(dados.volume_kg)} unit="kg" />
            </View>

            {dados.exercicios.length === 0 && (
              <Text style={[type.body, { color: colors.textSecondary }]}>Nenhuma série foi registrada neste treino.</Text>
            )}
            {dados.exercicios.map((e, i) => (
              <View key={e.treino_exercicio_id} style={[s.exercicio, i > 0 && s.borda]}>
                <View style={s.exercicioTopo}>
                  <Text style={[type.title, { flex: 1 }]}>{e.nome}</Text>
                  <Text style={type.caption}>{formatarNumero(e.volume_kg)} kg de volume</Text>
                </View>
                {e.series.map((x) => (
                  <View key={x.numero} style={s.serie}>
                    <Text style={s.numero}>{x.numero}</Text>
                    <Text style={type.body}>{descreverSerie(x)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <View style={s.acoes}><Button title="Fechar" variant="ghost" onPress={onClose} /></View>
    </AdaptiveModal>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 22, lineHeight: 28, fontWeight: '500', color: colors.text },
  rolagem: { maxHeight: 440, marginTop: spacing.md },
  resumo: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.md },
  exercicio: { paddingVertical: spacing.md, gap: spacing.xs },
  borda: { borderTopWidth: 1, borderTopColor: colors.border },
  exercicioTopo: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  serie: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  numero: { width: 22, fontSize: 13, fontWeight: '700', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  acoes: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.lg },
});

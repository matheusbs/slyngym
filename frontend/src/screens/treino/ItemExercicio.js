import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../../api';
import { Toque } from '../../components/Toque';
import { Badge, Banner, Button, Card, ConfirmDialog, MiniStepper, TextField } from '../../components';
import { useAcaoUnica } from '../../hooks/useAcaoUnica';
import { useConfirmacao } from '../../hooks/useConfirmacao';
import { useSalvamentoRapido } from '../../hooks/useSalvamentoRapido';
import { LIMITES, NUMEROS, TEXTO } from '../../limites';
import { colors, formatarNumero, radius, spacing, touch, type } from '../../theme';
import { formatarDescanso } from '../../utils/tempo';
import { ChipsSeries } from './ChipsSeries';
import { HistoricoCargas } from './HistoricoCargas';

const SEM_SERIES = [];   // referência estável: evita re-render de itens sem séries marcadas

// Botões ▲ ▼ para mudar a posição do exercício no treino (só no planejamento)
function Reordenar({ nome, podeSubir, podeDescer, onMover }) {
  const botao = (rotulo, simbolo, delta, ativo) => (
    <Toque
      onPress={() => onMover(delta)}
      disabled={!ativo}
      accessibilityRole="button"
      accessibilityLabel={`${rotulo} ${nome}`}
      style={({ pressed }) => [s.mover, !ativo && { opacity: 0.3 }, pressed && { backgroundColor: colors.accentSoft }]}
    >
      <Text style={s.moverTexto}>{simbolo}</Text>
    </Toque>
  );
  return (
    <View style={s.reordenar}>
      {botao('Subir', '▲', -1, podeSubir)}
      {botao('Descer', '▼', 1, podeDescer)}
    </View>
  );
}

// Um exercício do treino: séries × repetições, última carga e o histórico de anotações
function ItemExercicioBase({
  item, indice, onMudou, planejando, emSessao, seriesFeitas = SEM_SERIES, onSerie, onDesfazer, onEvolucao,
  podeSubir = false, podeDescer = false, onMover,
}) {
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

  // Remover tira o exercício do treino (exclusão lógica): as séries e cargas já registradas ficam no histórico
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

  const botaoEvolucao = (
    <Button
      title="Ver evolução da carga"
      variant="secondary"
      onPress={() => onEvolucao(item)}
      style={{ alignSelf: 'flex-start' }}
      accessibilityLabel={`Ver evolução da carga de ${item.nome}`}
    />
  );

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
      {planejando && onMover && (
        <Reordenar nome={item.nome} podeSubir={podeSubir} podeDescer={podeDescer} onMover={(delta) => onMover(item.id, delta)} />
      )}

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
      {emSessao && <ChipsSeries feitas={feitas} total={totalSeries} onToque={tocarSerie} />}
      {!planejando && <Text style={s.descansoResumo}>
        ⏱  {formatarDescanso(descSerie)} entre séries  ·  {formatarDescanso(descExerc)} entre exercícios
      </Text>}
      {!aberto && <Banner erro={erro} sucesso={sucesso} aoExpirar={() => { setErro(null); setSucesso(null); }} />}

      {planejando && (
        <View style={s.rodapePlano}>
          {botaoEvolucao}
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
          <View style={{ height: spacing.lg }} />
          <TextField label="Observação (vai junto no próximo ajuste de carga)" value={obs} onChangeText={setObs} maxLength={TEXTO.observacao} placeholder="Ex.: última série falhou na 8ª" />
          <Banner erro={erro} sucesso={sucesso} aoExpirar={() => { setErro(null); setSucesso(null); }} />
          <HistoricoCargas registros={historico} carregando={carregandoHist} onApagar={apagarCarga} />
          <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
            {botaoEvolucao}
            <Button title="Remover exercício do treino" variant="danger" style={{ alignSelf: 'flex-start' }} onPress={remocao.abrir} />
          </View>
        </View>
      )}

      <ConfirmDialog
        {...remocao.dialogo}
        title="Remover exercício do treino?"
        message={`"${item.nome}" sai do treino. As séries e cargas já registradas dele continuam no histórico.`}
        confirmLabel="Remover"
        destructive
      />
    </Card>
  );
}

// memo: só re-renderiza quando as props do próprio exercício mudam (as props de função são estáveis)
export const ItemExercicio = memo(ItemExercicioBase);

const s = StyleSheet.create({
  item: { padding: 0, overflow: 'hidden' },
  itemTopo: { padding: spacing.lg },
  itemCabecalho: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  indice: { ...type.title, color: colors.textMuted, width: 28, fontVariant: ['tabular-nums'] },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' },
  chevron: { fontSize: 18, color: colors.textSecondary, width: 24, textAlign: 'center' },
  reordenar: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  mover: {
    width: touch.min, height: touch.min, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  moverTexto: { fontSize: 14, color: colors.textSecondary, fontWeight: '700' },
  numeros: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rodapePlano: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.xs },
  descansoResumo: { ...type.caption, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  painel: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
  },
});

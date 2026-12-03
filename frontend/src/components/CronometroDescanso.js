import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, elevacao, radius, sombraVidro, spacing } from '../theme';
import { Toque } from './Toque';

const mmss = (seg) => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;

let contextoAudio = null;   // criado uma vez e reaproveitado (os navegadores limitam quantos podem existir)

// Aviso de fim do descanso: vibra no celular; na web toca um bip curto
function avisar() {
  try {
    if (Platform.OS === 'web') {
      const Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Contexto) return;
      contextoAudio ??= new Contexto();
      const ctx = contextoAudio;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.frequency.value = 880;
      ganho.gain.value = 0.15;
      osc.connect(ganho); ganho.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else {
      Vibration.vibrate([0, 250, 120, 250]);
    }
  } catch { /* som/vibração são opcionais */ }
}

// Cronômetro regressivo do descanso, fixo no topo da tela. Recebe `descanso` = { fim, total, titulo,
// detalhe } (fim em ms). Mostra o tempo, uma barra de progresso, +15 s e "Pular". Quando zera,
// avisa e some sozinho depois de alguns segundos.
export function CronometroDescanso({ descanso, onAdicionar, onFechar }) {
  const insets = useSafeAreaInsets();
  const [agora, setAgora] = useState(() => Date.now());
  const avisou = useRef(null);

  useEffect(() => {
    if (!descanso) return undefined;
    const atualizar = () => setAgora(Date.now());
    const primeiro = setTimeout(atualizar, 0);   // sincroniza já ao começar um novo descanso
    const t = setInterval(atualizar, 250);
    return () => { clearTimeout(primeiro); clearInterval(t); };
  }, [descanso]);

  const restante = descanso ? Math.max(0, Math.ceil((descanso.fim - agora) / 1000)) : 0;
  const pronto = !!descanso && restante === 0;

  // Fim do descanso: avisa uma vez e fecha depois de 6 s
  useEffect(() => {
    if (!pronto || avisou.current === descanso.fim) return undefined;
    avisou.current = descanso.fim;
    avisar();
    const t = setTimeout(onFechar, 6000);
    return () => clearTimeout(t);
  }, [pronto, descanso, onFechar]);

  if (!descanso) return null;
  const progresso = Math.min(1, Math.max(0, 1 - restante / descanso.total));

  return (
    <View style={[s.posicao, { paddingTop: spacing.sm + insets.top }]}>
      <View style={[s.cartao, pronto && s.cartaoPronto]} accessibilityLiveRegion="polite">
        <View style={s.linha}>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo} numberOfLines={1}>{pronto ? 'Descanso finalizado' : descanso.titulo}</Text>
            <Text style={[s.tempo, pronto && { color: colors.accent }]} accessibilityLabel={pronto ? 'Descanso finalizado' : `Faltam ${restante} segundos`}>
              {pronto ? 'Bora!' : mmss(restante)}
            </Text>
            {!!descanso.detalhe && <Text style={s.detalhe} numberOfLines={1}>{descanso.detalhe}</Text>}
          </View>
          {!pronto && (
            <Toque onPress={() => onAdicionar(15)} accessibilityLabel="Adicionar 15 segundos" hoverStyle={s.botaoPressionado}
              style={({ pressed }) => [s.botao, pressed && s.botaoPressionado]}>
              <Text style={s.botaoTexto}>+15 s</Text>
            </Toque>
          )}
          <Toque onPress={onFechar} rippleColor={colors.rippleOnAccent} accessibilityLabel={pronto ? 'Fechar' : 'Pular descanso'}
            hoverStyle={{ backgroundColor: colors.accentHover }}
            style={[s.botao, s.botaoPrimario]}>
            <Text style={[s.botaoTexto, { color: colors.onAccent }]}>{pronto ? 'Fechar' : 'Pular'}</Text>
          </Toque>
        </View>
        <View style={s.trilho}><View style={[s.barra, { width: `${progresso * 100}%` }]} /></View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  posicao: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, zIndex: 50, pointerEvents: 'box-none' },
  cartao: {
    width: '100%', maxWidth: 560, backgroundColor: colors.surfaceRaised, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.borderStrong, padding: spacing.lg, overflow: 'hidden',
    ...elevacao(4),
    ...sombraVidro(4),
  },
  cartaoPronto: { borderColor: colors.accent },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titulo: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, color: colors.textSecondary, textTransform: 'uppercase' },
  tempo: { fontSize: 40, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], lineHeight: 46 },
  detalhe: { fontSize: 13, color: colors.textSecondary },
  botao: {
    minWidth: 64, height: 48, paddingHorizontal: spacing.md, borderRadius: radius.acao,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  botaoPrimario: { backgroundColor: colors.accent, borderColor: colors.accent },
  botaoPressionado: { backgroundColor: colors.accentSoft },
  botaoTexto: { fontSize: 14, fontWeight: '700', color: colors.text },
  trilho: { height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: spacing.md },
  barra: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
});

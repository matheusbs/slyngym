import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors, type } from '../../theme';
import { paraData } from '../../utils/datas';
import { formatarCronometro } from '../../utils/tempo';

// Cronômetro do treino em andamento. Tem estado próprio: a cada segundo só ESTE componente
// re-renderiza (antes a tela inteira, com todos os exercícios, re-renderizava).
export function CronometroTreino({ iniciadoEm }) {
  const inicio = paraData(iniciadoEm).getTime();
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text style={s.cronometro}>{formatarCronometro(Math.max(0, Math.floor((agora - inicio) / 1000)))}</Text>;
}

const s = StyleSheet.create({
  cronometro: { ...type.title, fontSize: 32, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], marginTop: 2 },
});

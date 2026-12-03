// Fundo do estilo vidro: base escura/clara com "manchas" de cor desfocadas. Sem elas o vidro não tem o
// que desfocar. Fica atrás de tudo e não recebe toques. No estilo clássico não desenha nada.
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, esquema, vidro } from '../theme';

export function FundoVidro() {
  if (!vidro) return null;
  const desfoque = Platform.OS === 'web' ? { filter: 'blur(90px)' } : null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} pointerEvents="none">
      <View style={[s.orbe, desfoque, { backgroundColor: colors.orbe1, width: 520, height: 520, top: -140, left: -120 }]} />
      <View style={[s.orbe, desfoque, { backgroundColor: colors.orbe2, width: 460, height: 460, top: '30%', right: -160 }]} />
      <View style={[s.orbe, desfoque, { backgroundColor: colors.orbe3, width: 420, height: 420, bottom: -120, left: '20%' }]} />
      {Platform.OS !== 'web' && (
        <BlurView tint={esquema === 'dark' ? 'dark' : 'light'} intensity={90} style={StyleSheet.absoluteFill} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  orbe: { position: 'absolute', borderRadius: 999 },
});

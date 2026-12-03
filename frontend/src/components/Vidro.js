// Superfície de vidro (glassmorphism). No estilo clássico é só uma View.
// No estilo vidro: web = backdrop-filter (efeitoVidroWeb); celular = BlurView do expo-blur atrás do conteúdo.
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { efeitoVidroWeb, esquema, vidro } from '../theme';

export function Vidro({ style, intensidade = 45, children, ...resto }) {
  if (!vidro) return <View style={style} {...resto}>{children}</View>;
  if (Platform.OS === 'web') return <View style={[style, efeitoVidroWeb]} {...resto}>{children}</View>;
  return (
    <View style={[style, { overflow: 'hidden' }]} {...resto}>
      <BlurView tint={esquema === 'dark' ? 'dark' : 'light'} intensity={intensidade} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

// Para quem não pode virar <Vidro> (ex.: Card pressável): devolve o desfoque para pôr como primeiro filho
export function DesfoqueVidro({ intensidade = 45 }) {
  if (!vidro || Platform.OS === 'web') return null;
  return <BlurView tint={esquema === 'dark' ? 'dark' : 'light'} intensity={intensidade} style={StyleSheet.absoluteFill} pointerEvents="none" />;
}

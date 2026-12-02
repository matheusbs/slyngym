import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../theme';

export default function NaoEncontrada() {
  return (
    <View style={s.tela}>
      <Stack.Screen options={{ title: 'Página não encontrada' }} />
      <Text style={type.h2} accessibilityRole="header">Página não encontrada</Text>
      <Link href="/treinar" style={s.link} accessibilityRole="link">Voltar para o início</Link>
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, backgroundColor: colors.bg },
  link: { color: colors.accent, fontSize: 16, fontWeight: '700' },
});

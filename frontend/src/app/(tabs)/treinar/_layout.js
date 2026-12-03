import { Stack } from 'expo-router';
import { fundoTela } from '../../../theme';

// Pilha desta aba: a lista e, por cima, o treino aberto (com gesto de deslizar para voltar no iOS)
export default function PilhaLayout() {
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: true, contentStyle: { backgroundColor: fundoTela } }} />;
}

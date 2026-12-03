import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOffline } from '../offline/OfflineContext';
import { colors, radius, spacing, type } from '../theme';
import { Button } from './Button';

// Faixa no topo que conta o estado da conexão: sem rede (dados guardados), envio pendente e treinos que a API recusou.
// Some quando está tudo em dia.
export function FaixaConexao() {
  const { semRede, sincronizando, fila, recusadas, sincronizar, limparRecusadas } = useOffline();
  const insets = useSafeAreaInsets();
  const pendentes = fila.length;
  if (!semRede && pendentes === 0 && recusadas.length === 0) return null;

  const resumo = pendentes === 1 ? '1 alteração' : `${pendentes} alterações`;
  const sera = pendentes === 1 ? 'será enviada' : 'serão enviadas';
  const texto = semRede
    ? `Sem conexão: você vê os dados guardados no aparelho.${pendentes ? ` ${resumo} ${sera} quando a rede voltar.` : ''}`
    : sincronizando ? 'Enviando…' : `${resumo} aguardando envio.`;

  return (
    <View style={[s.faixa, { paddingTop: Math.max(insets.top, spacing.sm) }]} accessibilityRole="alert">
      {(semRede || pendentes > 0) && (
        <View style={s.linha}>
          <Text style={[type.caption, s.texto]}>{texto}</Text>
          {!semRede && !sincronizando && <Button title="Enviar agora" variant="secondary" onPress={sincronizar} />}
        </View>
      )}
      {recusadas.length > 0 && (
        <View style={s.linha}>
          <Text style={[type.caption, s.texto, { color: colors.danger }]}>
            Não foi possível enviar: {recusadas.join(' · ')}
          </Text>
          <Button title="Ok" variant="secondary" onPress={limparRecusadas} accessibilityLabel="Dispensar aviso de envio" />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  faixa: {
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.xs,
  },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md },
  texto: { flex: 1, color: colors.text },
});

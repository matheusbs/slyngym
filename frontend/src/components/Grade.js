import { Children } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme';

// Distribui os filhos em `colunas` colunas de mesma largura (1 coluna = lista normal).
// Cada coluna é independente (estilo "alvenaria"): não sobra espaço vazio quando os itens têm alturas
// diferentes. Cada item vai para a coluna mais leve até ali; `pesos` (opcional, um número por filho,
// ex.: quantas linhas ele tem) diz o quanto cada item "pesa". Sem `pesos`, todos valem 1 e a ordem
// fica a mesma de uma grade comum (esquerda, direita, esquerda...).
export function Grade({ colunas = 1, gap = spacing.md, pesos, children }) {
  const itens = Children.toArray(children);
  if (colunas <= 1) return itens;

  const lista = Array.from({ length: colunas }, () => []);
  const carga = Array(colunas).fill(0);
  itens.forEach((item, i) => {
    const alvo = carga.indexOf(Math.min(...carga));
    lista[alvo].push(item);
    carga[alvo] += pesos?.[i] ?? 1;
  });

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginHorizontal: -gap / 2 }}>
      {lista.map((coluna, c) => (
        <View key={c} style={{ flex: 1, paddingHorizontal: gap / 2 }}>{coluna}</View>
      ))}
    </View>
  );
}

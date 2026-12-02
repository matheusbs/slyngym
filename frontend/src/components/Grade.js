import { Children } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme';

// Distribui os filhos em `colunas` colunas de mesma largura (1 coluna = lista normal)
export function Grade({ colunas = 1, gap = spacing.md, children }) {
  const itens = Children.toArray(children);
  if (colunas <= 1) return itens;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
      {itens.map((item, i) => (
        <View key={item.key ?? i} style={{ width: `${100 / colunas}%`, paddingHorizontal: gap / 2 }}>{item}</View>
      ))}
    </View>
  );
}

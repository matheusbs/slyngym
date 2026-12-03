// Gráficos simples feitos só com Views (sem biblioteca de gráficos): linha e barras empilhadas.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, efeitoVidroWeb, formatarNumero, radius, sombraVidro, spacing } from '../theme';

const ALTURA = 140;
const MARGEM = 18;

// Linha com pontos. O eixo vertical não começa em zero (senão variações pequenas, como 0,5 kg, somem):
// vai de um pouco abaixo do menor valor a um pouco acima do maior; os valores aparecem escritos.
// pontos: [{ rotulo: '02/12', valor: 108.5 }]
export function GraficoLinha({ pontos, unidade = '', descricao }) {
  const [largura, setLargura] = useState(0);
  const valores = pontos.map((p) => p.valor);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const folga = (max - min) * 0.15 || Math.max(1, Math.abs(max) * 0.02);
  const piso = min - folga;
  const teto = max + folga;
  const utilW = Math.max(0, largura - 2 * MARGEM);
  const x = (i) => MARGEM + (pontos.length === 1 ? utilW / 2 : (i / (pontos.length - 1)) * utilW);
  const y = (v) => ALTURA - MARGEM - ((v - piso) / (teto - piso)) * (ALTURA - 2 * MARGEM);

  const segmentos = [];
  for (let i = 1; i < pontos.length; i++) {
    const [x1, y1, x2, y2] = [x(i - 1), y(pontos[i - 1].valor), x(i), y(pontos[i].valor)];
    const comp = Math.hypot(x2 - x1, y2 - y1);
    segmentos.push({ i, comp, esq: (x1 + x2) / 2 - comp / 2, topo: (y1 + y2) / 2 - 1, ang: Math.atan2(y2 - y1, x2 - x1) });
  }
  const rotular = (i) => i === 0 || i === pontos.length - 1 || valores[i] === max || valores[i] === min;

  return (
    <View
      style={s.caixa}
      accessible
      accessibilityLabel={descricao ?? `Gráfico: ${pontos.map((p) => `${p.rotulo}, ${formatarNumero(p.valor)} ${unidade}`).join('; ')}`}
    >
      <View style={{ height: ALTURA }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {largura > 0 && segmentos.map((g) => (
          <View key={g.i} style={[s.segmento, { width: g.comp, left: g.esq, top: g.topo, transform: [{ rotate: `${g.ang}rad` }] }]} />
        ))}
        {largura > 0 && pontos.map((p, i) => (
          <View key={p.rotulo + i} style={[s.ponto, { left: x(i) - 4, top: y(p.valor) - 4 }, i === pontos.length - 1 && s.pontoAtual]} />
        ))}
        {largura > 0 && pontos.map((p, i) => rotular(i) && (
          <Text key={'v' + i} style={[s.valor, { left: x(i) - 24, top: y(p.valor) - 22 }]}>{formatarNumero(p.valor)}</Text>
        ))}
      </View>
      <View style={s.eixo}>
        <Text style={s.rotulo}>{pontos[0].rotulo}</Text>
        {pontos.length > 1 && <Text style={s.rotulo}>{pontos.at(-1).rotulo}</Text>}
      </View>
    </View>
  );
}

// Barras simples, uma por ponto; a última (a mais recente) fica em destaque. Valor escrito acima e rótulo embaixo.
// dados: [{ rotulo: '02/12', valor: 80 }]; `formatar` converte o valor para o texto da barra
export function GraficoBarras({ dados, descricao, formatar = formatarNumero, altura = 120 }) {
  const maximo = Math.max(...dados.map((d) => d.valor), 1);
  return (
    <View style={[s.caixa, s.barras]} accessible accessibilityLabel={descricao}>
      {dados.map((d, i) => (
        <View key={d.rotulo + i} style={s.colunaBarra}>
          <Text style={s.valorPilha}>{formatar(d.valor)}</Text>
          <View style={{ height: altura, justifyContent: 'flex-end', width: '100%', alignItems: 'center' }}>
            <View style={[s.barra, { height: Math.max(4, (d.valor / maximo) * altura) }, i === dados.length - 1 && { backgroundColor: colors.accent }]} />
          </View>
          <Text style={s.rotuloPilha}>{d.rotulo}</Text>
        </View>
      ))}
    </View>
  );
}

// Barras empilhadas: cada barra soma duas partes (ex.: massa livre de gordura + massa gorda = peso).
// dados: [{ rotulo, a, b }]; legenda: [{ nome, cor }, { nome, cor }]
export function GraficoPilha({ dados, legenda, unidade = 'kg', descricao }) {
  const maximo = Math.max(...dados.map((d) => d.a + d.b));
  return (
    <View
      style={s.caixa}
      accessible
      accessibilityLabel={descricao ?? `Gráfico de composição: ${dados.map((d) => `${d.rotulo}, ${legenda[0].nome} ${formatarNumero(d.a)} ${unidade}, ${legenda[1].nome} ${formatarNumero(d.b)} ${unidade}`).join('; ')}`}
    >
      <View style={s.pilhas}>
        {dados.map((d, i) => {
          const total = d.a + d.b;
          const h = (total / maximo) * ALTURA;
          return (
            <View key={d.rotulo + i} style={s.colunaPilha}>
              <Text style={s.valorPilha}>{formatarNumero(Math.round(total * 10) / 10)}</Text>
              <View style={{ height: ALTURA - 28, justifyContent: 'flex-end', width: '100%', alignItems: 'center' }}>
                <View style={[s.pilha, { height: Math.max(6, h - 28) }]}>
                  <View style={{ flex: d.b, backgroundColor: legenda[1].cor }} />
                  <View style={{ flex: d.a, backgroundColor: legenda[0].cor }} />
                </View>
              </View>
              <Text style={s.rotuloPilha}>{d.rotulo}</Text>
            </View>
          );
        })}
      </View>
      <View style={s.legenda}>
        {legenda.map((l) => (
          <View key={l.nome} style={s.itemLegenda}>
            <View style={[s.amostra, { backgroundColor: l.cor }]} />
            <Text style={s.rotulo}>{l.nome}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  caixa: {
    ...efeitoVidroWeb,
    ...sombraVidro(2),
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: spacing.md,
  },
  segmento: { position: 'absolute', height: 2, backgroundColor: colors.borderStrong, borderRadius: 1 },
  ponto: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textSecondary },
  pontoAtual: { backgroundColor: colors.accent },
  valor: { position: 'absolute', width: 48, textAlign: 'center', fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  eixo: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  rotulo: { fontSize: 11, color: colors.textMuted },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  colunaBarra: { flex: 1, alignItems: 'center', gap: 2 },
  barra: { width: '70%', maxWidth: 28, borderRadius: radius.sm, backgroundColor: colors.borderStrong },
  pilhas: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  colunaPilha: { flex: 1, alignItems: 'center', gap: 2 },
  pilha: { width: '70%', maxWidth: 28, borderRadius: radius.sm, overflow: 'hidden' },
  valorPilha: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  rotuloPilha: { fontSize: 10, color: colors.textMuted },
  legenda: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm, justifyContent: 'center' },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  amostra: { width: 10, height: 10, borderRadius: 2 },
});

// Navegação principal. iOS: barra de abas translúcida (blur) no padrão do UIKit. Android: barra
// inferior do Material 3, com o indicador em pílula atrás do ícone. Web em tela larga: barra
// lateral; em tela estreita, abas embaixo como no celular.
import { Platform, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icone } from '../../components';
import { useResponsivo } from '../../hooks/useResponsivo';
import { alturaAbas, colors, efeitoVidroWeb, esquema, fundoTela, radius, sombraVidro, spacing, vidro } from '../../theme';

function IconeAba({ nome, focused, color }) {
  const icone = <Icone nome={nome} cor={color} ativo={focused} tamanho={24} />;
  if (Platform.OS !== 'android') return icone;
  // Material 3: indicador ativo em pílula de 64×32dp atrás do ícone
  return <View style={[s.pilula, focused && { backgroundColor: colors.accentSoft }]}>{icone}</View>;
}

const ABAS = [
  { name: 'treinar', title: 'Treinar', icone: 'treinar' },
  { name: 'treinos', title: 'Treinos', icone: 'treinos' },
  { name: 'exercicios', title: 'Exercícios', icone: 'exercicios' },
  { name: 'tipos', title: 'Tipos', icone: 'tipos' },
  { name: 'perfil', title: 'Perfil', icone: 'perfil' },
];

export default function AbasLayout() {
  const insets = useSafeAreaInsets();
  const { lateral } = useResponsivo();

  // Vidro: barras translúcidas com desfoque do que está atrás (BlurView também funciona na web)
  const fundoBarra = () => <BlurView tint={esquema === 'dark' ? 'dark' : 'light'} intensity={60} style={StyleSheet.absoluteFill} />;

  const barra = vidro
    ? { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1, height: alturaAbas + (Platform.OS === 'web' ? 0 : insets.bottom) }
    : Platform.select({
    ios: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    android: { backgroundColor: colors.surface, borderTopWidth: 0, height: alturaAbas + insets.bottom },
    default: { backgroundColor: colors.surface, borderTopColor: colors.border, height: alturaAbas },
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: fundoTela },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 12, fontWeight: Platform.OS === 'android' ? '500' : '600' },
        ...(lateral
          ? {
              tabBarPosition: 'left',
              tabBarVariant: 'material',
              tabBarLabelPosition: 'beside-icon',
              tabBarStyle: { backgroundColor: colors.surface, borderRightColor: colors.border, borderRightWidth: 1, paddingTop: spacing.xl, ...efeitoVidroWeb, ...sombraVidro(3) },
              tabBarActiveBackgroundColor: colors.accentSoft,
              tabBarItemStyle: { borderRadius: radius.md },
            }
          : {
              tabBarStyle: barra,
              tabBarLabelPosition: 'below-icon',
              tabBarBackground: vidro ? fundoBarra : Platform.OS === 'ios'
                ? () => <BlurView tint={esquema === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} intensity={80} style={StyleSheet.absoluteFill} />
                : undefined,
            }),
      }}
    >
      {ABAS.map((a) => (
        <Tabs.Screen
          key={a.name}
          name={a.name}
          options={{
            title: a.title,
            tabBarAccessibilityLabel: a.title,
            tabBarIcon: ({ focused, color }) => <IconeAba nome={a.icone} focused={focused} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}

const s = StyleSheet.create({
  pilula: { width: 64, height: 32, borderRadius: radius.indicador, alignItems: 'center', justifyContent: 'center' },
});

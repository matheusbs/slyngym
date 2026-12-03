// Design tokens do SlynGym — fonte única de cores, tipografia, espaçamentos, raios e elevações.
// Os valores se adaptam à plataforma: Android (Material Design 3), iOS (Human Interface Guidelines)
// e Web. Detalhes e regras de uso em DESIGN.md.
import { Appearance, Platform } from 'react-native';
import { clara, escura, vidroClara, vidroEscura } from './paletas';
import { gravarPreferencia, lerPreferencia, recarregarApp } from './preferencias';

// Tema claro/escuro: segue o esquema do sistema (Appearance, o mesmo de useColorScheme) no momento
// em que o app abre. As folhas de estilo são criadas uma vez, então mudar o esquema do sistema
// com o app aberto vale a partir da próxima abertura.
export const esquema = Appearance.getColorScheme() === 'light' ? 'light' : 'dark';

// Estilo da interface: 'vidro' (padrão: glassmorphism, translúcido, cantos pequenos) ou 'classico'.
// Escolhido no Perfil e guardado no aparelho; vale quando o app abre (o botão recarrega o app).
export const estilo = lerPreferencia('slyngym:estilo') === 'classico' ? 'classico' : 'vidro';
export const vidro = estilo === 'vidro';
export const trocarEstilo = () => {
  gravarPreferencia('slyngym:estilo', vidro ? 'classico' : 'vidro');
  return recarregarApp();   // false = precisa fechar e abrir o app
};

export const colors = vidro
  ? (esquema === 'light' ? vidroClara : vidroEscura)
  : (esquema === 'light' ? clara : escura);
// Fundo das telas: sólido no clássico; transparente no vidro, para o fundo colorido (FundoVidro) aparecer
export const fundoTela = vidro ? 'transparent' : colors.bg;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// `botao` é o raio dos botões: pílula no Material 3, retângulo arredondado no iOS e na web
const raiosClassicos = Platform.select({
  android: { sm: 8, md: 12, lg: 16, xl: 28, pill: 999, botao: 999 },
  ios: { sm: 8, md: 10, lg: 14, xl: 20, pill: 999, botao: 12 },
  default: { sm: 6, md: 10, lg: 14, xl: 16, pill: 999, botao: 10 },
});

// Vidro: cantos bem menores em tudo. `acao` e `indicador` são os raios de controles que no clássico são pílulas
const raiosVidro = { sm: 2, md: 4, lg: 6, xl: 8, pill: 6, botao: 4 };
export const radius = vidro
  ? { ...raiosVidro, acao: 4, indicador: 6 }
  : { ...raiosClassicos, acao: 24, indicador: 16 };

// Efeito de vidro na web (no celular, o componente Vidro usa o BlurView do expo-blur)
export const efeitoVidroWeb = Platform.OS === 'web' && vidro
  ? { backdropFilter: 'blur(22px) saturate(160%)', WebkitBackdropFilter: 'blur(22px) saturate(160%)' }
  : null;

// Área mínima de toque: 44pt no iOS (HIG) e 48dp no Android/web (Material)
export const touch = Platform.OS === 'ios' ? { min: 44, large: 50 } : { min: 48, large: 56 };

// Largura (px) a partir da qual a web ganha barra lateral, e a partir da qual as listas viram 2 colunas
export const breakpoints = { largo: 900, muitoLargo: 1200 };

// Altura da barra de abas (sem a área segura de baixo)
export const alturaAbas = Platform.select({ ios: 49, android: 72, default: 64 });

export const fonts = {
  regular: Platform.select({ ios: 'System', android: 'Roboto', default: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }),
};

// Elevação: `elevation` no Android, sombra no iOS, box-shadow na web
export const elevacao = (n) => Platform.select({
  android: { elevation: n * 2 },
  ios: { shadowColor: '#000', shadowOpacity: 0.1 + n * 0.04, shadowRadius: n * 3, shadowOffset: { width: 0, height: n } },
  default: { boxShadow: `0 ${n}px ${n * 3}px rgba(0, 0, 0, ${0.14 + n * 0.04})` },
});

// Sombra do estilo vidro (no clássico não existe: devolve objeto vazio). Camadas suaves dão profundidade ao vidro;
// na web há ainda um brilho de 1 px no topo (luz batendo na borda). `n` = nível (1 controles, 2 painéis, 4 diálogos).
export const sombraVidro = (n = 2) => {
  if (!vidro) return {};
  const escuro = esquema === 'dark';
  const cor = escuro ? '0, 0, 0' : '40, 30, 90';
  const forca = escuro ? 0.28 : 0.16;
  return Platform.select({
    android: { elevation: n * 2 },
    ios: { shadowColor: `rgb(${cor})`, shadowOpacity: forca + n * 0.03, shadowRadius: n * 5, shadowOffset: { width: 0, height: n * 2 } },
    default: {
      boxShadow: `0 ${n * 2}px ${n * 8}px rgba(${cor}, ${forca + n * 0.03}), 0 1px 2px rgba(${cor}, ${forca}), inset 0 1px 0 rgba(255, 255, 255, ${escuro ? 0.12 : 0.55})`,
    },
  });
};

const nums = { fontVariant: ['tabular-nums'] };
const f = fonts.regular;

// Hierarquia tipográfica por plataforma: título grande no iOS (34pt), Roboto Medium no Android
const ios = Platform.OS === 'ios';
const android = Platform.OS === 'android';
export const type = {
  display: { fontFamily: f, fontSize: 40, fontWeight: android ? '500' : '800', letterSpacing: -1, color: colors.text, ...nums },
  stat: { fontFamily: f, fontSize: 28, fontWeight: android ? '500' : '800', letterSpacing: -0.5, color: colors.text, ...nums },
  h1: { fontFamily: f, fontSize: ios ? 34 : 28, fontWeight: ios ? '700' : android ? '500' : '800', letterSpacing: ios ? 0.37 : -0.5, color: colors.text },
  h2: { fontFamily: f, fontSize: ios ? 22 : 20, fontWeight: android ? '500' : '700', color: colors.text },
  title: { fontFamily: f, fontSize: ios ? 17 : 16, fontWeight: ios ? '600' : android ? '500' : '700', color: colors.text },
  body: { fontFamily: f, fontSize: ios ? 16 : 15, fontWeight: '400', color: colors.text },
  caption: { fontFamily: f, fontSize: 13, fontWeight: '500', color: colors.textSecondary },
  label: { fontFamily: f, fontSize: ios ? 12 : 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textSecondary },
};

// Formata número em pt-BR (52.5 -> "52,5")
export const formatarNumero = (n) => (n == null ? '—' : String(n).replace('.', ','));

export const theme = { colors, spacing, radius, touch, type, elevacao, breakpoints, alturaAbas };
export default theme;

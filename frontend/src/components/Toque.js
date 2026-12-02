import { Platform, Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

// Pressable que se comporta como cada plataforma espera:
//   Android: ondulação (ripple) recortada no formato do botão
//   iOS:     opacidade suave enquanto pressionado
//   Web:     cursor de mão, estado de hover e (via CSS global) anel de foco ao navegar por teclado
// Aceita as mesmas props do Pressable (style pode ser objeto ou função) e:
//   hoverStyle        -> estilo no hover (web); por padrão, leve transparência
//   ripple            -> false desliga a ondulação
//   rippleColor       -> cor da ondulação no Android
//   rippleBorderless  -> ondulação circular que ultrapassa o botão (ícones)
export function Toque({
  style, hoverStyle, ripple = true, rippleColor, rippleBorderless = false, android_ripple, ...props
}) {
  const comRipple = Platform.OS === 'android' && ripple;
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={comRipple ? (android_ripple ?? { color: rippleColor ?? colors.ripple, borderless: rippleBorderless }) : undefined}
      {...props}
      style={(estado) => [
        typeof style === 'function' ? style(estado) : style,
        comRipple && !rippleBorderless && s.recorta,
        Platform.OS === 'ios' && estado.pressed && s.pressionadoIos,
        Platform.OS === 'web' && (props.disabled ? s.semAcao : s.mao),
        Platform.OS === 'web' && estado.hovered && !props.disabled && (hoverStyle ?? s.hover),
      ]}
    />
  );
}

const s = StyleSheet.create({
  recorta: { overflow: 'hidden' },
  pressionadoIos: { opacity: 0.6 },
  mao: { cursor: 'pointer' },
  semAcao: { cursor: 'default' },
  hover: { opacity: 0.88 },
});

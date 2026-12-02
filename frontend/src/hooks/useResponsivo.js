import { Platform, useWindowDimensions } from 'react-native';
import { breakpoints } from '../theme';

// Informações de layout para adaptar a interface ao tamanho da janela.
//   lateral: web em tela larga → navegação em barra lateral (no celular, abas embaixo)
//   colunas: listas em 1 ou 2 colunas
//   larguraConteudo: largura máxima da coluna de conteúdo
export function useResponsivo() {
  const { width, height } = useWindowDimensions();
  const largo = width >= breakpoints.largo;
  const colunas = width >= breakpoints.muitoLargo ? 2 : 1;
  return {
    width,
    height,
    largo,
    lateral: Platform.OS === 'web' && largo,
    colunas,
    larguraConteudo: colunas === 2 ? 1100 : largo ? 720 : 560,
  };
}

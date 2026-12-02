import { useEffect, useRef } from 'react';
import { Platform, ScrollView } from 'react-native';

// Faixa horizontal rolável (ex.: filtros de categoria). No celular rola com o dedo; na web,
// onde não há toque, também rola com a roda do mouse (convertida para horizontal), arrastando
// com o botão pressionado e com o gesto horizontal do touchpad.
export function FaixaRolavel({ children, style }) {
  const ref = useRef(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = ref.current?.getScrollableNode?.();
    if (!el) return undefined;

    // Roda do mouse: só intercepta quando a faixa realmente pode rolar para aquele lado
    const aoRodar = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // touchpad horizontal já funciona
      const max = el.scrollWidth - el.clientWidth;
      const vaiPara = el.scrollLeft + e.deltaY;
      if (max <= 0 || (e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max)) return;
      el.scrollLeft = Math.max(0, Math.min(max, vaiPara));
      e.preventDefault();
    };

    // Arrastar com o mouse
    let inicioX = 0;
    let inicioScroll = 0;
    let arrastando = false;
    let moveu = false;
    const aoMover = (e) => {
      const dx = e.clientX - inicioX;
      if (Math.abs(dx) > 5) moveu = true;
      if (moveu) el.scrollLeft = inicioScroll - dx;
    };
    const aoSoltar = () => {
      arrastando = false;
      el.style.cursor = '';
      window.removeEventListener('mousemove', aoMover);
      window.removeEventListener('mouseup', aoSoltar);
    };
    const aoPressionar = (e) => {
      if (e.button !== 0) return;
      arrastando = true;
      moveu = false;
      inicioX = e.clientX;
      inicioScroll = el.scrollLeft;
      el.style.cursor = 'grabbing';
      window.addEventListener('mousemove', aoMover);
      window.addEventListener('mouseup', aoSoltar);
    };
    // Depois de arrastar, o clique que o navegador dispara ao soltar não deve selecionar um chip
    const aoClicar = (e) => {
      if (moveu) { e.stopPropagation(); e.preventDefault(); moveu = false; }
    };

    el.addEventListener('wheel', aoRodar, { passive: false });
    el.addEventListener('mousedown', aoPressionar);
    el.addEventListener('click', aoClicar, true);
    return () => {
      el.removeEventListener('wheel', aoRodar);
      el.removeEventListener('mousedown', aoPressionar);
      el.removeEventListener('click', aoClicar, true);
      if (arrastando) aoSoltar();
    };
  }, []);

  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={style}>
      {children}
    </ScrollView>
  );
}

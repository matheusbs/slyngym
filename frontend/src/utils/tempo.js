// Formatação de tempos (segundos → texto).

// Tempo de descanso: "45 s", "1:00", "1:30"
export const formatarDescanso = (seg) =>
  seg < 60 ? `${seg} s` : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;

// Cronômetro do treino em andamento: "05:07" ou "1:05:07"
export function formatarCronometro(seg) {
  const h = Math.floor(seg / 3600);
  const m = String(Math.floor((seg % 3600) / 60)).padStart(2, '0');
  const s = String(seg % 60).padStart(2, '0');
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}

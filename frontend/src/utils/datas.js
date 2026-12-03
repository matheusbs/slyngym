// Datas vindas do banco: o SQLite guarda "2026-12-02 18:30:00" (horário local, sem fuso).

export const paraData = (s) => new Date(s.replace(' ', 'T'));

export const hora = (s) => paraData(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dia = (s) => paraData(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// "ter, 01/12 · 18:00"
export function dataHora(s) {
  const d = paraData(s);
  const diaSemana = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
  return `${diaSemana} · ${hora(s)}`;
}

// "hoje", "ontem" ou "há N dias", comparando só as datas (sem as horas)
export function quando(s) {
  const d = paraData(s);
  const agora = new Date();
  const dias = Math.round((new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()) -
    new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
}

// Duração do treino: "40 s", "52 min" ou "1h 05min"
export function duracao(seg) {
  if (seg < 60) return `${seg} s`;
  const min = Math.round(seg / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}min`;
}

// "2026-12-02" -> "02/12" (rótulo curto de gráficos; a data já vem como AAAA-MM-DD)
export const dataCurta = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

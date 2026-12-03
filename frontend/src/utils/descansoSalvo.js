// Guarda o cronômetro de descanso no aparelho para ele continuar depois de recarregar a página.
// O descanso é { fim (ms), total, titulo, detalhe }: como `fim` é um horário absoluto, o tempo
// que passou com o app fechado já está contado. Só volta se ainda não terminou.

export const CHAVE_DESCANSO = 'slyngym.descanso';

export const serializarDescanso = (descanso) => (descanso ? JSON.stringify(descanso) : '');

export function restaurarDescanso(texto, agora = Date.now()) {
  if (!texto) return null;
  try {
    const d = JSON.parse(texto);
    const valido = d && Number.isFinite(d.fim) && Number.isFinite(d.total) && d.total > 0 && d.fim > agora;
    // `total` não pode ser absurdo (arquivo adulterado): o descanso mais longo do app é 15 min + os "+15 s"
    if (!valido || d.fim - agora > 3600_000) return null;
    return {
      fim: d.fim,
      total: d.total,
      titulo: typeof d.titulo === 'string' ? d.titulo.slice(0, 80) : 'Descanso',
      detalhe: typeof d.detalhe === 'string' ? d.detalhe.slice(0, 120) : '',
    };
  } catch {
    return null;
  }
}

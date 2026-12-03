// Divisões de um tipo de treino vêm como "A,B,C": devolve a lista sem espaços nem itens vazios.
export const separarDivisoes = (texto) => texto.split(',').map((d) => d.trim()).filter(Boolean);

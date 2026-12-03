// Versão web de preferencias.js: localStorage (síncrono) e recarga da página.
export const lerPreferencia = (chave) => {
  try { return window.localStorage.getItem(chave); } catch { return null; }
};

export const gravarPreferencia = (chave, valor) => {
  try { window.localStorage.setItem(chave, valor); } catch { /* modo privado: vale só nesta abertura */ }
};

export function recarregarApp() {
  window.location.reload();
  return true;
}

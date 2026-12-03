// Preferências guardadas no aparelho (nativo: armazenamento chave-valor do expo-sqlite, síncrono).
// O tema é criado quando o app abre, então precisa ler a escolha de forma síncrona.
// Na web existe preferencias.web.js (localStorage), que o Metro escolhe no lugar deste.
import { DevSettings } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

export const lerPreferencia = (chave) => {
  try { return Storage.getItemSync(chave); } catch { return null; }
};

export const gravarPreferencia = (chave, valor) => {
  try { Storage.setItemSync(chave, valor); } catch { /* sem armazenamento: vale só nesta abertura */ }
};

// Recria o app para o tema novo valer. Devolve false quando não dá para recarregar sozinho
// (app instalado sem expo-updates): aí o aviso pede para fechar e abrir de novo.
export function recarregarApp() {
  if (__DEV__) { DevSettings.reload(); return true; }
  return false;
}

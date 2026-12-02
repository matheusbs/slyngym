import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Platform } from 'react-native';
import { colors } from '../theme';

// Ícones no estilo da plataforma: Material (Android) e Ionicons, no traço do iOS (iOS e web).
// `ativo` escolhe a versão preenchida (item selecionado) ou só o contorno.
const ICONES = {
  treinar: { ion: ['play-circle', 'play-circle-outline'], mat: ['play-circle', 'play-circle-outline'] },
  treinos: { ion: ['barbell', 'barbell-outline'], mat: ['dumbbell', 'dumbbell'] },
  exercicios: { ion: ['list', 'list-outline'], mat: ['format-list-bulleted', 'format-list-bulleted'] },
  tipos: { ion: ['albums', 'albums-outline'], mat: ['view-grid', 'view-grid-outline'] },
  perfil: { ion: ['person', 'person-outline'], mat: ['account', 'account-outline'] },
  voltar: { ion: ['chevron-back', 'chevron-back'], mat: ['arrow-left', 'arrow-left'] },
};

export function Icone({ nome, tamanho = 24, cor = colors.text, ativo = false }) {
  const def = ICONES[nome];
  const i = ativo ? 0 : 1;
  if (Platform.OS === 'android') return <MaterialCommunityIcons name={def.mat[i]} size={tamanho} color={cor} accessible={false} />;
  return <Ionicons name={def.ion[i]} size={tamanho} color={cor} accessible={false} />;
}

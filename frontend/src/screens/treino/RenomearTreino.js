import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../../api';
import { Banner, Button, Card, TextField } from '../../components';
import { TEXTO } from '../../limites';
import { spacing, type } from '../../theme';

// Formulário para renomear o treino (PUT /api/treinos/:id só com o nome: tipo e divisão ficam como estão)
export function RenomearTreino({ treino, onRenomeado, onCancelar }) {
  const [nome, setNome] = useState(treino.nome);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const vazio = !nome.trim();

  async function salvar() {
    if (vazio) return;
    setSalvando(true);
    try {
      await api.renomearTreino(treino.id, nome.trim());
      onRenomeado();
    } catch (e) {
      setErro(e.message);
      setSalvando(false);
    }
  }

  return (
    <Card>
      <Text style={[type.h2, { marginBottom: spacing.md }]}>Renomear treino</Text>
      <TextField label="Nome" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} maxLength={TEXTO.nome} autoFocus selectTextOnFocus onSubmitEditing={salvar} />
      <Banner erro={erro} aoExpirar={() => setErro(null)} />
      <Button title="Salvar nome" size="lg" full onPress={salvar} loading={salvando} disabled={vazio || nome.trim() === treino.nome} />
      <Button title="Cancelar" variant="ghost" full onPress={onCancelar} style={{ marginTop: spacing.sm }} />
    </Card>
  );
}

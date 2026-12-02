import { Redirect } from 'expo-router';

// A abertura do app cai na aba Treinar
export default function Inicio() {
  return <Redirect href="/treinar" />;
}

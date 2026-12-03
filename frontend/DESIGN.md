# DESIGN.md — SlynGym

Guia visual do redesign: estética **dark-first, atlética e de alto contraste**, pensada para uso com
uma mão durante o treino. Tokens em [`src/theme.js`](src/theme.js); componentes base em
[`src/components/`](src/components/).

---

## 1. Diagnóstico da interface atual

Auditoria do código em `App.js`, `src/components/ui.js` e `src/screens/*`.

**Stack disponível:** Expo 58 + React Native 0.88 + `react-native-web`, JavaScript (sem TypeScript).
Não há NativeWind/Tailwind, biblioteca de ícones, navegação ou `react-native-safe-area-context`
instalados. Estilo = `StyleSheet` puro. **Decisão:** manter zero dependências novas; tokens num
`theme.js` (o projeto é JS — um `theme.ts` exigiria configurar TypeScript só para isso).

| # | Problema | Onde | Impacto no treino |
|---|---|---|---|
| 1 | Paleta clara (branco + laranja), sem tema escuro | `ui.js` (`cores`) | Ofusca em academia com pouca luz; baixo destaque das ações |
| 2 | Tokens só de cor; espaçamentos, tamanhos de fonte e raios "soltos" | todas as telas | Ritmo visual irregular, difícil de manter |
| 3 | Muitos estilos inline (`style={{…}}`) dentro das telas | `TreinosScreen`, `TreinoDetalheScreen` | Inconsistência entre telas, código ruidoso |
| 4 | Áreas de toque pequenas: chips (~30pt), "Excluir", "✕" do histórico (~16pt), link "Voltar" | vários | Erro de toque com a mão suada/ocupada |
| 5 | Abas no topo da tela | `App.js` | Fora do alcance do polegar |
| 6 | Hierarquia fraca: carga (18px) e séries × reps (texto de 13px na mesma linha do grupo muscular) | `ItemExercicio` | O número que importa não salta aos olhos |
| 7 | Campo de carga estreito (100px), sem incremento rápido | `ItemExercicio` | Digitar "52,5" a cada série é lento |
| 8 | Sem feedback ao salvar carga (só a lista muda) | `ItemExercicio` | Usuário não tem certeza se salvou |
| 9 | Sem estado de loading na lista de treinos (mostra "Nenhum treino" enquanto carrega) | `TreinosScreen` | Mensagem falsa de vazio |
| 10 | Ações destrutivas com o mesmo peso visual e perto das principais | detalhe do treino | Exclusões acidentais |
| 11 | `SafeAreaView` do `react-native` (obsoleto, sem efeito no Android) | `App.js` | Conteúdo sob a barra de status |

**Lacunas em relação ao briefing (não implementadas, por serem regra de negócio nova):**
o app não tem **cronômetro de descanso** nem **marcação de séries concluídas** — o modelo de dados
registra apenas a carga por exercício/dia. Os componentes já preveem o visual (ver §6), mas a
funcionalidade depende de aprovação.

---

## 2. Paleta

| Token | Valor | Uso |
|---|---|---|
| `bg` | `#0B0D10` | Fundo de todas as telas |
| `surface` | `#151921` | Cards, barra de abas |
| `surfaceRaised` | `#1C222C` | Inputs, botões secundários, skeleton |
| `border` | `#232A35` | Bordas sutis de cards e inputs |
| `borderStrong` | `#2F3845` | Foco / hover / divisórias fortes |
| `text` | `#F4F6F8` | Texto principal e números |
| `textSecondary` | `#9AA4B2` | Rótulos, descrições (≈ 7:1 sobre `surface`) |
| `textMuted` | `#5F6B7A` | Placeholders, informação dispensável |
| `accent` | `#C6FF3D` | **Ação principal**, carga, item ativo, sucesso |
| `onAccent` | `#0B0D10` | Texto sobre o accent (≈ 16:1) |
| `accentSoft` | `rgba(198,255,61,0.12)` | Fundo de badges/tiles de destaque |
| `danger` | `#FF5A5F` | Excluir, erro |
| `dangerSoft` | `rgba(255,90,95,0.12)` | Fundo de banner de erro |
| `warning` | `#FFB020` | Avisos |

Regra: **uma** ação em accent por área visível. Accent nunca como cor de texto longo.

## 3. Tipografia

Fonte do sistema (SF / Roboto / Segoe), sem fontes extras. Números sempre com `tabular-nums`
para não "pular" ao mudar.

| Estilo | Tamanho / peso | Uso |
|---|---|---|
| `display` | 40 / 800, tracking −1 | Número principal (carga no input) |
| `stat` | 28 / 800 | Números de séries, reps, última carga, resumo |
| `h1` | 28 / 800, tracking −0.5 | Título da tela |
| `h2` | 20 / 700 | Título de seção/card grande |
| `title` | 17 / 700 | Nome do treino / exercício |
| `body` | 15 / 400 | Texto corrido |
| `caption` | 13 / 500 | Metadados |
| `label` | 11 / 700, CAIXA ALTA, tracking 1.2 | Rótulos de números ("SÉRIES", "ÚLTIMA") |

Hierarquia: **número > rótulo**. O rótulo fica acima, pequeno e em `textSecondary`.

## 4. Espaçamento, bordas e toque

- Escala de 4pt: `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32`.
- Margem lateral das telas: `lg` (16). Espaço entre cards: `md` (12). Padding interno de card: `lg`.
- Raios: `sm 8` (badges), `md 12` (inputs, botões), `lg 16` (cards), `pill 999` (chips).
- Bordas: 1px `border`; card destacado = 1px `accent`.
- **Toque mínimo: 48pt** (acima dos 44pt do briefing) em botões, chips, steppers, itens de lista.
- Ações primárias em largura total na parte de baixo do card (zona do polegar).
- Sem sombras nem gradientes: separação por superfície + borda.

## 5. Componentes base (`src/components`)

| Componente | Variantes / props principais | Notas |
|---|---|---|
| `Button` | `primary` · `secondary` · `ghost` · `danger`; `size` `md` (48) / `lg` (56); `loading`, `icon`, `full` | Estado pressionado reduz opacidade e escala 0.98 |
| `Card` | `highlight` (borda accent), `onPress` | Pressável quando recebe `onPress` |
| `TextField` | `label` + props de `TextInput` | Altura 48, foco com borda `borderStrong` |
| `NumberStepper` | `value`, `onChange`, `step`, `unit`, `label` | Botões −/+ de 56pt e número em `display`; aceita vírgula |
| `Badge` | `neutral` · `accent` · `danger` | Rótulos curtos (tipo, grupo, "Registrado") |
| `ScreenHeader` | `eyebrow`, `title`, `subtitle`, `onBack`, `right` | "Voltar" com 48pt de área |
| `Stat` | `label`, `value`, `unit`, `accent`, `size` | Bloco número + rótulo |
| `Chips` | `opcoes`, `valor`, `onChange` | Chips de 44pt, ativo em accent |
| `Banner` | `erro` · `sucesso` | Feedback inline |
| `EmptyState`, `SkeletonCard` | — | Estados vazio e carregando |

Importe sempre de `src/components` (barrel `index.js`) e de `src/theme`. O antigo `ui.js` foi removido
depois que todas as telas migraram.

## 6. Padrões de tela

- **Navegação:** barra de abas **embaixo**, 64pt, item ativo em accent.
- **Dashboard:** cabeçalho → resumo em números → treinos agrupados por tipo (tile grande com a
  letra da divisão) → "Novo treino" recolhido num botão.
- **Treino ativo:** cabeçalho com voltar → resumo (exercícios, séries totais) → um card por
  exercício com **SÉRIES · REPS · ÚLTIMA CARGA** em números grandes → ao abrir: stepper de carga
  (±2,5 kg, pré-preenchido com a última carga), observação, botão "Registrar carga" em largura total,
  confirmação visual (card com borda accent + badge "✓ Registrado") e histórico com a variação em
  relação ao registro anterior.
- **Perfil:** cartão do atleta (iniciais + objetivo) → peso, altura e IMC em números (faixa da OMS
  como contexto) → formulário.
- **Tipos:** um card por tipo com as divisões como tiles (A, B, C) → "Novo tipo" recolhido, com
  prévia das divisões enquanto digita.
- **Exercícios:** busca + filtro de grupo em faixa rolável horizontal → lista agrupada por grupo
  muscular, linhas de 56pt → "Novo exercício" recolhido.
- **Loading:** skeletons no formato do conteúdo, nunca texto de "vazio" durante a carga.
- **Vazio:** mensagem curta + ação para resolver.
- **Destrutivo:** sempre `ghost`/`danger`, no fim da tela, longe da ação principal.
- **Futuro (aguardando aprovação):** cronômetro de descanso em `display` fixo no rodapé e checklist
  de séries com `Card highlight` ao concluir.

## Estilo "Vidro" (glassmorphism)

Alternativa à interface clássica, escolhida no Perfil (seção Aparência). Vive nos mesmos tokens de `src/theme/`:

- `estilo` / `vidro`: qual está ativo, lido do aparelho ao abrir o app (`preferencias.js` no celular, `preferencias.web.js` na web). `trocarEstilo()` grava a outra opção e recarrega.
- Paletas `vidroEscura` e `vidroClara` em `paletas.js`: superfícies em `rgba` (translúcidas), bordas brancas finas e acento azul-claro (`#A5C8FF` no escuro, `#1F4FD8` no claro).
- Raios menores: `sm 2 · md 4 · lg 6 · xl 8 · botao 4`. Controles que no clássico são pílulas usam `radius.acao` e `radius.indicador`; evite números fixos de `borderRadius`.
- `fundoTela`: no vidro é transparente, para o `FundoVidro` (base + três manchas de cor desfocadas, atrás de tudo) aparecer. Use `fundoTela` no fundo de telas e `colors.bg` só como cor base.
- Desfoque: web usa `backdrop-filter` (`efeitoVidroWeb`); celular usa o `BlurView` do `expo-blur` (componentes `Vidro` e `DesfoqueVidro`). `Card` e `AdaptiveModal` já aplicam.
- A navegação (`ThemeProvider` em `app/_layout.js`) também precisa de fundo transparente, senão aparece o cinza padrão da biblioteca.
- Texto sobre vidro depende do fundo atrás; ao criar telas novas, confira o contraste (mínimo 4,5:1) com as manchas de cor.
- Na web, as telas que perdem o foco continuam montadas (abas) ou por baixo (pilha). Como o fundo do vidro é transparente, o `ScreenContainer` as esconde (`display: none`) quando não estão em foco. Toda tela nova deve usar o `ScreenContainer`, senão a tela anterior aparece atrás dela.

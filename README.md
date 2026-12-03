# SlynGym — React Native (Expo, web) + Node.js

App de exemplo para uma aula de desenvolvimento web e integração frontend ↔ backend:
planeja e executa treinos de academia (perfil, tipos de treino, catálogo de exercícios,
séries, repetições, cargas, descansos e histórico de treinos).

## Como rodar

Requer **Node.js 22.13+** (o banco usa o SQLite nativo do Node, sem instalar nada a mais).

**Atalho (Windows):** na pasta do projeto, um comando sobe a API e o app web, cada um em sua janela minimizada (continuam rodando se você fechar o terminal), e abre o navegador:

```powershell
powershell -ExecutionPolicy Bypass -File .\iniciar.ps1
```

Para parar os dois: `powershell -ExecutionPolicy Bypass -File .\parar.ps1`. O `iniciar.ps1` instala as dependências na primeira vez, não duplica o que já estiver rodando e aceita `-SemNavegador`.

Ou manualmente:

```
cd backend
npm install
npm run dev          # API em http://localhost:3001
```

```
cd frontend
npm install
npm run web          # app em http://localhost:8081
```

O banco `backend/academia.db` é criado na primeira execução com dados de exemplo
(tipos Full Body/AB/ABC, 21 exercícios, Treino A e Treino B). Para recomeçar do zero, apague o arquivo.
Bancos criados em versões anteriores são atualizados sozinhos ao iniciar o servidor (novas tabelas e colunas).

## O que o app faz

O app tem cinco abas, na barra inferior:

| Aba | Para quê |
|---|---|
| **Treinar** | Recomenda o treino do dia, inicia, acompanha e conclui a sessão |
| **Treinos** | Criar e planejar treinos: exercícios, séries, repetições e descansos |
| **Exercícios** | Catálogo de exercícios, com busca e filtro por grupo muscular |
| **Tipos** | Tipos de treino (Full Body, AB, ABC...) e suas divisões; criar, editar e excluir |
| **Perfil** | Nome, objetivo, peso, altura, idade e % de gordura (toque na informação para editar), IMC, massa livre de gordura, taxa metabólica basal e histórico de treinos |

### Planejar × treinar

- Na aba **Treinos** o treino só é *planejado*: ajuste de séries, repetições e dos dois descansos
  (entre séries e entre exercícios), adicionar e remover exercícios, excluir o treino. Aqui nada é executado.
- Na aba **Treinar** o treino é *executado*: cronômetro do treino, carga de cada exercício, marcação das séries
  feitas e cronômetro de descanso.

### Treino do dia (aba Treinar)

- **Recomendação:** o servidor recomenda o treino que vem depois do último concluído, dentro do mesmo tipo
  (no AB: A → B → A → ...). Sem histórico, começa pelo primeiro treino. É possível escolher outro treino.
- **Treino em andamento:** só existe um por vez. Ele sobrevive à troca de aba e ao recarregar a página.
  Pode ser **concluído** (entra no histórico) ou **cancelado** (é descartado; as cargas já anotadas ficam).
- **Séries:** durante o treino, cada exercício mostra uma bolinha por série. Tocar na próxima marca a série
  como feita (e grava carga e repetições do momento); tocar na última marcada desfaz. Toques repetidos
  em sequência são ignorados até a resposta do servidor chegar (e a API também recusa a série duplicada).
- **Descanso:** ao marcar uma série, um cronômetro regressivo aparece no topo. Entre séries usa o descanso
  entre séries do exercício; na última série do exercício usa o descanso entre exercícios. Tem **+15 s** e
  **Pular**, e no fim vibra (celular) ou toca um bip (web).
- **Carga:** os botões −/+ (de 2,5 em 2,5 kg) registram a carga no histórico do exercício depois de uma
  pequena pausa (debounce), sem precisar abrir o exercício. Se você sair da tela antes da pausa terminar,
  o ajuste é gravado na saída, não se perde.

### Progressão de cargas (aba Perfil)

A seção **Progressão de cargas** do perfil lista só os exercícios que já têm carga registrada (sem registro, não aparece). Toque em um para ver a evolução: carga atual, inicial e recorde, variação em kg e %, 1RM estimado, gráfico de barras por dia e a lista dia a dia (com séries e volume).

- Junta as duas fontes que o app já grava: **séries de treinos concluídos** (`series_executadas`) e **anotações de carga** dos botões −/+ (`registros_carga`). Nada novo é gravado.
- O exercício é o mesmo mesmo que apareça em treinos diferentes (agrupa por `exercicio_id`, não por item do treino).
- Cada dia mostra a **maior carga** usada; volume = Σ carga × repetições; 1RM estimado pela fórmula de Epley: carga × (1 + reps ÷ 30).
- Treinos cancelados ou em andamento não entram, só os concluídos.

### Composição corporal (aba Perfil)

Você informa o **% de gordura**; o app calcula o restante (nada disso é gravado, só o % de gordura):

- **Massa livre de gordura (kg)** = peso × (1 − %gordura ÷ 100)
- **Basal (kcal/dia)** = 370 + 21,6 × massa livre de gordura (fórmula de Katch-McArdle)

**Evolução corporal:** cada vez que você salva o perfil com peso, o app guarda a medida do dia (peso, altura e % de gordura) na tabela `medidas_corporais`, uma por dia (salvar de novo no mesmo dia atualiza a do dia). A seção **Evolução corporal** do Perfil mostra três gráficos: **Peso** (linha), **IMC** (linha) e **Composição** (barras empilhadas de massa livre de gordura + massa gorda). Os gráficos usam só `View`s, sem biblioteca. O eixo das linhas não começa em zero, para variações pequenas aparecerem; os valores ficam escritos. A composição precisa do % de gordura em cada medida. Para ver evolução é preciso medir em dias diferentes.

`GET` e `PUT /api/perfil` devolvem `percentual_gordura` (1 a 70), `massa_livre_gordura_kg` e `basal_kcal`. Sem peso ou sem % de gordura, os dois calculados vêm `null`. Bancos antigos ganham a coluna `percentual_gordura` automaticamente ao subir o backend.

### Validação de séries e repetições
- Limites: **séries de 1 a 20** e **repetições de 1 a 100**, sempre inteiros — sem zero, negativos, decimais ou texto.
- Backend (`backend/src/validacao.js`, `LIMITES`): rejeita com HTTP 400 e mensagem clara (criar/editar exercício do treino e registrar série).
- Frontend (`frontend/src/limites.js`, espelho do backend): o campo só aceita dígitos (o `-` não é digitado), valores fora do intervalo são corrigidos ao sair do campo com um aviso, e o formulário "Adicionar exercício" valida antes de enviar.

### Limites dos campos digitados
| Campo | Limite |
|---|---|
| Nome (perfil, exercício, tipo, treino) | até 60 caracteres, obrigatório |
| Grupo muscular / Objetivo | até 40 caracteres |
| Descrição / Observação da carga | até 200 caracteres |
| Divisões do tipo | até 10 itens diferentes, 10 caracteres cada |
| Idade / Peso / Altura | 10–120 anos (inteiro) / 20–400 kg / 100–260 cm |
| % de gordura | 1–70 |
| Carga | 0–1000 kg |

Os limites ficam em `backend/src/validacao.js` (`TEXTO`, `NUMEROS`) e são espelhados em `frontend/src/limites.js`. A tela impede digitar além do tamanho (`maxLength`) e a API valida de novo.

### Treinos e tipos de treino
Todo treino pertence a um **tipo** e ocupa uma das **sessões** (divisões A, B, C...) desse tipo. Ao criar um treino, escolhe-se o tipo e então a sessão, entre as divisões que o tipo define (Full Body tem 1, AB tem 2, ABC tem 3). A API valida: tipo e divisão obrigatórios, a divisão precisa existir no tipo (400) cada divisão tem um só treino (409) e as sessões são cadastradas em ordem (A, depois B, depois C: 409 se pular). No formulário só a próxima sessão da sequência fica disponível (as outras aparecem apagadas), e uma divisão que já tem treino não pode ser removida do tipo.

### Tipo ativo e exclusão de grupo
- **Um tipo ativo por vez** (coluna `ativo` em `tipos_treino`, com índice único parcial). Na aba **Treinos**, cada grupo (tipo) tem um interruptor discreto **Ativo**, que ao ligar troca o tipo ativo (`PUT /api/tipos-treino/:id/ativar`). Só o tipo ativo recebe treinos novos (409 nos outros) e só os treinos dele aparecem em **Treinar** e entram na recomendação do treino do dia.
- **Excluir grupo**: na aba **Treinos**, cada grupo (tipo) tem o botão **Excluir grupo**, que apaga de uma vez o grupo e todos os treinos dele (`DELETE /api/tipos-treino/:id/grupo`), com confirmação. Isso apaga também exercícios, cargas e histórico desses treinos e o próprio tipo; se era o ativo, o primeiro que sobrar assume. Recusa (409) se houver treino do grupo em andamento.

### Popular o banco com uma simulação
Na pasta `backend`, `npm run popular` guarda uma cópia do banco (`backups/academia.backup-AAAA-MM-DD-HHMMSS.db`), apaga tudo e recria: perfil, 13 medidas corporais (12 semanas), 30 exercícios, 3 tipos (AB ativo), 6 treinos e 8 semanas de treinos feitos do AB, com as cargas subindo em degraus. A simulação é repetível (mesma semente), com datas relativas a hoje.

### Desempenho
- A progressão de cargas usa 3 consultas agrupadas no SQLite (antes: 2 por exercício). Medido no banco simulado: 13,8 ms → 2,4 ms.
- Banco em modo WAL com `busy_timeout` de 5 s: leituras não travam gravações e outro processo gravando não causa "database is locked".
- Listas que só crescem têm limite: cargas anotadas (`?limite=`, padrão 50, máximo 200) e medidas corporais (365 mais recentes).
- Ao abrir o app, só `GET /api/sessoes/andamento` (leve) recupera o treino em andamento.
- As abas não são mais remontadas ao voltar a elas: só os dados são atualizados em segundo plano. O hook `useRespostaAtual` ignora respostas atrasadas (tela fechada ou busca mais nova).

### Testes

```bash
cd backend  && npm test    # validações + API de ponta a ponta + segurança (node:test, sem dependências)
cd frontend && npm test    # formatação, limites e cliente HTTP (o fetch é o único dublê)
```

Os testes do backend sobem o servidor de verdade, com um banco SQLite temporário e uma porta livre
por arquivo, e conversam com ele por HTTP; nada do código do servidor é simulado. Cada teste que mexe em
estado monta o próprio cenário, então a ordem não importa.

### Segurança da API

- Por padrão a API escuta só em `127.0.0.1` (ninguém na rede alcança) e recusa `Host` que não seja local (DNS rebinding).
- CORS restrito ao app web (`http://localhost:8081`); outras origens via `CORS_ORIGIN` (separadas por vírgula).
- Para usar no celular: `HOST=0.0.0.0 API_TOKEN=um-segredo npm run dev` no backend e `EXPO_PUBLIC_API_TOKEN=um-segredo` no app. Com `API_TOKEN`, toda rota exige `Authorization: Bearer`, menos `/api/health`.
- Cabeçalhos de segurança com `helmet` e limite de requisições por IP (`RATE_LIMIT_MAX`, padrão 300 por minuto; excedeu = 429).
- **O `EXPO_PUBLIC_API_TOKEN` vai embutido no código do app**: quem abre o app web ou descompila o aplicativo lê o token. Serve para rede local e aula, não é segredo em produção.
- **Produção:** `NODE_ENV=production`, instalar com `npm ci`, backend em `127.0.0.1` atrás de um proxy reverso com HTTPS (Caddy ou Nginx) e `TRUST_PROXY=1`; no app, `EXPO_PUBLIC_API_URL=https://...`. O token fixo deve dar lugar a login por usuário.
- Cópias do banco (`npm run popular`) ficam em `backend/backups/` (fora do Git, sem criptografia): apague as antigas ou guarde-as em local protegido.
- No celular, o servidor do Metro roda com `--localhost` por padrão (só este computador); para abrir no aparelho, suba-o sem essa opção só durante o teste.
- Sem login por usuário: o app é de uso pessoal. Para vários usuários seria preciso autenticação e dados separados por conta.

### Robustez da API

- Requisição sem corpo JSON cai em validação (400), não em erro 500.
- Datas de carga precisam ser reais (AAAA-MM-DD) e não podem ser futuras; carga em item inexistente devolve 404.
- Treino sem nenhuma série não pode ser concluído (409: cancele em vez disso).
- Não se exclui um treino com sessão em andamento (409) nem se inicia treino de tipo inativo (409).

### Duração do treino
Ao editar um treino (aba Treinos) aparece a **duração média** dos treinos concluídos (`duracao_media_min` em `GET /api/treinos/:id`). Sem nenhum concluído, mostra uma **estimativa** pelas séries e descansos.

### Histórico (aba Perfil)

Lista os últimos 10 treinos concluídos com data e hora, treino executado, duração e quantidade de séries feitas.

## Arquitetura

```
[ React Native (Expo Web) ]  --fetch/JSON-->  [ Express (Node) ]  --SQL-->  [ SQLite ]
   frontend/src/screens         HTTP :3001      backend/src/routes           academia.db
   frontend/src/api.js                          backend/src/db.js
```

| Camada | Arquivo | Papel |
|---|---|---|
| Tela | `frontend/src/screens/*.js` | Estado (`useState`), efeitos (`useEffect`) e interface |
| Componentes | `frontend/src/components/*.js` | Botão, cartão, campos, −/+, `ScreenContainer`, `AdaptiveModal`/`ConfirmDialog`, botão flutuante, cronômetro de descanso. Todos se adaptam à plataforma (ver abaixo) |
| Hooks | `frontend/src/hooks/*.js` | Lógica reutilizável de estado: `useSalvamentoRapido` (−/+ com debounce), `useConfirmacao` (diálogos), `useAcaoUnica` (ignora toque duplo) |
| Utilitários | `frontend/src/utils/*.js` | Formatação de datas (`datas.js`) e de tempos (`tempo.js`) |
| Tema | `frontend/src/theme/` | Tokens: paletas clara e escura, espaçamentos, raios, tipografia e elevações por plataforma (guia visual em `frontend/DESIGN.md`) |
| Rotas | `frontend/src/app/` | Expo Router: `(tabs)/` com as cinco abas, uma pilha em `treinar/` e outra em `treinos/` (lista → treino), layout raiz com o cronômetro de descanso |
| Estado global | `frontend/src/state/AppContext.js` | Treino em andamento, cronômetro de descanso e aviso da tela Treinar |
| Integração | `frontend/src/api.js` | Único lugar que faz `fetch`; trata erros e JSON |
| Rotas/API | `backend/src/routes/*.js` | Traduz HTTP: lê a requisição, chama as regras e devolve JSON e status |
| Serviços | `backend/src/servicos/*.js` | Regras de negócio sem HTTP (recomendação do treino do dia, registro de série) |
| Apoio | `backend/src/{erros,validacao,queries}.js` | `ErroHttp` (erro com status), validações reutilizáveis e consultas SQL compartilhadas |
| Dados | `backend/src/db.js` | Esquema das tabelas, migrações simples e dados de exemplo |

A navegação usa **Expo Router** (rotas por arquivo): cada arquivo em `frontend/src/app/` é uma URL (`/treinar`, `/treinos/3`...), o que dá link direto, botão voltar do navegador e gesto de voltar no iOS. As telas continuam em `src/screens`; os arquivos de rota só ligam tela, navegação e estado.

### Uma interface, três plataformas

| | Android | iOS | Web |
|---|---|---|---|
| Padrão | Material Design 3 | Human Interface Guidelines | Web moderna, WCAG 2.1 AA |
| Navegação | Barra inferior com indicador em pílula | Barra de abas translúcida (blur) | Barra lateral em telas largas (≥ 900 px), abas embaixo nas estreitas |
| Botões | Pílula + ripple | Cantos de 12 e opacidade ao tocar | Hover, cursor de mão e anel de foco ao navegar por teclado |
| Modal | Bottom sheet com drag handle | Folha que sobe de baixo | Diálogo centralizado; Esc fecha e o foco fica preso dentro |
| Listas | 1 coluna | 1 coluna | 2 colunas em telas muito largas (≥ 1200 px) |

### Duas interfaces: Clássica e Vidro

A interface **Vidro** é a padrão. No alto da tela **Perfil** há um interruptor discreto, **Tema**: desligado volta para a Clássica.

- **Vidro** (padrão, glassmorphism): superfícies translúcidas com desfoque sobre um fundo de manchas de cor, cantos pequenos (2 a 8 px) e acento azul-claro e sombras suaves.
- **Clássica**: cores sólidas e cantos arredondados.

A escolha fica guardada no aparelho (`localStorage` na web, `expo-sqlite/kv-store` no celular) e vale quando o app abre: ao mexer no interruptor, na web a página recarrega sozinha; no celular em desenvolvimento o app recarrega, e num app instalado é preciso fechar e abrir de novo. O tema é montado uma vez ao abrir, por isso a troca recarrega. As duas interfaces seguem o esquema claro/escuro do sistema.

Tema claro e escuro seguem o sistema (o app lê o esquema ao abrir). Alvos de toque têm 44 pt (iOS) ou 48 dp (Android/web), e as cores foram escolhidas para contraste mínimo de 4,5:1 no texto.

## Modelo de dados

```
perfil (1 registro)
tipos_treino 1 ──< treinos 1 ──< treino_exercicios >── 1 exercicios
                      │                  1
                      │                  ├──< registros_carga
                      │                  └──< series_executadas
                      └──< sessoes_treino 1 ──< series_executadas
```

- **treino_exercicios** é a tabela N:N entre treino e exercício. Guarda `series` e `repeticoes` (sempre
  números inteiros, sem faixas como "8-12"), mais `descanso_series_seg` (padrão 60) e
  `descanso_exercicio_seg` (padrão 90).
- **medidas_corporais** guarda uma medida por dia (peso, altura, % de gordura); IMC, composição e basal são calculados ao ler.
- **registros_carga** guarda o histórico de cargas por exercício do treino (data, kg, observação).
- **Índices** nas colunas de chave estrangeira e de data (`treino_exercicios.treino_id`, `registros_carga`,
  `sessoes_treino.finalizado_em`, `series_executadas`...), criados em `db.js` com `CREATE INDEX IF NOT EXISTS`.
- **sessoes_treino** é cada execução de um treino: `iniciado_em` e `finalizado_em` (nulo = em andamento).
  É daqui que saem a recomendação do treino do dia e o histórico.
- **series_executadas** guarda cada série feita numa sessão (número, carga, repetições, hora).
- Apagar um treino apaga junto seus exercícios, sessões, séries e cargas (`ON DELETE CASCADE`).
  Já um exercício do catálogo em uso por algum treino não pode ser excluído (`409`).
- Remover um exercício de um treino também apaga as séries já executadas dele em sessões antigas (cascata);
  por isso o app pede confirmação antes.

## API REST

| Método | Rota | Descrição |
|---|---|---|
| GET / PUT | `/api/perfil` | Ler / salvar perfil |
| GET / POST | `/api/tipos-treino` | Listar / criar tipo |
| PUT / DELETE | `/api/tipos-treino/:id` | Editar / excluir tipo (409 se houver treinos usando) |
| GET / POST | `/api/exercicios[?grupo=Peito]` | Listar (com filtro) / criar exercício |
| GET | `/api/perfil/medidas` | Histórico corporal por dia, com IMC, massa gorda, massa livre de gordura e basal calculados |
| GET | `/api/perfil/progressao` | Exercícios com carga registrada, cada um com o resumo (atual, início, recorde, variação) |
| GET | `/api/exercicios/:id/progressao` | Evolução da carga do exercício por dia (pontos) e resumo: início, atual, recorde, variação e 1RM estimado |
| PUT / DELETE | `/api/exercicios/:id` | Editar / excluir exercício (409 se estiver em algum treino) |
| GET / POST | `/api/treinos` | Listar (com tipo e total de exercícios) / criar treino (`400` se o tipo não existe) |
| GET / PUT / DELETE | `/api/treinos/:id` | Detalhe com exercícios, descansos e última carga / editar / excluir |
| POST | `/api/treinos/:id/exercicios` | Adicionar exercício ao treino (`series` e `repeticoes` inteiros; `404` se o treino não existe, `400` se o exercício não existe) |
| PUT / DELETE | `/api/treino-exercicios/:id` | Alterar séries, repetições e descansos (atualização parcial: só o que for enviado) / remover do treino |
| GET / POST | `/api/treino-exercicios/:id/cargas` | Histórico / anotar carga |
| DELETE | `/api/treino-exercicios/cargas/:cargaId` | Apagar anotação |
| GET | `/api/sessoes/treinar` | Tudo da aba Treinar: treino recomendado e o motivo, último concluído, treino em andamento, histórico recente e lista de treinos |
| GET | `/api/sessoes/historico[?limite=10]` | Treinos concluídos, mais recentes primeiro, com `duracao_seg` e `series_feitas` |
| POST | `/api/sessoes` | Iniciar um treino (`{ "treino_id": 2 }`). Só há um em andamento: iniciar outro descarta o anterior |
| GET | `/api/sessoes/:id` | Sessão com as séries já executadas |
| POST | `/api/sessoes/:id/concluir` | Concluir o treino (entra no histórico) |
| DELETE | `/api/sessoes/:id` | Cancelar um treino em andamento |
| POST | `/api/sessoes/:id/series` | Marcar a próxima série de um exercício (`treino_exercicio_id`, `carga_kg`, `repeticoes` inteiro, `numero` opcional). `409` se todas já foram feitas ou se o `numero` enviado não for o da próxima série (evita registrar duas vezes num toque duplo) |
| DELETE | `/api/sessoes/:id/series/:serieId` | Desfazer a última série marcada do exercício |

Códigos usados: `200` OK, `201` criado, `204` excluído, `400` validação (inclui JSON malformado), `404` não encontrado, `409` conflito.

Teste rápido pelo terminal (os ids dependem do seu banco; veja-os em `GET /api/treinos`):

```
curl http://localhost:3001/api/sessoes/treinar
curl http://localhost:3001/api/sessoes/historico
curl http://localhost:3001/api/treinos/2
curl -X POST http://localhost:3001/api/treino-exercicios/1/cargas -H "Content-Type: application/json" -d "{\"carga_kg\": 42.5}"
```

No Windows, o `curl` do Git Bash pode enviar acentos fora de UTF-8 e corromper o texto gravado.
Para corpos com acentos, prefira um script Node (`fetch`) ou o próprio app.

## Pontos para mostrar na aula

1. **CORS**: comente `app.use(cors({ ... }))` em `server.js` e veja o navegador bloquear as requisições.
2. **Ida e volta de uma requisição**: marque uma série no treino e acompanhe o `POST` na aba Network do navegador e no log do terminal do backend.
3. **Validação nos dois lados**: o frontend só deixa ajustar números inteiros, mas a API também valida (`400`) — envie um `curl` com `"repeticoes": "8-12"`.
4. **Integridade referencial**: tente excluir o tipo "AB"; a chave estrangeira impede e a API responde `409`. Já ao excluir um treino, o `ON DELETE CASCADE` leva junto sessões, séries e cargas.
5. **Dados derivados**: a "última carga" vem de uma subconsulta SQL; a duração do treino é calculada no SQL (`julianday`); o IMC é calculado só no frontend.
6. **Regra de negócio no servidor**: a recomendação do treino do dia mora em `backend/src/servicos/sessoes.js`, separada das rotas (que só traduzem HTTP); o frontend só mostra o que a API devolve.
7. **Estado que sobrevive ao recarregar**: o treino em andamento fica no banco, não só na memória do app; ao abrir, o app consulta `/api/sessoes/treinar` e retoma. Já o cronômetro de descanso é só do frontend e não sobrevive ao recarregar.
8. **Debounce**: os botões −/+ respondem na hora e só chamam a API depois de uma pausa, agrupando vários toques numa única requisição. Veja `useSalvamentoRapido`: ele também grava o que estiver pendente se a tela for fechada.
9. **Atualização parcial**: `PUT /api/treino-exercicios/:id` altera só os campos enviados, evitando que mexer em um campo sobrescreva os outros.
10. **Migração de banco**: veja em `db.js` como colunas e tabelas novas são adicionadas a um banco já existente sem perder dados. A normalização das repetições roda uma vez só, controlada por `PRAGMA user_version`, dentro de uma transação.
11. **Transações e índices**: `transacao()` em `db.js` agrupa operações (ex.: descartar a sessão aberta e criar a nova). Compare uma consulta com e sem índice usando `EXPLAIN QUERY PLAN`.
12. **Concorrência e idempotência**: dê dois cliques rápidos numa série. O app ignora o segundo (`useAcaoUnica`) e a API só aceita a série cujo `numero` é o esperado.
    Bônus: erros esperados são lançados com `throw new ErroHttp(409, '...')` e tratados num só lugar (`server.js`), em vez de `res.status(...)` espalhado.
13. **Performance no React**: o cronômetro do treino é um componente isolado (só ele re-renderiza a cada segundo) e `ItemExercicio` usa `React.memo`. Mostre o antes e depois no React DevTools Profiler.
14. **Robustez da camada de integração**: `api.js` tem timeout de 10 s e mensagens claras para falha de rede. Derrube o backend e veja o aviso no app.
15. **Mesmo código, várias plataformas**: `npm run android` / `npm run ios` com Expo Go
    (ajuste `EXPO_PUBLIC_API_URL` para o IP da máquina, ex.: `http://192.168.0.10:3001/api`).

## Ideias de exercícios para os alunos

- Tela para editar um exercício do catálogo (a rota `PUT /api/exercicios/:id` já existe).
- Renomear um treino (a rota `PUT /api/treinos/:id` já existe).
- Gráfico de evolução de carga por exercício.
- Reordenar os exercícios do treino (campo `ordem`).
- Guardar o cronômetro de descanso para sobreviver ao recarregar a página.
- Estatísticas no histórico: treinos por semana, tempo médio, volume total (séries × repetições × carga).
- Ver os detalhes de um treino do histórico (as séries e cargas daquela sessão, via `GET /api/sessoes/:id`).
- Exclusão lógica de exercícios (coluna `ativo`) para preservar o histórico ao removê-los de um treino.
- Dividir `TreinoDetalheScreen.js` em componentes menores (`ChipsSeries`, `HistoricoCargas`).
- Escrever testes para `recomendar()` e `registrarSerie()` (em `backend/src/servicos/sessoes.js`), que não dependem de HTTP.
- Cache de requisições (React Query ou SWR) para não recarregar as listas a cada troca de aba.
- Login com vários usuários (JWT) em vez de um perfil único.

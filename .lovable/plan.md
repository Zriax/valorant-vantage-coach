# THE COACH — Plano de Implementação

Your Personal Valorant Performance Coach. Interface em português do Brasil, preparada para receber outros idiomas depois.

Ao aprovar este plano, a construção começa imediatamente. As cinco etapas são feitas em sequência, sem novas aprovações entre elas, e cada uma é testada antes da próxima. O backend (Lovable Cloud) já está ativado e o aplicativo vazio já existe.

## 1. O que será construído

Um aplicativo web multiusuário em que cada jogador tem uma conta privada e pode:

- Cadastrar-se, entrar, recuperar a senha e concluir um onboarding de 7 passos.
- Registrar partidas manualmente ou importá-las de arquivos CSV / JSON com pré-visualização.
- Ver um dashboard e gráficos de desempenho calculados apenas a partir dos próprios registros salvos.
- Pedir um relatório ao AI Analyst baseado nas estatísticas salvas.
- Conversar com o AI Coach, que conhece o perfil, os relatórios, as partidas e o histórico de treino.
- Criar planos de treino, executar sessões cronometradas e acompanhar um calendário semanal.
- Enviar gravações de gameplay de forma privada, vinculá-las a uma partida e adicionar anotações com marcação de tempo.

## 2. Decisões que estou tomando (avise se alguma deve mudar)

| Tema | Escolha | Motivo |
| --- | --- | --- |
| Backend | Lovable Cloud (PostgreSQL, login, armazenamento privado de arquivos; funciona sobre Supabase) | Atende à stack pedida sem você administrar outra conta |
| Provedor de IA | Lovable AI Gateway, chamado somente pelo servidor | Modelo real, nenhuma chave no navegador, nenhuma chave para você fornecer |
| Login | E-mail e senha, com confirmação de e-mail antes do primeiro acesso | Padrão mais seguro para um produto público |
| Limite das gravações | 500 MB por arquivo, MP4 / WebM / MOV | Partidas completas em alta qualidade passam disso; o limite pode subir até 5 GB |
| Tracker.gg | Link para o perfil público, entrada manual e importação de arquivo | Sem scraping e sem endpoints não documentados, como você exigiu |
| API da Riot | Existe no código como módulo desativado, exibido como "indisponível" nas configurações | Depende de aprovação de produção da Riot e do consentimento via Riot Sign On |
| Código de servidor | Funções de servidor dentro do aplicativo, em vez de Edge Functions separadas | Mesma garantia (chaves nunca chegam ao navegador) e mais simples de testar |

## 3. Telas e rotas

```text
Públicas
  /                    página inicial
  /auth                entrar / cadastrar
  /forgot-password     pedir e-mail de recuperação
  /reset-password      definir nova senha

Somente com login
  /onboarding          configuração do jogador em 7 passos
  /app/dashboard       visão geral, gráficos, período
  /app/performance     tendências, por mapa e por agente, registros do Tracker.gg
  /app/matches         lista, filtros, ordenação, criar / editar / excluir, importar
  /app/analyst         gerar e ler relatórios de análise
  /app/coach           conversas com o AI Coach
  /app/training        planos, calendário semanal, histórico de sessões
  /app/training/session/$id   sessão ao vivo com cronômetro
  /app/vod             envios, lista, histórico de revisões
  /app/vod/$id         player, marcações de tempo, anotações
  /app/settings        perfil, Riot ID, fontes de dados, conta
```

Peças compartilhadas: layout com barra lateral (gaveta no celular), cartão de estatística, cartão de gráfico, estado vazio, estado de erro, diálogo de confirmação, tabela de dados, campos de formulário, seletores de rank e agente, seletor de período.

## 4. Fluxo de login

```text
Cadastro -> confirmar e-mail -> entrar -> onboarding incompleto? -> /onboarding -> /app/dashboard
                                          onboarding completo?   -> /app/dashboard
Esqueci a senha -> link por e-mail -> /reset-password -> entrar
Qualquer página /app sem login -> /auth
```

O onboarding coleta: Riot ID (Nome#TAG, com validação de formato), região, rank atual (opcional), agente principal, função preferida (Duelista, Iniciador, Controlador, Sentinela), objetivo principal e experiência competitiva. O Riot ID é salvo e exibido como "não verificado". Nunca se pede senha, código ou cookie da Riot.

## 5. Modelo de dados

```text
profiles (1 por usuário)
  └─ player_accounts      Riot ID, região, rank + origem do rank, agentes, função, objetivo, experiência, verificado=falso
       ├─ matches               data, mapa, agente, função, modo, resultado, K, D, A, HS%, ACS, ADR, notas, origem, lote de importação
       ├─ performance_snapshots números de carreira digitados a partir do Tracker.gg, com data
       ├─ import_batches        nome do arquivo, tipo, linhas aceitas / rejeitadas
       ├─ ai_reports            análise estruturada, período dos dados, quantidade de partidas, modelo
       ├─ coach_conversations ─ coach_messages
       ├─ training_plans ─ training_exercises
       ├─ training_sessions ─ session_exercise_progress   status, pausas, tempo decorrido, notas
       └─ vod_reviews ─ vod_timestamps                    caminho do arquivo, partida vinculada, notas, status da análise
agent_statistics, map_statistics   calculadas a partir das partidas, nunca digitadas à parte
```

Regras:

- Toda tabela tem data de criação e de atualização e pertence a um único usuário.
- Row Level Security em todas as tabelas: o jogador só lê e altera as próprias linhas.
- O K/D é calculado pelo banco a partir de abates e mortes; com zero mortes, é igual aos abates.
- Números de partida (matches) e números de carreira (performance_snapshots) são guardados e rotulados separadamente e nunca entram na mesma média.
- As gravações ficam em um bucket privado, uma pasta por usuário, abertas apenas por links assinados de curta duração.

## 6. Desenho da IA

AI Analyst
- O servidor lê as partidas salvas do jogador, calcula os agregados em código (médias, variação, tendência recente contra anterior, divisão por mapa e por agente) e envia esses números ao modelo.
- O modelo devolve JSON estruturado: resumo, pontos fortes, pontos fracos, tendências, três prioridades e próximos passos. Cada item é marcado como fato medido, observação estatística, interpretação da IA ou recomendação, e a tela mostra essa marca.
- Regras de dados mínimos são aplicadas em código: com poucas partidas no total, por mapa ou por agente, o relatório informa a limitação em vez de concluir algo.
- Cada relatório é salvo com o período e a quantidade de partidas em que se baseou.

AI Coach
- Chat com resposta em tempo real, salvo por conversa.
- Cada resposta recebe o perfil, o último relatório do analista, as partidas recentes e o histórico de treino, e é avisada de que não tem nada além disso.
- Pode propor um plano de treino que o jogador salva com um clique. Os planos têm limite de volume semanal razoável.

Se o serviço de IA estiver indisponível ou sem créditos, as duas telas mostram um estado claro de configuração ou erro. Nada de respostas prontas.

## 7. Importação

CSV e JSON, lidos no navegador e validados de novo no servidor antes de salvar.

```text
Escolher arquivo -> conferir tipo e tamanho -> conferir colunas obrigatórias -> validar cada linha
 -> pré-visualização (válidas, inválidas com o campo com erro indicado, duplicadas) -> confirmar -> salvar
```

Duplicada é a linha com mesma data, mapa, agente, resultado e K / D / A de uma partida existente ou de outra linha do arquivo. Há um modelo para baixar em cada formato.

## 8. Etapas

Etapa 1 — Base
- Sistema visual: fundo #090811, painéis em grafite, destaque #9565FF, bordas finas, brilho contido, ícones Lucide.
- Tabelas e regras de acesso, login, recuperação de senha, onboarding, barra lateral, dashboard funcional com estados vazios.
- Testes: cadastro, entrar e sair, onboarding, persistência, navegação no celular.

Etapa 2 — Dados do jogador
- Histórico de partidas com filtros e ordenação, seção de Riot ID e Tracker.gg, registros manuais, importação CSV / JSON, gráficos de desempenho.
- Testes: criar, editar e excluir partida, cálculos do dashboard, as duas importações.

Etapa 3 — Inteligência
- Relatórios do AI Analyst, chat do AI Coach, recomendações no dashboard.
- Testes: chamadas reais ao modelo, comportamento com dados insuficientes, estado de serviço indisponível.

Etapa 4 — Treino e VOD
- Planos, sessões ao vivo com pausa e retomada, calendário semanal, comparação de progresso, envios privados, marcações de tempo, histórico de revisões.
- Testes: sessão completa do início ao fim, envio e reprodução.

Etapa 5 — Reforço
- Verificação de segurança, teste de isolamento de dados com duas contas diferentes, ajuste responsivo, desempenho, preparação para publicar.

## 9. Limitações que você precisa conhecer

- O Tracker.gg não oferece dados públicos de Valorant por API, então as estatísticas entram apenas por digitação ou importação de arquivo.
- A integração com a Riot fica desligada. Nenhum rank, partida ou dado de conta é buscado automaticamente.
- Não há reconhecimento automático de eventos nas gravações. O campo de status da análise e um ponto de entrada separado para processamento ficam prontos; o status permanece "não analisado" até existir um processamento real.
- Gravações grandes demoram a subir pelo navegador, e o vídeo armazenado conta no seu uso de armazenamento.
- Cada resposta da IA consome créditos de IA do workspace.
- Os e-mails de confirmação e de recuperação usam o remetente padrão até você configurar seu próprio domínio de e-mail.
- Não serão construídos previsão de rank, MMR alternativo, consulta de adversários nem overlay ao vivo. O produto não afirma vínculo com a Riot e traz o aviso padrão.

## Detalhes técnicos

- Stack: TanStack Start (React, TypeScript), Tailwind CSS, Recharts, Lovable Cloud.
- Validação com Zod, compartilhada entre formulários e funções de servidor.
- Funções de servidor para IA, confirmação de importação e links assinados de vídeo; todas verificam o usuário logado.
- agent_statistics e map_statistics são views do banco que respeitam as regras de acesso de quem consulta, então não ficam defasadas em relação às partidas.
- As políticas de armazenamento restringem cada arquivo à pasta com o id do dono.
- As chamadas de IA usam o SDK do Lovable AI Gateway, com esquema JSON estrito para o analista e streaming para o coach.
- Os textos da interface ficam em um dicionário pt-BR por chave, pronto para outros idiomas.
- Testes unitários cobrem K/D com zero mortes, médias, cálculo de tendência, detecção de duplicadas e validação de importação.
- Camada de fontes de dados: uma interface com três implementações (manual, importação de arquivo, Riot desativada).

## Ideias opcionais (fora do escopo, a menos que você peça)

- Login com Google.
- Exportar relatório em PDF.
- Lembretes por e-mail nos dias de treino planejados.

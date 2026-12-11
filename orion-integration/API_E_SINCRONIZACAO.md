# API e fila de sincronização — desenvolvimento

## Estado confirmado

Servidor privado para um único proprietário, desenvolvido com Node.js 24 e SQLite. A API permite cadastrar lotes, consultar tarefas, editar e concluir. Escopo padrão: Rafa Laser (`loja`). O servidor recusa acesso sem token, áreas fora do escopo, lotes inválidos, IDs conflitantes e edições com versão antiga. Mutações são transacionais e usam chave de idempotência persistida. A confirmação é emitida depois do commit.

15 verificações da API passaram por HTTP local com banco temporário, incluindo reinício e replay da mesma operação. Dez verificações do cliente passaram com a API local: fila persistente após recriação do cliente, falta de conexão, perda de confirmação depois de gravar, replay sem duplicar a edição, conflito de versão, confirmação inválida e chamadas simultâneas de envio. Token fica em memória, não na fila.

As filas são separadas pelo endereço da API. Falhas de rede ficam pendentes. Conflitos, rejeição e falha de autenticação bloqueiam o avanço da fila, sem substituir silenciosamente dados do servidor. O tratamento visual de conflitos ainda precisa ser implementado. A tela de desenvolvimento foi ligada ao cliente e ao conciliador de estado; os botões ainda não foram testados em navegador ou Android. Nenhum dado real do celular foi acessado.

## Executar localmente

Requer Node.js 24 ou posterior. Não há dependências externas para API e testes de sincronização.

Configure `ORION_API_TOKEN` com um segredo aleatório de pelo menos 32 bytes, mantido fora do código. Use `ORION_DB_PATH` para o caminho do SQLite. Execute `npm start`. O bind padrão é 127.0.0.1, porta 8787. Não inclua token em URL ou no APK.

Testes: `npm run test:api` e `npm run test:sync`.

## Contrato

Todas as rotas de tarefas exigem `Authorization: Bearer <token>`. A rota /health não retorna dados pessoais.

| Método e rota | Requisição | Resposta |
| --- | --- | --- |
| GET /v1/tasks | Sem corpo | Lista de `{task, version}` |
| POST /v1/tasks | `{tasks: [...]}` com 1–100 tarefas | `{saved, created, existing, affected, tasks}` |
| PATCH /v1/tasks/{id} | Campos alterados; `If-Match` com versão atual | `{saved, affected, task, version}` |

POST e PATCH exigem `Idempotency-Key` de 16–160 caracteres. Repetir a mesma operação deve usar a mesma chave. A mesma chave com outro conteúdo recebe 409. Uma resposta repetida representa o resultado da operação original, não uma nova consulta ao estado atual.

O formato de tarefa é o validado por assets/data.js. Para concluir: PATCH com `{done: true}`. Campos permitidos na edição: title, done, due, repeat, reminderTime, priority. A área e o ID não podem ser alterados por PATCH. Prioridades: alta ou normal. Lembretes dependem do Android; a API não emite notificações no celular.

## Hospedagem

O projeto Railway Rafa Laser - Homologação foi consultado em modo leitura. A API Orion não foi publicada e nenhum serviço existente foi alterado. Ainda é necessário definir uma fonte de implantação, configurar HTTPS e armazenamento persistente para SQLite. Para bind externo, o servidor exige `ORION_BEHIND_HTTPS=1`, além de `ORION_BIND`; essa variável só declara a configuração e não instala TLS. O proxy e a proteção da porta de origem precisam ser configurados na implantação.

Origens de navegador são recusadas por padrão. `ORION_ALLOWED_ORIGINS` permite uma lista explícita separada por vírgula. O contexto file:// do APK, permissões de rede e comportamento do WebView ainda não foram testados.

## Pendências que impedem considerar concluído

- Validar no navegador e no Android a tela ligada ao cliente de sincronização e ao conciliador. Não é funcionalidade do aplicativo instalado.
- Implementar apresentação e resolução de conflitos, e política de reinício de fila rejeitada.
- Publicar API com HTTPS, persistência, provisionamento/revogação de token e validação operacional.
- Configurar e validar um mecanismo realmente suportado para acesso pelo ChatGPT, inclusive voz; ter a API não estabelece essa conexão.
- Recuperar senha da chave original e ferramentas/projeto Android de compilação; verificar assinatura compatível.
- Gerar e testar atualização no aparelho, preservando dados existentes.

O usuário autorizou continuar o desenvolvimento sem testar o backup do aparelho. A exportação de zero bytes permanece sem causa confirmada. Não foi criada uma atualização instalável nem feito teste real ponta a ponta.

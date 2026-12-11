# Publicação e validação — Orion 0.18.0 em desenvolvimento

## O que está pronto para revisão

Dockerfile da API: inclui somente servidor, manifesto Node e os três módulos de validação necessários. A chave de assinatura, dados reais, arquivos de teste e interface ficam fora da imagem.

Tela de sincronização acrescentada à cópia de desenvolvimento do aplicativo, ligada ao cliente da API. Conciliação por tarefa e versão compara a última base conhecida, o conteúdo local e o remoto. Conflitos preservam o conteúdo local e são exibidos para revisão. Há doze testes locais dessa conciliação. A resolução dos conflitos ainda não tem botões de escolha, portanto tarefas conflitantes não são finalizadas automaticamente.

## Preparação de publicação

1. Definir fonte de código para um serviço separado chamado `orion-api`, sem substituir o serviço do site existente. Há acesso de leitura confirmado ao projeto Railway Rafa Laser - Homologação; nenhum novo serviço foi criado.
2. Construir usando este Dockerfile, com a pasta deste pacote como contexto. O build da imagem ainda não foi executado neste ambiente.
3. Configurar um segredo aleatório em ORION_API_TOKEN; não gravar no repositório ou no APK. O protótipo usa um proprietário e um token com escopo loja, não gestão multiusuário.
4. Montar volume persistente em /data para o SQLite. Uma única réplica do serviço. O arquivo não pode ficar apenas no filesystem efêmero do container.
5. Expor somente por HTTPS, com porta de origem protegida. Configurar ORION_BEHIND_HTTPS=1 apenas depois de confirmar o proxy HTTPS da hospedagem. A imagem recusa iniciar publicamente sem essa declaração.
6. Definir as origens permitidas em ORION_ALLOWED_ORIGINS após verificar a origem do WebView. Não liberar todas as origens por conveniência.
7. Verificar health e acesso autenticado. Confirmar persistência após reiniciar o serviço.
8. Só então configurar o endereço real e a chave no aplicativo atualizado. A API não foi publicada e nenhum endereço está disponível neste pacote.

## Teste planejado no aparelho — ainda não executado

- Conferir pacote br.com.rafalaser.orion e assinatura compatível antes da atualização. A senha da chave original não foi recuperada. Não há APK 0.18.0 gerado.
- O usuário dispensou o teste de backup nesta etapa; desenvolvimento prossegue com dados sintéticos. Dados reais existentes devem ser preservados.
- Abrir a tela de sincronização e configurar o serviço já publicado. A chave é mantida na sessão, não salva no backup nem na fila.
- Importar as 32 tarefas de teste na Rafa Laser, depois de revisar prazos sugeridos. Nenhuma tarefa deve ir para Vida Pessoal ou Correios.
- Sincronizar e consultar no serviço: mesmos IDs, títulos, prioridades, prazos e estado de conclusão. Repetir sem duplicatas.
- Alterar uma tarefa pelo serviço e sincronizar: a tela deve receber a alteração se não houver edição local concorrente.
- Concluir uma tarefa no aparelho, sincronizar e consultar no serviço: conclusão confirmada com versão incrementada.
- Desconectar a internet, manter uma operação na fila, reconectar e reenviar. Fechar e reabrir para verificar persistência da fila; informar a chave novamente quando necessário.
- Simular confirmação perdida depois da gravação e verificar que o reenvio não cria outra tarefa nem executa duas vezes a alteração.
- Editar a mesma tarefa nos dois lados antes de sincronizar: mostrar conflito sem substituir silenciosamente o conteúdo local.
- Conferir notificações Android, recorrências e comportamento do WebView separadamente; os testes da API não cobrem esses recursos.
- Validar o caminho real ChatGPT → API → Orion e Orion → API → consulta no ChatGPT. Ainda falta configurar um mecanismo suportado de conexão. Repetir com voz apenas depois de confirmar suporte do caminho escolhido.

## Critério de conclusão

A integração somente estará concluída após o teste real com ChatGPT e o aplicativo original no celular. Testes locais, pacotes ZIP, Dockerfile ou uma API publicada isoladamente não satisfazem esse critério.

## Bloqueios atuais

Senha da chave original; ferramentas/configuração Android para gerar atualização; publicação e armazenamento persistente da API; configuração do caminho ChatGPT; teste da interface em navegador/Android. Os novos botões têm verificação de sintaxe e lógica separada, mas ainda não validação visual e funcional em aparelho.

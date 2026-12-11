# Orion API — implantação em homologação

Estado confirmado em 11/12/2026 (America/Fortaleza).

- Projeto Railway: Rafa Laser - Homologação; ambiente homologacao.
- Serviço orion-api: 38e155ab-d203-470e-acbf-0445a777253d.
- Deployment a887f51f-8f6b-4fff-943a-60369712d184: SUCCESS.
- Volume orion-data, 100 MB, montado em /data; uma réplica em iad.
- ORION_API_TOKEN configurado; nenhum segredo é incluído neste registro.
- Fonte executada: commit e21cfbe7f1cb7347a805a1602388736416ab4391, pasta orion-integration. A integração direta GitHub/Railway recusou acesso ao repositório; o serviço usa imagem pública node:24-bookworm-slim e bootstrap de quatro arquivos públicos fixados nesse commit, conferindo SHA-256 antes de iniciar.
- O bootstrap está no startCommand do serviço; requer acesso HTTPS a raw.githubusercontent.com na inicialização. Ainda não foi migrado para uma imagem construída diretamente do repositório.
- O código da branch e a documentação podem avançar; o bootstrap continua fixado no commit acima até mudança explícita do serviço.
- O healthcheck /health foi configurado e a plataforma concluiu a implantação como SUCCESS. Não foram feitos testes HTTP externos de autenticação e mutação neste serviço.

## Acesso público bloqueado

A tentativa de gerar domínio público foi rejeitada pela revisão automática: expõe a API à internet e cria acesso externo persistente. É necessária autorização explícita dessa exposição. Não houve domínio público criado e nenhum desvio foi usado para contornar o bloqueio. A autorização de publicação anterior foi considerada insuficiente pela revisão para essa ação específica.

## O que permanece pendente

- Aprovar e criar endereço público HTTPS para este serviço, com rotas de tarefas protegidas por token e escopo loja.
- Testar HTTP externo, persistência operacional e acesso pelo cliente da interface.
- Configurar um mecanismo de integração realmente suportado pelo ChatGPT, incluindo confirmação do suporte a voz.
- Recuperar senha da chave Android original e reconstruir a compilação para gerar APK compatível.
- Testar no aplicativo original do celular. Backup do aparelho foi dispensado pelo usuário nesta etapa de desenvolvimento e não foi validado.

A integração ChatGPT/Orion não está concluída. Este registro atualiza o estado de implantação anterior descrito nos documentos do pacote de desenvolvimento.

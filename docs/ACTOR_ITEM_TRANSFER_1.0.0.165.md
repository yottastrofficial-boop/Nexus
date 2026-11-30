# NEXUS 1.0.0.165 — Integração tipada de Actors, Items e cartões universais

## Escopo desta atualização

Esta etapa concentra a integração prática nos documentos **Actor** e **Item** do Foundry VTT 14.360 e na representação de recursos como cartões universais no Canvas da ficha.

A Biblioteca permanece como catálogo único. Não são criadas bibliotecas paralelas nem classes visuais diferentes para cada origem: um cartão guarda uma referência estável e metadados de apresentação; o destino decide a operação permitida.

## Fluxos contemplados

- Foundry → Biblioteca: Actors e Items entram como atalhos por UUID; o documento original não é duplicado.
- Biblioteca → ficha: recursos sem inserção nativa podem ser representados pelo componente universal, preservando provider, UUID, subtipo e metadados.
- Foundry → ficha: Actors e Items arrastados usam o contrato de documento do Foundry e viram cartões universais.
- Ficha → Biblioteca: cartões universais preservam a referência e seus metadados no formato de transferência de componentes.
- Biblioteca → sidebar: o adaptador valida o tipo de documento antes de criar uma cópia no mundo; Actors só entram em Atores e Items só entram em Itens.
- Origem em compêndio usa a API nativa de importação do Foundry. Origem no mundo usa criação de um novo documento, removendo o ID de origem e a pasta antiga para não sobrescrever o original.

## Contratos e segurança

- UUID é a identidade de referência; nomes e miniaturas são metadados, nunca identidade.
- O documento é resolvido novamente no momento da ação e as permissões atuais do Foundry são respeitadas.
- Payloads são JSON inerte, limitados em tamanho e profundidade; não executam código importado.
- A compatibilidade do destino é validada para o lote inteiro antes de qualquer gravação.
- Tipos nativos não são convertidos: Actor não vira Item e Item não vira Actor.
- Dados de sistema, imagem e subtipo do Item são preservados na cópia; IDs, estatísticas internas e pasta são regenerados/normalizados pelo Foundry.
- Itens do subtipo bloqueado pelo filtro de segurança existente no Document Bridge continuam indisponíveis; esta etapa não remove essa proteção.

## Validação

A suíte automatizada precisa passar no CI do PR. Os testes adicionais cobrem cartões Actor/Item, cópia de Item do mundo, importação de Item de compêndio, preservação do subtipo e rejeição de lotes incompatíveis.

A validação funcional ainda precisa ser executada em um mundo descartável no Foundry VTT 14.360. CI não comprova drag-and-drop real, abertura de fichas, permissões em sessão ou persistência no cliente.

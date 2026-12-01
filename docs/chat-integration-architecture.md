# NEXUS Chat — contratos de integração

## Objetivo
Estender o chat nativo do Foundry, sem substituir o fluxo de ChatMessage, rolagens ou permissões existentes.

## Tipos de conteúdo
- **Snapshot**: conteúdo serializado na mensagem e imutável após envio.
- **Referência viva**: payload com identificador estável do recurso/documento e apresentação; resolve novamente a origem e atualiza quando permitido.
- **Mídia**: URL validada e player nativo do navegador/Foundry. Playlist e PlaylistSound usam adaptador específico do Foundry, não apenas um `<audio>` genérico.
- **Recurso de Biblioteca**: payload versionado que aponta para providerId + resourceId + reference.

## Sintaxe de expressões
- Interpolação: `{{actor.name}}`, `{{self.actor.system.resources.pv.value}}`.
- Fórmulas: operadores aritméticos e funções permitidas como `min`, `max`, `clamp`.
- UUID: `{{uuid("Actor.UUID", "system.skills.stealth.value")}}`.
- Rolagem: `{{roll("1d20 + actor.system.attributes.dexterity.value")}}`; deve delegar ao Roll API do Foundry.
- Nunca usar eval/Function ou executar JavaScript arbitrário.

## Contexto
O contexto é explícito por mensagem. `self.actor` somente existe quando a origem fornece um Actor. Mensagens sem contexto de ficha não devem inferir um personagem.

## Permissões e privacidade
Cada referência é revalidada no momento da resolução. Não incluir dados de Actor privados em chat público sem autorização. Referências inválidas/sem permissão devem renderizar estado de indisponibilidade, sem revelar detalhes.

## Atualização viva
As referências declaram dependências (document UUID + property path). Atualizações devem alterar somente componentes vinculados e respeitar o controle de acesso. Snapshot não é atualizado.

## Fases
1. Engine seguro e API de envio (base).
2. Cards de recurso e mídia snapshot.
3. Referências vivas, atualização e sincronização.
4. Adaptador Playlist/PlaylistSound nativo.
5. Composer e drag-and-drop da Biblioteca.
6. Validação multiusuário na versão Foundry suportada.


## Composer e integração com a Biblioteca
- O compositor é montado dentro do ChatLog nativo e mantém o formulário original disponível.
- A Biblioteca envia o payload `application/x-nexus-library-resource`; o compositor aceita um recurso ou uma seleção múltipla (até 20 itens por arrasto).
- Texto e recursos podem ser enviados na mesma ação. Cada recurso é resolvido pelo providerId + referência e enviado pelo serviço de chat existente.
- O modo Snapshot/Referência é aplicado aos recursos da fila. A referência viva genérica continua limitada aos tipos implementados pelo serviço.
- O contexto de expressão só é preenchido automaticamente quando há exatamente um token controlado com Actor; sem isso, o usuário pode escrever texto normal sem inferência de personagem.

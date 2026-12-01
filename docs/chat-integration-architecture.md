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
5. Composer e drag-and-drop da Biblioteca (primeira versão integrada).
6. Validação manual/multiusuário na versão Foundry suportada.

## Composer e transferência da Biblioteca — etapa inicial

O compositor é anexado ao formulário do ChatLog nativo pelo hook `renderChatLog`. Ele não substitui a caixa de mensagem, o botão de envio nem o histórico do Foundry.

- O botão **NEXUS** abre um campo complementar para mensagens com expressões.
- **Inserir expressão** adiciona `{{self.actor.name}}` ao ponto atual do cursor.
- O contexto utiliza o Actor do token controlado; se não houver, tenta o personagem associado ao usuário. Sem Actor, `self.actor` permanece ausente.
- Recursos da Biblioteca são recebidos pelo MIME `application/x-nexus-library-resource`, que já é emitido pelo Explorer.
- O payload é validado, limitado a 12 recursos e 16 KiB, e cada referência é enviada pelo resolvedor oficial do provedor da Biblioteca.
- O seletor permite enviar o recurso como snapshot ou preservar a referência da Biblioteca no payload da mensagem.
- Arrastar documentos Foundry nativos continua sendo uma operação separada; esta integração atende o arrasto de recursos da Biblioteca.

O modo de referência desta etapa ainda não significa atualização viva genérica de todos os recursos. A atualização dinâmica implementada permanece focada em propriedades de Actor/Item por UUID + caminho.

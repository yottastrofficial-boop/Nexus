# Contrato de dados do Design System — schema 8 (E7)

Estado: implementado na cadeia E1–E7. Validação automatizada aprovada no head de código E7 (207/207 arquivos de teste, validação de pacote e construção do ZIP). Homologação manual no Foundry V14.360 permanece pendente.
Escopo: separar definitivamente aparência e comportamento dos componentes do Estúdio, mantendo os dados da ficha independentes.

## Estrutura

- `systemUI` é a única fonte de propriedades visuais: `Global → Família → Componente → Variante`.
- `systemComponentOptions` permanece apenas como armazenamento de propriedades `role: behavior` necessárias para estado, conteúdo, estrutura, capacidades e seleção de variante.
- `systemComponentStyles` permanece para CSS específico do componente de interface.
- `componentOptions`, `componentStyles` e `components` permanecem no domínio da ficha e não são migrados pelo E7.

## Migração

- Schema ≤6: converte valores visuais históricos de `systemComponentOptions` em overrides de componente `systemUI`, conforme as regras históricas do schema 7; depois mantém somente propriedades de comportamento no campo de opções.
- Schema 7: `systemUI` é a fonte visual primária. Valores visuais duplicados em `systemComponentOptions` não podem sobrescrever o namespace novo e são descartados da estrutura operacional. Comportamentos são preservados.
- Schema 8: nenhuma reconciliação visual é executada. Normalizar repetidamente deve produzir o mesmo perfil.
- Schema futuro: importação e escrita continuam protegidas.

A migração é pura e não muta a entrada. Componentes/propriedades desconhecidos, dados inválidos e chaves desconhecidas continuam sujeitos à política de diagnóstico e preservação em `systemUI.orphans` / `systemUI.unknown`.

## Snapshots

Antes do primeiro salvamento de um perfil com schema explícito menor que 8, o snapshot bruto é criado uma única vez. Isso inclui perfis v6 e v7. Snapshots válidos existentes nunca são sobrescritos; recuperação continua explícita.

- Settings: `designWorldProfileSnapshot` e `designUserProfileSnapshot`.
- Library: `legacySnapshot` na entrada do perfil.

A leitura continua migrando somente em memória. A gravação cria o snapshot anterior à conversão.

## Contratos do Estúdio e adaptador

- Edição visual grava somente em `systemUI`.
- Edição comportamental grava somente em `systemComponentOptions`.
- O seletor de variante permanece comportamento, pois escolhe qual camada visual resolver.
- O adaptador combina opções comportamentais com valores visuais retornados pelo resolvedor. Ele não lê estilo do campo comportamental.
- A função de projeção visual para o campo antigo e a reconciliação “legado vence” foram removidas.

## Critérios de aceite automatizados

1. v6 → v8 preserva personalizações visuais, comportamento, CSS e dados desconhecidos.
2. v7 → v8 mantém `systemUI` mesmo quando há divergência artificial no legado.
3. schema 8 não contém propriedades `role: style` em `systemComponentOptions`.
4. round-trip de perfis e temas não perde dados.
5. snapshots de campanha, usuário e Library preservam o formato bruto v6/v7.
6. a Library lista perfis antigos migráveis e protege versões futuras.
7. o adaptador mantém equivalência entre preview e aplicação real.
8. a integridade de `componentOptions`, `componentStyles` e `components` é preservada.

A validação automatizada foi aprovada em CI: 207/207 arquivos de teste, validação do pacote e construção do ZIP. Isso não comprova execução dentro do Foundry.

## Homologação manual pendente

A homologação visual, de teclado, foco, acessibilidade, persistência e migração real deve ser executada no Foundry V14.360, seguindo `docs/system-ui-profile-schema-8-foundry-homologation.md`. Até que os resultados sejam registrados, a implementação não deve ser descrita como homologada em ambiente real.

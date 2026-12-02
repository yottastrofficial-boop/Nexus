# Identidade e ciclo de vida dos recursos da Biblioteca NEXUS

## Decisão de domínio

A Biblioteca separa identidade do conteúdo, utilização do recurso e apresentação. Abrir outra janela não cria outro recurso. Criar uma referência não duplica conteúdo. Criar uma derivação independente cria uma nova identidade.

### 1. Modelo Base

É uma definição de conteúdo com identidade própria e sem propagação automática de alterações externas.
- Pode ser editado diretamente.
- Alterações afetam somente essa definição e suas próprias instâncias de visualização.
- Não recebe alterações do recurso que eventualmente lhe deu origem.
- Pode originar Modelos Compartilhados, referências ou derivações independentes.
- "Imutável" significa isolado de atualizações externas, não bloqueado contra edição deliberada pelo proprietário.

### 2. Modelo Compartilhado

É uma definição derivada com identidade própria, cujo conteúdo é compartilhado entre várias instâncias.
- Pode ter origem em um Modelo Base ou em outra definição.
- As instâncias que apontam para o mesmo ID exibem a mesma versão do conteúdo.
- Editar a definição atualiza todas as instâncias e referências que resolvem aquele ID.
- Não altera sua origem.
- Não é uma coleção de cópias sincronizadas; existe uma única definição compartilhada.

### 3. Referência

É um vínculo de leitura para uma definição específica.
- Guarda o ID estável do destino, não uma cópia do conteúdo.
- Pode apontar para um Modelo Base ou Compartilhado.
- Resolve o destino no momento da leitura e acompanha sua versão atual.
- Aparência e opções de apresentação podem ser locais à referência.
- Não altera o destino.
- Se o destino for removido ou ficar inacessível, mostra estado indisponível; nunca cria uma cópia silenciosamente.

### 4. Instância de utilização

É cada local em que uma definição é apresentada ou utilizada.
- Possui identidade de instância e aponta para o ID da definição.
- Várias instâncias podem apontar para o mesmo Modelo Compartilhado.
- Configurações visuais locais não alteram o conteúdo da definição.
- Instâncias não devem ser confundidas com duplicações de conteúdo.

### 5. Derivação independente

É uma operação que cria uma nova definição com conteúdo clonado do estado atual da origem.
- Recebe um novo ID.
- Não acompanha alterações posteriores da origem.
- Registra a proveniência (ID e versão de origem) para histórico e comparação.
- Por padrão, resulta em um novo Modelo Base.

## Regras de propagação

| Ação | Resultado |
|---|---|
| Editar Modelo Base A | Só A e suas próprias instâncias mudam |
| Criar Compartilhado B a partir de A | B recebe o conteúdo atual e ganha identidade própria |
| Editar B | Todas as instâncias/referências de B exibem a atualização; A permanece igual |
| Criar referência para A ou B | A referência resolve aquele ID em tempo real |
| Derivar C a partir de B | C recebe o conteúdo atual, novo ID e não sincroniza depois |
| Abrir B em outra janela | Nova instância de apresentação; nenhuma duplicação de conteúdo |

## Contrato de dados inicial

O módulo `scripts/core/library-resource-model.js` define as operações puras do domínio:
- `createLibraryResourceDefinition`: cria uma definição Base ou Compartilhada.
- `createLibraryResourceInstance`: cria uma instância que aponta para uma definição.
- `createLibraryResourceReference`: cria uma referência por ID.
- `resolveLibraryResourceReference`: resolve o destino atual ou retorna indisponibilidade.
- `deriveIndependentLibraryResource`: cria uma derivação Base independente.
- `updateLibraryResourceDefinition`: mantém o ID e avança a versão da definição editada.

O contrato clona dados serializáveis, rejeita referências circulares e congela profundamente o conteúdo em memória. A persistência, permissões e sincronização entre clientes ainda precisam ser integradas aos provedores da Biblioteca.

## Aplicação a documentos Foundry e Actors

A semântica de domínio é independente do tipo de recurso. A integração Foundry deverá respeitar as seguintes regras:
- Uma importação como Modelo Base cria um documento gerenciado pelo NEXUS, com ID próprio e proveniência da origem.
- Um Modelo Compartilhado é uma única definição/documento NEXUS reutilizado por várias instâncias; não deve criar clones sincronizados.
- Uma Referência aponta para o UUID do documento escolhido e respeita permissões a cada resolução.
- O documento original de outro pacote/módulo/mundo não deve ser alterado por uma importação.
- Remover um atalho ou referência não apaga a definição nem o documento de origem.

### Actors jogáveis

- O Actor-modelo da Biblioteca é uma definição reutilizável.
- Criar personagem a partir dele gera um Actor novo no mundo.
- O Actor jogável guarda proveniência (definitionId, definitionVersion e originUuid), mas tem dados próprios.
- PV, atributos, inventário, recursos, progressão e histórico do personagem permanecem independentes.
- Atualizações do modelo são propostas explicitamente e aplicadas por campos selecionados; valores locais não são sobrescritos por padrão.
- O vínculo pode ser encerrado sem excluir o Actor ou o modelo.

O vínculo do Actor jogável é uma relação de proveniência e atualização seletiva, não uma referência viva ao mesmo documento.

## Política de importação e segurança

- As opções da interface devem ser nomeadas conforme o resultado: "Adicionar referência", "Criar Modelo Base" e "Criar/usar Modelo Compartilhado".
- A prévia deve indicar origem, tipo, destino, modo, duplicatas e dependências externas.
- Duplicatas só podem ser identificadas por proveniência confiável; nunca fundir definições independentes apenas por nome ou conteúdo parecido.
- Operações parciais informam cada falha e não apresentam sucesso total.
- A referência verifica acesso e existência no momento da resolução.
- A exclusão de uma definição com referências deve avisar sobre dependências e oferecer política explícita de remoção, preservação quebrada ou cancelamento.
- Assets binários externos não são duplicados implicitamente; caminhos externos permanecem dependências.

## Abas, janelas e navegação

- Arrastar uma aba para fora da janela da Biblioteca cria uma nova janela interna do Foundry, sem chamar o Pop-Out nativo.
- Pop-Out é uma ação explícita no menu de três pontos da aba.
- Abrir outra janela não duplica o recurso nem altera sua identidade.
- Breadcrumbs mantêm o caminho completo e usam rolagem horizontal em profundidade; ancestrais não são substituídos prematuramente por reticências.

## Plano de implementação

1. **Contrato de identidade** — concluído nesta etapa inicial: módulo de domínio e testes unitários.
2. **Persistência e migração** — adicionar schemaVersion de recursos, IDs estáveis, proveniência e migração retrocompatível sem perder atalhos existentes.
3. **Provedores NEXUS** — integrar Base/Compartilhado/Referência aos componentes, layouts, templates, mídias e demais coleções.
4. **Integração Foundry** — mapear documentos nativos para os três modos, melhorar cópia de Actors/Items e tratar referências quebradas, duplicatas e dependências.
5. **Sincronização** — propagar atualizações de uma definição Compartilhada a todas as instâncias que resolvem seu ID, com atualização consistente entre clientes.
6. **Actors jogáveis** — gerar Actors independentes a partir de modelos e oferecer atualização seletiva.
7. **Interface** — rótulos, ações, dependências, comparação de versões e opções de atualização.
8. **Validação Foundry V14** — testar permissões, compêndios gerenciados, importação de Actors, sincronização multiusuário, janelas e breadcrumbs.

## Implementação atual

- O módulo `library-resource-model.js` implementa as operações puras de definição, instância, referência, derivação e atualização.
- O `library-store.js` avançou para schema 4 e preserva as coleções anteriores, adicionando listas de definições, referências e instâncias.
- O `library-resource-repository.js` persiste Modelos Base/Compartilhados e referências no store pessoal do usuário, serializando gravações pelo mecanismo já existente.
- O Explorer lista essas definições e referências, oferecendo ações para criar Modelo Compartilhado, derivação independente, referência e remoção protegida por dependências.
- O bootstrap expõe o serviço em `game.nexus.library.resources`.
- A importação Foundry oferece Modelo Base, Modelo Compartilhado e Referência. Base/Compartilhado são documentos gerenciados distintos; várias referências ao mesmo UUID exibem o mesmo documento vivo.
- Atalhos guardam modo, ID da definição e versão, sem perder metadados durante normalização das preferências.
- `actor-library-template.js` cria Actor jogável com identidade própria e proveniência; atualizações iniciais são seletivas e limitadas a campos descritivos seguros, preservando atributos, recursos, itens e alterações locais.
- O bootstrap expõe `createActorFromTemplate`, `planActorTemplateUpdate` e `applyActorTemplateUpdate`.

## Limites e validação pendente

A persistência do repositório de definições é pessoal por usuário; compartilhamento entre usuários continua sendo feito por documentos Foundry/compêndios com permissões do mundo. A sincronização entre referências é por resolução do mesmo UUID/ID, não por cópias sincronizadas em lote. A atualização seletiva de Actor ainda não possui interface de comparação/seleção; por enquanto é uma API explícita e limitada a campos descritivos. A proteção de imutabilidade contra edição casual no compêndio e o fluxo de atualização versionada do Modelo Base ainda precisam de UI e validação no Foundry V14. CI automatizado não substitui os testes manuais de importação, permissões, edição de compêndios, janelas e breadcrumbs.

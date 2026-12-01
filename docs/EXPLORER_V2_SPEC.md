# Especificação funcional e contratos — Explorer V2

**Projeto:** NEXUS / Foundry VTT 14  
**Status:** especificação em evolução; requisitos descritos aqui ainda não equivalem a validação funcional no Foundry.

## 1. Princípio de produto

A Biblioteca deve oferecer a experiência mental do Explorador de Arquivos do Windows: navegar por uma hierarquia, visualizar o conteúdo do local atual, selecionar recursos, inspecionar detalhes e executar operações contextuais. A metáfora é de gerenciamento de conteúdo, não de sistema de arquivos físico.

A interface pode adotar linguagem visual inspirada no Windows Explorer, mas deve preservar o modelo NEXUS de provedores e referências Foundry. O usuário pode navegar por pastas lógicas sem mover ou duplicar o documento original.

## 2. Estrutura da janela

A janela padrão contém:

1. **Barra de guias:** guias independentes, agrupáveis, reordenáveis e destacáveis.
2. **Barra de navegação:** voltar, avançar, subir um nível e breadcrumb.
3. **Painel de navegação:** árvore de pastas, favoritos, recentes e coleções.
4. **Área de conteúdo:** Grid, List ou Details.
5. **Inspector:** preview, metadados e ações do recurso selecionado.
6. **Command Bar:** comandos contextuais, com disponibilidade determinada pelo tipo e quantidade de seleção.

Painéis laterais podem ser redimensionados. Largura e visibilidade dos painéis são preferências de janela; conteúdo e navegação são estado da guia.

## 3. Tree System

### 3.1 Modelo

Um nó de pasta possui:
- `id`: identificador estável;
- `name`: nome de exibição;
- `parentId`: ID do pai ou string vazia para raiz;
- `collection`: escopo/tipo de coleção;
- `isDefault`: proteção para pastas da taxonomia padrão;
- `appearance`: ícone/cor opcionais.

O modelo de domínio atual usa `parentId` e deve ser preservado. O Tree Model é independente do DOM e não assume que a pasta seja um diretório físico.

### 3.2 Regras

- IDs devem ser únicos.
- Um nó não pode ser pai de si mesmo nem de um ancestral.
- Pai e filho devem pertencer ao mesmo escopo/coleção.
- Irmãos não podem ter nomes duplicados segundo a regra de comparação atual.
- Pastas padrão não podem ser movidas ou excluídas por operações comuns.
- A normalização repara referências inválidas e ciclos de forma determinística, sem descartar recursos associados.
- Ordenação visual é por nome, com comparação pt-BR e sensibilidade apropriada.
- Expansão, seleção e navegação são estados distintos.

### 3.3 Interação

- Clique no nome seleciona/navega conforme o contrato de UI atual.
- O controle de expansão abre/recolhe filhos sem alterar a pasta aberta.
- Teclado: setas para cima/baixo, direita/esquerda, Home, End, Enter e Espaço.
- Arrastar pastas valida ciclos, escopo e nomes antes de persistir.
- Menu contextual: criar pasta, criar subpasta, renomear, mover, excluir e copiar caminho, conforme permissões.
- Favoritos, Recentes e Coleções são raízes de acesso rápido ou visões, não nós artificiais da árvore de pastas.

### 3.4 Estado

A expansão deve ser independente por guia:
- `collapsedFolderIds` pertence ao estado da guia;
- preferências globais podem fornecer o estado inicial de uma guia nova;
- alternar uma guia não deve alterar a árvore expandida das demais;
- remover uma pasta deve limpar suas referências em todas as guias e em seus históricos.

## 4. Navigation State

Cada guia mantém um snapshot independente, serializável:
- `smartView`, `folder`, `collectionId`;
- `query`, filtros, ordenação e modo de visualização;
- tamanho/densidade dos cartões;
- IDs de recursos selecionados;
- `collapsedFolderIds`;
- estado do Inspector, quando aplicável;
- scroll da árvore e da área de conteúdo;
- histórico de navegação.

O histórico mantém snapshots de estado associados a cada localização. Voltar/avançar restaura localização, pesquisa, filtros e modo de visualização; mudanças no mesmo caminho atualizam o snapshot sem criar entradas de histórico redundantes.

## 5. Explorer View System

### Grid
Cartões com ícone/miniatura, nome, categoria e metadados essenciais.

### List
Lista compacta para navegação rápida.

### Details
Colunas ordenáveis; as colunas disponíveis dependem do provider. Não presumir que todos os tipos de recurso possuam os mesmos metadados.

### Preview / Inspector
O preview é resolvido sob demanda por provider. A interface não deve carregar documentos completos apenas para desenhar cartões.

### Performance
- Paginação e lazy loading são padrão.
- Virtualização só deve ser introduzida após medir listas grandes e testar rolagem, seleção e acessibilidade.
- Renderização de cartões não pode resolver repetidamente o mesmo documento.
- Pesquisa deve usar metadados leves do Registry e buscar detalhes sob demanda.

## 6. Selection Model

A seleção usa chaves estáveis de provider/recurso, nunca índices de posição.
- Seleção simples.
- Ctrl/Cmd para alternar itens.
- Shift para intervalo entre itens visíveis.
- Selecionar todos os itens da visão atual.
- Ao mudar filtros ou página, manter apenas seleção ainda visível conforme o contrato atual.
- O estado da seleção pertence à guia e é restaurado ao alternar guias.
- Ações em lote devem verificar se todos os itens são compatíveis antes de confirmar.

## 7. Command System

A interface apresenta comandos conforme a seleção e as capacidades declaradas pelos providers. Um comando deve declarar:
- ID estável;
- tipos de recurso aceitos;
- quantidade mínima/máxima de seleção;
- capacidade/permissão necessária;
- se exige confirmação;
- se é reversível ou oferece recuperação.

O Explorer não deve implementar diretamente a lógica de documentos Foundry. Deve invocar ações do provider ou adapters de transferência. Nenhum conteúdo importado deve ser executado.

## 8. Drag and Drop

O payload lógico deve conter versão do contrato, tipo de origem, referências estáveis e contexto da operação. O destino valida:
- tipo de recurso;
- escopo;
- permissões;
- compatibilidade do provider;
- origem/destino;
- duplicidade e ciclos, quando aplicável.

Operações de mover, copiar, criar atalho e inserir em composição são distintas e devem ter semântica explícita. Arrastar um recurso não pode alterar o documento original por acidente.

## 9. Workspace Core

### 9.1 Entidades

**Tab**
- ID estável;
- tipo de conteúdo;
- título;
- estado de navegação;
- janela proprietária;
- grupo e estado fixado.

**Window**
- ID estável;
- título;
- lista ordenada de IDs de guias;
- guia ativa;
- estado de apresentação/host (interno ou destacado).

**Workspace**
- conjunto de janelas e guias;
- janela ativa;
- sessão serializável.

### 9.2 Invariantes

- Uma guia tem exatamente uma janela proprietária.
- Transferir muda o proprietário, não cria cópia.
- Duplicar cria novo ID e snapshot independente.
- Reordenar uma guia não ativa outra guia acidentalmente.
- Guias fixadas permanecem antes das não fixadas.
- Fechar uma janela com guias exige transferi-las ou descartá-las explicitamente.
- Reunir janelas mantém identidade e estado das guias.
- Estado da janela não é estado da guia.

### 9.3 ApplicationV2 Adapter

Cada Window é hospedada por uma instância ApplicationV2. A integração de destaque deve usar os métodos públicos `detachWindow()` e `attachWindow()` do Foundry V14, não uma janela HTML criada manualmente. Uma guia destacada é transferida para uma Window própria; a janela hospedeira pode então ser destacada.

Fechar uma janela destacada deve transferir suas guias para outra janela viva quando possível. Fechar a última janela deve preservar a sessão serializada para reabertura.

### 9.4 Session Manager

A sessão é salva por usuário em flags Foundry, separada por identificador de módulo/workspace. O snapshot inclui ordem, propriedade, guia ativa, estado de navegação e histórico. Escritas entre workspaces do mesmo usuário devem ser serializadas para não sobrescrever sessões concorrentes.

O restore valida schema, limites, IDs e referências antes de reconstruir o Workspace. Dados excessivos ou incompatíveis são rejeitados; nunca devem causar limpeza silenciosa.

## 10. Compatibilidade e migração

- Library Store continua sendo fonte de verdade das definições.
- Preferences continuam armazenando organização pessoal e defaults.
- Espelhamento de flags legadas permanece até provar que não há consumidores.
- APIs públicas e formatos persistidos devem permanecer compatíveis durante a migração.
- O Explorer V2 pode ser ativado progressivamente, com fallback temporário.
- Remoção de código antigo exige inventário de imports/consumidores, testes equivalentes e confirmação de que não há chamadas em runtime.

## 11. Integração Foundry

- ApplicationV2 é responsável pelo lifecycle da janela.
- Documentos Foundry continuam sendo resolvidos por UUID/provider.
- O Workspace Coordinator administra a propriedade das guias e o ciclo de vida das aplicações.
- Cada aplicação deve encerrar listeners, observers, timers e referências de DOM.
- Pop-Out deve ser validado em Foundry V14 build 360, incluindo fechamento da janela externa e retorno das guias.

## 12. Critérios de aceitação

1. Duas guias podem manter caminhos, pesquisa, filtros, árvore expandida, seleção e Inspector diferentes.
2. Voltar/avançar restaura o snapshot completo da guia.
3. Mover uma guia entre janelas mantém ID e estado e não cria duplicatas.
4. Arrastar uma guia para fora cria uma janela hospedeira independente.
5. Fechar uma janela destacada devolve as guias para uma janela existente.
6. Reunir janelas preserva ordem e estado.
7. Restaurar sessão reconstrói todas as janelas e guias.
8. Árvore impede ciclos e movimentos incompatíveis.
9. Operações de recursos respeitam providers e não alteram documentos originais sem ação explícita.
10. A suíte automatizada passa e os fluxos de janela são validados no Foundry real.

## 13. Estado de implementação

- **Implementado em código:** Tree Model básico, renderer ARIA/teclado, seleção reutilizável, estado de expansão por guia, histórico com snapshots, Workspace Manager, persistência de sessão por usuário, coordinator genérico e adapter Library multi-window.
- **Integração em andamento:** múltiplas ApplicationV2, menus de janela, drag entre janelas, drag-out e fechamento/retorno de janelas.
- **Pendente de validação:** ciclo de vida real de detach/attach no Foundry V14 build 360, restauração após reload, drag-and-drop entre janelas do navegador e comportamento com múltiplas janelas simultâneas.

# Auditoria e plano de evolução — Biblioteca / Explorer V2

**Branch de trabalho:** `feat/library-explorer-v2-workspace`  
**Base auditada:** `main` em `dd6e871bc490801990fb782523021bc63e115d85` (NEXUS 1.0.0.175)  
**Estado:** auditoria inicial e fundações puras em desenvolvimento. Não é uma declaração de estabilidade nem uma autorização de release.

## 1. Objetivo

Evoluir a Biblioteca para uma experiência de gerenciador de conteúdo inspirada no Explorador de Arquivos do Windows, preservando a semântica NEXUS e a integração Foundry. A interface deverá combinar árvore hierárquica, navegação por caminho, múltiplas visualizações, seleção e operações contextuais, Inspector e guias independentes. A infraestrutura de guias/janelas deve ser reutilizável por outros módulos.

## 2. Evidências da base atual

### Dados e taxonomia
- `scripts/core/library-preferences.js` mantém preferências pessoais em schema 5 e taxonomia padrão separada em versão 5.
- Pastas possuem IDs estáveis, `parentId`, escopo de coleção e aparência opcional. A normalização já remove IDs duplicados, repara referências inválidas, incompatibilidades de coleção e ciclos.
- A taxonomia padrão atual possui as raízes Campanha e Sistema. Favoritos, Recentes e atalhos são acessos rápidos, não pastas.
- `moveLibraryFolder()` já impede mover pastas padrão, mover para dentro da própria descendência, atravessar escopos e criar nomes duplicados entre irmãos.
- Pastas são metadados de organização lógica. Mover um recurso na Biblioteca não move arquivos físicos nem documentos Foundry.

### Persistência e compatibilidade
- `scripts/core/library-store.js` é o armazenamento canônico das definições pessoais, com schema e validação.
- A compatibilidade com flags antigas é intencional e documentada: as escritas canônicas são espelhadas para consumidores legados.
- A auditoria não identificou evidência suficiente para remover o espelhamento. A remoção exige inventário de todos os consumidores, testes de uso e plano de migração; portanto, fica fora da primeira etapa.
- `library-preferences.js` mantém pastas, atribuições, favoritos, recentes, coleções, atalhos e estado de expansão fora das definições de recursos.

### Interface e responsabilidades
- `scripts/library/library-application.js`: 146.995 bytes na base auditada; compõe ciclo de vida ApplicationV2, navegação, controles e interações.
- `scripts/library/catalog-explorer.js`: 118.004 bytes; concentra renderização e interação do catálogo.
- `styles/nexus-universal-library.css`: 168.619 bytes; camada aditiva carregada depois da folha histórica. Contém múltiplas revisões de regras de tabs, árvore, navegação e painéis.
- O tamanho, isoladamente, não prova acoplamento. A concentração de responsabilidades e as revisões CSS sobrepostas justificam extração orientada por contratos, sem reescrita indiscriminada.
- A classe de aplicação instancia `createLibraryTabManager()`; o gerenciador atual é específico da Biblioteca e não administra janelas independentes.

### Limitações identificadas no gerenciador anterior
- O histórico de voltar/avançar registra somente `smartView`, `folder` e `collectionId`, não um snapshot completo da navegação.
- `setActiveState()` guardava a referência recebida, permitindo que mutações externas afetassem o estado armazenado.
- Não existia propriedade de guia por janela, transferência entre janelas ou serialização de sessão.
- A árvore era renderizada pela interface da Biblioteca; operações de domínio não possuíam um modelo de árvore reutilizável independente do DOM.

## 3. Arquitetura-alvo

### Library Data Core
Mantém Registry/Providers, Store, Preferences, transferências e backups. É a fonte de verdade dos recursos e metadados persistentes. Não depende do DOM.

### Explorer UI Core
Consome dados por contratos e oferece Tree Model/Renderer, Breadcrumb/histórico, Grid/List/Details, seleção e navegação por teclado, Inspector/preview tipado, menus contextuais/comandos, drag-and-drop validado, clipboard lógico e operações em lote.

O Tree Model não decide permissões nem persiste dados por conta própria. A camada de domínio continua validando e salvando as operações.

### Workspace Core
Infraestrutura genérica, sem conhecimento de Biblioteca:
- Tab Manager: identidade, estado, ordenação, agrupamento e fechamento;
- Window Manager: propriedade das guias, criação, transferência e junção;
- Session Manager: serialização/restauração validada;
- Coordinator/Pop-Out Adapter: comunicação entre contextos e integração específica com ApplicationV2, em etapa posterior.

Uma guia tem um único proprietário. Transferir significa mudar sua propriedade, nunca clonar sua identidade. Duplicar é uma operação explícita com novo ID e snapshot independente.

## 4. Regras de integridade
1. Dados de recursos são compartilhados; estado de navegação é isolado por guia.
2. Expandir uma pasta na árvore não significa navegar para ela.
3. Pastas lógicas não são diretórios físicos.
4. IDs e referências de recursos existentes permanecem estáveis.
5. Nenhum payload importado é executado.
6. Nenhuma migração persistente destrutiva sem backup, compatibilidade e testes.
7. Nenhuma dependência circular entre ficha, Biblioteca, Explorer e Workspace.
8. Cada janela/controlador é dono de seus listeners e deve encerrar recursos no lifecycle.
9. Renderização grande deve usar paginação/lazy loading e, se medições justificarem, virtualização.
10. A restauração de sessão precisa validar IDs, referências, limites e versão do schema.

## 5. Plano por etapas
- **Etapa 0 — Auditoria:** concluir inventário de consumidores legados, import graph, CSS por domínio, eventos/listeners, contratos públicos e cobertura de testes.
- **Etapa 1 — Especificação:** definir contratos do Tree Model, estado de navegação, Explorer View, seleção, Inspector, comandos, drag-and-drop e Workspace.
- **Etapa 2 — Tree System:** extrair invariantes puros e testáveis; integrar normalização/movimentação; depois implementar renderer e interação sem misturar persistência.
- **Etapa 3 — Explorer Core:** separar renderers, seleção, pesquisa, filtros, Inspector e comandos por responsabilidade. Preservar providers e APIs atuais.
- **Etapa 4 — Workspace Core:** usar o gerenciador genérico como base do adapter da Biblioteca; evoluir para múltiplas janelas, transferência, junção e sessões. Pop-out real depende de teste das APIs públicas do Foundry V14 e das restrições do navegador.
- **Etapa 5 — Integração e migração:** ativar por etapas, manter fallback temporário, comparar comportamento e desativar somente código comprovadamente substituído.
- **Etapa 6 — Validação:** executar suíte, verificações de pacote, contratos e regressões. Testar no Foundry V14 build 360 operações de UI, lifecycle, permissões, persistência e janelas. O que não for testado no Foundry real permanece explicitamente pendente.

## 6. Critérios de conclusão
- Dados, IDs, atribuições e referências preservados.
- Árvore sem ciclos, referências inválidas ou duplicidade de irmãos.
- Guias sem estado compartilhado acidental.
- Transferência sem duplicar nem perder uma guia.
- Sessão com ordenação e guia ativa restauradas.
- Operações lógicas sem alterar arquivos/documentos originais.
- APIs e contratos antigos preservados enquanto houver consumidores.
- Suíte automatizada e validação de pacote aprovadas.
- Teste funcional no Foundry documentado separadamente.

## 7. Implementação inicial nesta branch
- Adicionado `scripts/core/explorer-tree-model.js`: normalização, consultas, índice, validação e movimentação imutável.
- `library-preferences.js` passou a reutilizar o Tree Model para normalização e movimentação de pastas, preservando as regras de negócio da Biblioteca.
- Adicionado `scripts/core/workspace-manager.js`: modelo puro de janelas/guias, estado isolado, ordenação, agrupamento, transferência, junção e sessões.
- `library-tab-manager.js` tornou-se adapter específico sobre Workspace Core, mantendo o contrato usado pela interface existente.
- A API pública `game.nexus.workspace.createManager()` expõe a fábrica genérica para módulos futuros.
- Testes unitários novos cobrem invariantes da árvore, gerenciador genérico e adapter da Biblioteca.

**Limitação desta entrega:** múltiplas janelas ainda não foram conectadas à interface ApplicationV2; Pop-Out, sincronização cross-window e restauração após reinício exigem implementação e validação próprias. A interface atual continua sendo uma única janela da Biblioteca.


## 8. Avanços posteriores na mesma branch

- Tree renderer extraído para `scripts/library/explorer-tree-renderer.js`, com roles ARIA, hierarquia, foco restaurado, scroll preservado e teclado.
- Expansão da árvore movida para `collapsedFolderIds` no estado de cada guia; a preferência global permanece como valor inicial para novas guias.
- Histórico do adapter agora mantém snapshots completos de navegação, além da localização compatível com a API antiga.
- Adicionado `scripts/core/explorer-selection-model.js` e integrado ao catálogo; seleção múltipla, intervalo, Ctrl/toggle e retenção de itens visíveis usam chaves estáveis.
- Seleção de recursos é salva no estado da guia e restaurada ao alternar guias.
- Adicionado `scripts/core/workspace-session-manager.js`: persistência por usuário Foundry, separação por módulo, limite de tamanho e fila de gravação compartilhada por usuário.
- Adicionado `scripts/core/workspace-window-coordinator.js`: coordenação genérica de aplicações host, transferência, destaque, reanexação, junção e recuperação quando uma janela fecha.
- O adapter da Biblioteca aceita um Workspace compartilhado e janelas independentes.
- A ApplicationV2 da Biblioteca passou a usar o Workspace compartilhado, restaurar sessões e criar instâncias para janelas restauradas.
- Guias agora têm ações de contexto para destacar/mover e suportam drag-and-drop entre barras de guias. Drag-out solicita uma janela ApplicationV2 destacada.
- A integração usa os métodos públicos `ApplicationV2.detachWindow()` e `attachWindow()` documentados para Foundry V14; a validação em runtime ainda está pendente.

## 9. Auditoria adicional da cascata CSS

Uma análise estática simples de `nexus-universal-library.css` identificou múltiplas regras para os mesmos seletores. Há poucos blocos exatamente duplicados, mas muitos seletores reaparecem com declarações diferentes. Isso sugere uma cascata de evolução/override, não uma lista de duplicatas que possa ser apagada mecanicamente.

**Decisão:** não remover blocos CSS em massa. A próxima limpeza deve comparar propriedades e condições (media queries, estados, escopo) e migrar por componente, com screenshots/testes de regressão no Foundry. A nova regra de foco da árvore foi adicionada de forma escopada.

## 10. Estado atualizado

- **Etapa 0 — Auditoria:** parcialmente concluída. O inventário de flags legadas e a cascata CSS ainda precisam de rastreamento por consumidor/propriedade.
- **Etapa 1 — Especificação:** primeira versão registrada em `docs/EXPLORER_V2_SPEC.md`.
- **Etapa 2 — Tree System:** modelo, integração com preferências e renderer acessível implementados; validação manual no Foundry pendente.
- **Etapa 3 — Explorer Core:** seleção extraída e integrada; Inspector, renderers Grid/List/Details, comandos e clipboard ainda precisam de separação adicional.
- **Etapa 4 — Workspace Core:** manager, session store, coordinator, adapter multi-window e integração ApplicationV2 implementados em código; testes automatizados cobrem o modelo e coordinator, não substituem validação real do host.
- **Etapas 5 e 6:** integração e validação final permanecem abertas. Não houve publicação de release.


**Verificação automatizada registrada:** no commit `5e293a3d269fef63106d9e10599a7862c04c5961`, a CI executou 47 arquivos de teste, totalizando 291 testes aprovados e 0 falhas, além da validação do pacote. Esse resultado não substitui os testes manuais no Foundry VTT 14 build 360.


## 11. Compatibilidade legada — consumidor da ficha

A auditoria localizou leituras diretas das antigas flags pessoais de coleções em `scripts/sheets/actor-sheet-v1.0.0.js`. Essas leituras foram migradas para `readNexusLibraryCollection()`, enquanto as gravações continuam usando `writeNexusLibraryCollection()`.

Isso estabelece o Store unificado como caminho de leitura da ficha, sem remover os espelhos antigos. A remoção desses espelhos continua bloqueada até confirmar que versões anteriores e integrações externas não dependem deles.

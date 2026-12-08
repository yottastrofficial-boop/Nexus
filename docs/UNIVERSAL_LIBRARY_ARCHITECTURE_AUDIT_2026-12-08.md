# Auditoria arquitetural — Biblioteca Universal NEXUS

**Data:** 2026-12-08  
**Branch:** `audit/universal-library-architecture-2026-12-08`  
**Base:** branch `main), sem alterações na branch principal  
**Natureza:** auditoria estática de documentação, implementação e testes  
**Limite:** não substitui validação funcional no Foundry VTT 14.360.

## 1. Objetivo e critérios

Esta auditoria inicia a modernização arquitetural da Biblioteca Universal, seguindo os documentos principais do projeto:

- `docs/UNIVERSAL_LIBRARY_FOUNDATION.md`
- `docs/LIBRARY_ARCHITECTURE.md`
- `docs/LIBRARY_EXPLORER_SPEC.md`
- `docs/LIBRARY_MODULE_CONTRACT.md`
- `docs/LIBRARY_IMPORT_AND_COMPOSITIONS_PLAN.md`
- `docs/ACTOR_SHEET_REFACTOR_PLAN.md`
- `docs/architecture/modular-sheet.md`
- `docs/STABILITY_REMEDIATION_LOG.md`

A auditoria respeita os princípios já definidos: a Biblioteca é um subsistema do NEXUS, não uma extensão da ficha; o registro universal não deve conhecer DOM nem regras da ficha; provedores resolvem conteúdo sob demanda; preferências não alteram recursos de origem; transferências passam por validação, prévia e confirmação; Canvas Groups e Library Compositions permanecem conceitos distintos.

Não foram alterados arquivos de implementação, formatos persistidos, dados de usuário, versão ou manifesto. Nenhuma validação manual no Foundry foi executada nesta etapa.

## 2. Resumo executivo

A fundação está presente e várias fronteiras importantes já são respeitadas:

- `library-store.js` concentra normalização, migração e persistência das coleções NEXUS.
- `library-preferences.js` separa organização pessoal dos recursos.
- `foundry-document-bridge.js` representa documentos nativos por UUID, aplica permissões e resolve o documento completo sob demanda.
- `library-transfer-registry.js` separa adaptadores de origem/destino e valida payloads JSON inertes.
- `library-resource-repository.js` mantém definições, referências e instâncias reutilizáveis fora da interface.
- `resource-lifecycle.js` trata objetos transitórios em memória sem substituir o cache IndexedDB.

O principal problema não é ausência de arquitetura, mas concentração de orquestração e detalhes de interface em alguns módulos. A modernização deve consolidar os contratos existentes e reduzir esses pontos de concentração, sem substituir o subsistema.

## 3. Achados

### LIB-ARCH-01 — Aplicação da Biblioteca concentra a montagem e os fluxos da interface

**Prioridade:** alta  
**Arquivo:** `scripts/library/library-application.js`  
**Evidência:** o arquivo possui aproximadamente 2.900 linhas. A classe tem poucos métodos de ciclo de vida; o método `_mountExplorer()`, iniciado por volta da linha 422, concentra a maior parte da montagem da interface e de seus fluxos. O trecho segue até próximo do método `close()`, por volta da linha 2.871.

O método não se limita a montar a janela: também contém a coordenação de renderização do Explorer, navegação, pastas, coleções, menus contextuais, operações de salvar/mover, importação e transferência, ações sobre recursos e atualizações da interface.

**Divergência arquitetural:** `LIBRARY_ARCHITECTURE.md` define `library-application.js` como responsável pelo ciclo de vida da janela ApplicationV2, navegação e controles da aplicação independente. O Explorer deve concentrar cartões, seleção, Inspector, ações contextuais e organização por referência.

**Risco:** mudanças em um fluxo específico podem exigir alterações em um método de montagem muito amplo. Isso aumenta o risco de regressões cruzadas e dificulta testes isolados de navegação, importação, menus e ciclo de vida.

**Direção recomendada:** manter `LibraryApplication` como fachada e coordenador de janela/workspace. Extrair controladores por domínio somente onde houver contrato claro: operações de transferência/importação, navegação e organização, menus/ações contextuais e coordenação do Explorer. A extração deve preservar os callbacks e serviços atuais, sem introduzir uma segunda fonte de estado.

### LIB-ARCH-02 — Registro universal e provedor NEXUS estão acoplados no mesmo módulo

**Prioridade:** alta  
**Arquivo:** `scripts/core/library-resource-registry.js`  
**Evidência:** o arquivo possui aproximadamente 930 linhas e reúne três responsabilidades distintas:

1. Registro genérico de provedores, paginação, normalização, resolução e ações (`createLibraryResourceRegistry`).
2. Provedor das coleções NEXUS, incluindo construção do índice de metadados, resolução, edição de metadados, duplicação e exclusão (`createNexusLibraryProvider`).
3. Provedor de documentos Foundry (`createFoundryLibraryProvider`).

O provedor NEXUS importa diretamente `library-store.js`, constantes de tema e funções de criação de Actor. Seu `executeAction()` lê e grava o armazenamento, espelha flags legadas e atualiza o registro de Lógica.

**Divergência arquitetural:** a arquitetura documentada atribui ao registro os contratos comuns de provedores, busca, filtros, paginação, resolução e ações; persistência e schemas pertencem aos módulos próprios. O contrato público deve permitir acrescentar provedores sem aumentar o conhecimento do registro sobre cada domínio.

**Risco:** o núcleo genérico passa a carregar dependências e regras específicas de NEXUS e Foundry. Isso reduz a facilidade de testar o registry isoladamente e aumenta o custo de introduzir novos provedores.

**Direção recomendada:** separar o contrato genérico do registry dos provedores concretos, mantendo a API pública estável. Candidatos naturais são um módulo do provedor NEXUS e outro do provedor Foundry. As ações de persistência devem continuar usando o armazenamento canônico e os serviços de domínio; não devem ser duplicadas na camada genérica.

### LIB-ARCH-03 — Explorer acumula modelos de prévia, renderização, Inspector e interação

**Prioridade:** média-alta  
**Arquivo:** `scripts/library/catalog-explorer.js`  
**Evidência:** o arquivo possui aproximadamente 2.350 linhas. Além da seleção e paginação, contém modelos e renderizadores especializados para temas, fontes, componentes, mídia e cards tipados; construção de cartões; montagem do Inspector; renderização de detalhes; execução de ações; listeners de teclado, seleção e menus contextuais; e descarte de listeners.

Já existe `scripts/library/preview-renderer.js`, mas ele contém apenas primitivas genéricas de escala e enquadramento. Os modelos e renderizadores especializados continuam concentrados no Explorer.

**Divergência arquitetural:** a separação prevista para o Explorer é válida, mas sua implementação atual reúne responsabilidades que podem evoluir em ritmos diferentes: prévias por família, cartões, Inspector e controle de seleção.

**Risco:** adicionar uma família de prévia ou alterar uma ação do Inspector pode afetar a montagem geral e os eventos do catálogo.

**Direção recomendada:** após estabilizar os contratos da aplicação e do registry, extrair primeiro os renderizadores/modelos de prévia por família. Em seguida, avaliar a extração do Inspector e do controlador de seleção. Manter o Explorer como coordenador da experiência de catálogo; evitar criar módulos minúsculos apenas para reduzir contagem de linhas.

### LIB-ARCH-04 — Cache inicial de metadados não compartilha a Promise em andamento

**Prioridade:** média  
**Arquivo:** `scripts/core/library-resource-registry.js`, provedor NEXUS, função interna `getMetadata()`.

**Evidência:** o cache por usuário armazena o resultado somente depois de `await buildMetadata(user)`. Se duas chamadas de listagem chegarem simultaneamente antes da primeira construção terminar, ambas podem observar o cache vazio e iniciar a construção do índice.

**Risco:** trabalho duplicado de leitura/normalização do armazenamento e construção dos metadados durante a primeira abertura ou invalidação concorrente. Não foi demonstrada perda de dados nem erro funcional; trata-se de uma oportunidade de eficiência e previsibilidade.

**Direção recomendada:** considerar armazenar temporariamente a Promise de construção por usuário, substituindo-a pelo resultado resolvido e removendo a entrada em caso de falha. A invalidação por `nexusLibraryUpdated` e `updateSetting` deve continuar descartando o índice daquele usuário. Cobrir concorrência e recuperação de falha com testes antes de implementar.

### LIB-ARCH-05 — Cobertura de testes da camada Application é muito menor que a complexidade do ciclo de vida

**Prioridade:** média-alta  
**Arquivos:** `tests/library-application.test.mjs`, `tests/library-catalog-explorer.test.mjs`.

**Evidência:** o teste dedicado da Application possui cerca de 58 linhas e cobre construção sem dependência da ficha, rejeição de contratos incompletos e navegação de menus por teclado. Não cobre diretamente o ciclo completo de montagem/desmontagem, restauração de sessão, abertura de operações, fechamento durante operações assíncronas ou reutilização de janelas.

O teste dedicado do Explorer cobre diversos modelos e helpers puros, além do escopo de eventos, mas não representa por si só uma prova de integração dos fluxos completos de DOM e ApplicationV2.

**Risco:** uma extração arquitetural ampla poderia manter os testes unitários verdes e ainda alterar ordem de eventos, foco, estado ou descarte de recursos no cliente Foundry.

**Direção recomendada:** antes de extrair módulos, criar testes de contrato para:
- montagem e descarte idempotente do Explorer;
- resposta assíncrona obsoleta após seleção/troca de página/desmontagem;
- abertura, conclusão e cancelamento de `openOperation()`;
- fechamento da janela durante uma operação ou renderização pendente;
- restauração e salvamento da sessão/workspace;
- integração de callbacks entre Application, Explorer e registry.

Os testes de DOM devem usar o ambiente já adotado pelo projeto, sem introduzir dependência de navegador adicional sem necessidade.

### LIB-ARCH-06 — Tipos de cards duplicados no mesmo registro de módulo não são detectados durante a normalização

**Prioridade:** baixa  
**Arquivo:** `scripts/core/library-module-registry.js`.

**Evidência:** `registerModule()` verifica se cada `fullId` já existe no mapa global `cardTypes`, mas só adiciona os novos tipos ao mapa depois de construir toda a lista `typeDescriptors`. Assim, dois descritores com o mesmo ID dentro do mesmo `descriptor.cardTypes` podem passar pela verificação inicial e o segundo sobrescrever o primeiro no mapa final.

**Risco:** definição ambígua de tipo e diferença entre a lista `module.cardTypes` e o tipo efetivamente resolvido pelo registro.

**Direção recomendada:** detectar IDs repetidos dentro do próprio lote antes de registrar provider/adaptadores. Adicionar teste que confirme rejeição sem deixar registros parciais.

## 4. Fronteiras que devem ser preservadas

Os seguintes pontos estão alinhados com os documentos e não devem ser reescritos sem evidência de defeito:

- **Store e preferências:** manter definições reutilizáveis separadas de pastas, favoritos, recentes, atalhos e coleções pessoais.
- **Foundry Bridge:** manter UUIDs, permissões nativas e resolução sob demanda; não duplicar documentos no armazenamento da Biblioteca.
- **Transfer Registry:** manter a sequência origem → validação → prévia → confirmação. A importação de backup NEXUS continua distinta dos adaptadores de transferência externa.
- **Composições:** não confundir Library Composition com Canvas Group. A composição representa conteúdo transferível; o grupo é uma estrutura/superfície do Canvas.
- **Lógica:** manter Propriedades, Regras, Comportamentos, Fluxos e Funções como tipos separados. Macros continuam documentos Foundry.
- **Mídia:** manter o Resource Lifecycle Manager separado do cache IndexedDB e não carregar mídia pesada durante a inicialização.
- **Ficha:** a ficha consome recursos e fornece adaptadores específicos; não deve controlar catálogo, persistência ou descoberta universal.

## 5. Sequência de modernização proposta

A sequência reduz risco e evita misturar mudanças de arquitetura, persistência e comportamento.

### Etapa 1 — Contratos e testes de ciclo de vida
- Registrar contratos atuais de Application, Explorer e registry.
- Adicionar testes de montagem, descarte, operações pendentes e respostas obsoletas.
- Não alterar comportamento visual nem dados persistidos.

### Etapa 2 — Separação dos provedores
- Extrair provedor NEXUS e provedor Foundry do arquivo do registry.
- Manter a API pública `game.nexus.library` e os IDs dos provedores.
- Validar paginação independente, filtros, referências, ações e permissões.

### Etapa 3 — Desconcentração da Application
- Extrair operações de transferência/importação e navegação/organização em controladores com dependências explícitas.
- Manter a Application como fachada ApplicationV2 e proprietária do ciclo de vida da janela.
- Evitar mover estado para serviços globais ou duplicar estado de abas.

### Etapa 4 — Desconcentração do Explorer
- Extrair modelos/renderizadores de prévia.
- Avaliar o Inspector como unidade própria.
- Separar controle de seleção somente se o contrato for estável e houver mais de um consumidor real.

### Etapa 5 — Correções pontuais e validação
- Corrigir o cache de metadados concorrente.
- Corrigir a validação de IDs duplicados de tipos de cards.
- Executar suíte completa, validação de pacote e roteiro manual no Foundry VTT 14.360.

## 6. Dependência da PR #210

A PR #210 continua em branch separada e em rascunho, aguardando validação manual no Foundry VTT 14.360. Ela contém alterações próprias no registry de transferências, inclusive reserva de capacidade e expiração de prévias, que não devem ser confundidas com a implementação de `main` analisada nesta auditoria.

Esta branch de auditoria contém somente este documento e parte de `main`. Nenhuma alteração da PR #210 foi mesclada ou incorporada aqui. A implementação arquitetural deve começar após a validação manual da PR #210 ou ser explicitamente rebaseada sobre a base aprovada, para evitar trabalhar sobre uma versão desatualizada dos contratos de transferência.

## 7. Critério para iniciar implementação

A auditoria estática identifica alvos e riscos, mas não autoriza uma extração em bloco. A primeira implementação deve ser pequena e reversível: testes de ciclo de vida da Application/Explorer e, em seguida, separação dos provedores do registry. Nenhum formato persistido, ID público, API pública ou regra de jogo deve mudar nessa etapa.

**Estado:** auditoria inicial documentada; implementação arquitetural ainda não iniciada; validação funcional no Foundry permanece pendente.

# Fase 0 — Caracterização dos grupos do Canvas

**Data:** 2026-12-11  
**Base examinada:** `main`, commit `b4047afafb9cd5f23aa435d2ba70cf189acffa37`, versão estável `1.0.0.232`  
**Branch desta auditoria:** `audit/canvas-groups-phase-0-2026-12-11`

## Objetivo e limite

Registrar o comportamento efetivamente implementado antes de alterar a arquitetura. Esta fase não modifica dados de Actors, não migra layouts e não introduz wrappers DOM. A versão 1.0.0.232 permanece como referência estável.

## Mapa dos componentes

| Responsabilidade | Arquivo | Comportamento observado |
|---|---|---|
| Hierarquia lógica | `scripts/core/group-hierarchy.js` | Resolve `parentGroupId`, associa `componentIds`, monta descendentes, profundidade, raízes e snapshot de árvore. |
| Composição geométrica | `scripts/core/group-composition.js` | Normaliza apresentação e aplica `free`, `horizontal`, `vertical` e `grid` sobre cópias dos componentes. |
| Superfícies visuais | `scripts/sheets/canvas-group-rendering.js` | Cria superfícies independentes; não reparenta componentes. |
| Gestos e seleção | `scripts/sheets/canvas-interactions.js` | Inicia movimento coletivo a partir da superfície, seleciona membros e sincroniza limites durante/depois dos gestos. |
| Normalização e persistência | `scripts/sheets/actor-sheet-v1.0.0.js` | Normaliza grupos e componentes, aplica composição, escreve snapshots do layout e mantém histórico. |
| Contratos automatizados | `tests/validate-package.mjs` | Já cobre hierarquia aninhada, ciclos, profundidade, idempotência da composição, compartilhamento e a proibição de reparentagem no renderer. |

## Fluxo atual de dados

1. O layout mantém `components` e `groups` em coleções separadas.
2. `parentGroupId` define o grupo pai; `componentIds` lista a propriedade direta de componentes.
3. `buildGroupHierarchy` constrói índices de propriedade, filhos, descendentes, profundidade e linhas da árvore.
4. `_normalizeLayout` normaliza IDs/referências, preserva grupos vazios na coleção, aplica os modos de composição e recalcula o z dos grupos. Grupos vazios continuam sem superfície no renderer estável, que deriva os limites dos descendentes visíveis.
5. `renderCanvasGroups` cria superfícies irmãs dos componentes no Canvas; os componentes permanecem no DOM original.
6. `canvas-interactions.js` move os membros descendentes como conjunto e atualiza as superfícies derivadas.
7. O salvamento ocorre pelo fluxo de layout/Actor, não por uma escrita de posição em cada frame do gesto.

## Divergências e riscos identificados

### 1. Grupos vazios são preservados, mas não possuem superfície visual

A hierarquia pura, `applyGroupLayouts` e a normalização atual aceitam grupos vazios. `_normalizeLayout` mantém essas definições na coleção persistida/normalizada, mas `renderCanvasGroups` não cria uma superfície quando não há descendentes visíveis. Portanto, o grupo pode continuar existindo como estrutura, mas ainda não é uma área visual selecionável no Canvas.

**Decisão pendente:** definir se grupos vazios devem aparecer como pastas apenas na árvore de camadas ou se algum `kind` poderá possuir quadro independente. Não inferir geometria fixa nem alterar layouts legados sem decisão explícita.

### 2. Propriedade duplicada de componente recebe diagnóstico, mas a normalização ainda aplica uma resolução determinística

`validateGroupHierarchy` registra a duplicidade antes da normalização de propriedade. Em seguida, `_normalizeLayout` mantém a primeira atribuição encontrada e remove referências repetidas ou inválidas da cópia normalizada. `buildGroupHierarchy` aplica a mesma regra de primeiro proprietário. Isso mantém a árvore coerente, mas não oferece ainda uma política de reparo persistente/assistida para conflitos legados.

**Pendente:** tornar os diagnósticos observáveis e decidir como apresentar conflitos sem apagar ou reassociar silenciosamente dados do usuário. A hierarquia tolerante deve continuar permitindo abrir layouts legados.

### 3. Geometria do grupo ainda é derivada dos descendentes

`renderCanvasGroups` e `syncGroupBounds` calculam os limites das superfícies a partir dos componentes descendentes visíveis. O grupo não possui quadro independente persistido; grupos sem membros não têm superfície geométrica.

Isso é coerente com o renderer estável atual, mas ainda não satisfaz o modelo futuro de container com geometria própria.

### 4. O movimento de grupo é movimento coletivo de componentes

`beginGroupMove` captura os retângulos dos membros descendentes e cria um gesto `group-move`. O modelo atual não move um wrapper/container DOM, porque não existe esse wrapper na versão estável.

### 5. Composição automática altera coordenadas dos membros

Os modos não livres posicionam membros diretos e subgrupos por meio de `layoutOrigin`, gap, padding, cabeçalho e alinhamento. Os componentes não são escalados pelo motor de composição. A normalização aplica o motor novamente, por isso idempotência deve continuar sendo um gate de teste.

### 6. Documentação tinha descrição vigente incorreta

A especificação principal ainda descrevia wrappers DOM da versão 1.0.0.231 como arquitetura atual. Essa implementação foi revertida no hotfix 1.0.0.232. A especificação e o histórico de auditoria foram corrigidos nesta fase para deixar a reversão explícita.

## Testes de caracterização adicionados

- Grupo vazio reconhecido pela hierarquia lógica e preservado pelo motor puro de composição.
- Comportamento atual de atribuição duplicada documentado como limitação temporária (primeiro proprietário vence); este teste deve ser substituído quando a validação explícita for implementada.
- Modos de composição não alteram largura/altura dos componentes e não mutam a entrada original.
- A suíte existente continua cobrindo ciclos, hierarquia profunda, idempotência e o contrato do renderer sem reparentagem.

## O que esta fase não comprova

- Não comprova comportamento visual/funcional no Foundry VTT real.
- Não comprova todos os caminhos de biblioteca, undo/redo ou persistência com Actors reais.
- Não implementa grupos vazios na interface.
- Não implementa propriedade independente, coordenadas locais, clipping ou containers DOM.
- Não declara a Fase 0 concluída antes da execução dos testes automatizados na branch.

## Validação inicial e correção documental adicional

A primeira execução dos workflows revelou uma falha anterior à mudança de grupos: o README ainda identificava a 1.0.0.231 como versão atual e descrevia os wrappers DOM experimentais, enquanto o manifesto canônico declara a 1.0.0.232. O teste de pacote já exigia correspondência entre README e manifesto. O README foi atualizado nesta branch para refletir a versão estável e a reversão. Nenhum arquivo de manifesto ou pacote foi alterado.

## Próximas etapas

Após as correções de interação, revisar a ordenação hierárquica e a persistência dos layouts após operações combinadas, incluindo movimentos de vários grupos e undo/redo. Em uma etapa própria, tornar os diagnósticos de propriedade duplicada observáveis e definir a apresentação dos grupos vazios. Manter o renderer 1.0.0.232 intacto até existir um protótipo DOM isolado e testável e homologado no Foundry VTT 14.360.

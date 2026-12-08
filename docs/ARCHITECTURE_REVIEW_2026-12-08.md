# Vistoria técnica e atualização estrutural — NEXUS

**Data:** 8 de dezembro de 2026  
**Base de código:** NEXUS 1.0.0.211, árvore funcional preservada da 1.0.0.185  
**Branch:** `refactor/nexus-system-wide-stabilization-185`  
**Base da branch:** `0713f2e1b500b9998e97cb308fc2ebdeb214d2ed` (continuação das correções do PR #210)

## 1. Objetivo e limites

Esta atualização amplia as correções de integridade do Canvas para áreas relacionadas à persistência, migração e registro de propriedades. O objetivo é preservar a experiência e os dados da linha 1.0.0.185, melhorando compatibilidade e previsibilidade sem substituir a ficha por uma arquitetura nova.

Os protótipos e notas enviados pelo usuário (incluindo referências 1.14.2 e V1.4) foram tratados como referências de interação e direção de produto. Eles não substituem a árvore 1.0.0.185 escolhida como base de implementação.

Não houve alteração direta em `main`. Não foi utilizado Playwright. Nenhuma validação foi apresentada como teste dentro de uma instância real do Foundry.

## 2. Áreas vistoriadas

- Canvas: seleção, movimento, redimensionamento, snapping, alinhamento, renderização e sincronização de superfícies.
- Grupos: hierarquia, composição, agrupamento, desagrupamento, exclusão, duplicação, reparenting e Biblioteca.
- Componentes: normalização de dimensões, persistência e geometria.
- Propriedades: registro canônico, resolução por caminho e identidade por ID.
- Migração: compatibilidade entre chaves antigas e canônicas de perícias.
- Inspector: atualização de valores de recursos e serialização de gravações.
- Biblioteca: snapshot de grupos e preservação de metadados de composição.
- Testes e pacote: contratos de integração, regressões e validação automatizada.

## 3. Correções implementadas

### 3.1 Geometria de componentes

**Problema:** a normalização do layout utilizava a mesma função de arredondamento da grade para dimensões. Isso convertia larguras e alturas em múltiplos de 10 px, mesmo quando o usuário redimensionava um componente para um valor preciso.

**Correção:** foi adicionada `normalizeNexusComponentPixelDimension()`. Largura e altura agora são normalizadas para pixels inteiros, enquanto a grade continua controlando somente o posicionamento.

**Compatibilidade:** dimensões existentes continuam válidas; valores ausentes ou inválidos recebem fallback seguro.

### 3.2 Geometria e redimensionamento de grupos

**Problema:** o redimensionamento da superfície estava desativado. O cálculo automático dos limites do grupo também sobrescrevia qualquer dimensão manual, e a interação não oferecia alças próprias acima dos componentes.

**Correção:**
- Novo módulo `group-geometry.js` concentra cálculo de limites, margens, restrições ao Canvas e invalidação de expansão manual.
- Grupos podem redimensionar a superfície pelas oito direções.
- Os componentes internos não são escalados nem têm suas coordenadas alteradas pelo redimensionamento da superfície.
- A expansão é armazenada em `surfaceInsets`, como margens inteiras em pixels relativas ao conteúdo.
- Ocultação e bloqueio são resolvidos pela hierarquia completa; um grupo ancestral oculto ou bloqueado afeta todos os descendentes. Reordenação e arraste pela árvore também respeitam bloqueios no grupo de origem, em seus descendentes e no destino.
- O movimento do grupo preserva suas margens.
- Alterar a geometria dos membros, a composição ou a hierarquia invalida as margens afetadas e devolve a superfície ao ajuste automático.
- Os limites são restringidos à área lógica do Canvas.
- O movimento considera também membros ocultos para não deslocá-los para fora do Canvas; os limites visuais continuam baseados apenas nos descendentes visíveis.
- O salvamento de Pilha/Grade calcula a origem a partir dos membros reais, corrigindo uma referência a coordenadas inexistentes que podia interromper a persistência.
- A Biblioteca preserva `surfaceInsets` ao criar snapshots de grupos, mas descarta `layoutOrigin`, que é uma coordenada absoluta do Canvas; ao inserir a composição, a origem automática é recalculada na nova posição.
- Reordenar grupos move a subárvore inteira sem separar descendentes e valida ciclos em qualquer direção.
- A mesclagem concorrente de layouts preserva reordenações e posições de novas entradas sem descartar alterações simultâneas em propriedades de outros itens.
- Cálculos de limites e camadas passaram a usar reduções iterativas em vez de espalhar coleções grandes como argumentos de `Math.min/Math.max`.

**Persistência:** a geometria manual é gravada ao concluir o gesto, não a cada quadro.

### 3.3 Renderização e interação de grupos

**Problema:** havia lógica concorrente de renderização de grupos no módulo de interações e no renderizador compartilhado.

**Correção:** o controlador de interações passou a reutilizar `renderCanvasGroups()`. Isso reduz divergência entre os estados visuais e o mapa de superfícies usado pelos gestos. O renderizador também respeita cores personalizadas, estado de seleção e membros relacionados.

### 3.4 Integridade dos gestos do Canvas

Foram corrigidos dois pontos de interação:
- O último evento de movimento pendente é processado antes de finalizar o gesto, evitando perder o deslocamento final quando o botão do mouse é solto antes do próximo quadro.
- O estado `nexusGestureActive` agora é ativado quando um gesto real começa, não em cliques de seleção que não iniciam arraste ou redimensionamento.

O redimensionamento de superfície não altera a ordem de camadas dos componentes.

### 3.5 Composição e hierarquia

A expansão manual da superfície é invalidada quando:
- Um componente pertencente ao grupo é movido ou redimensionado.
- Um componente é removido ou tem sua visibilidade alterada.
- Grupos são agrupados ou desagrupados.
- Um grupo ou componente é reparentado.
- Configurações de organização que alteram a geometria são modificadas.

O grupo movido preserva sua própria expansão; os grupos ancestrais voltam a ajustar seus limites quando o conteúdo interno muda.

### 3.6 Migração de perícias

**Problema:** a migração escolhia o registro canônico com `??`. Se o registro canônico existisse, mas estivesse vazio ou incompleto, os dados ainda presentes na chave antiga podiam ser descartados quando a chave antiga fosse removida.

**Correção:** a migração agora combina os registros. Campos canônicos definidos têm prioridade; campos ausentes são recuperados do registro legado. Valores escalares antigos também são convertidos para um registro compatível antes da normalização.

### 3.7 Registro de propriedades

**Problema:** o índice por ID era atualizado durante a mesclagem por caminho. Quando uma definição nativa ou personalizada substituía outra, o ID antigo podia continuar apontando para um objeto obsoleto.

**Correção:** o índice por ID é construído somente após a mesclagem final por caminho. IDs substituídos deixam de resolver para definições antigas.

### 3.8 Atualização imediata de recursos

**Problema:** o Inspector aguardava um debounce de 180 ms antes de encaminhar alterações válidas de valores atuais e máximos.

**Correção:** a atualização agora é iniciada no evento de entrada, sem atraso artificial. As gravações continuam serializadas por Actor, valores inválidos são ignorados, o alvo do componente é capturado no momento da edição e o histórico é registrado uma vez por sessão de foco.

## 4. Testes adicionados ou ampliados

- `tests/group-geometry.test.mjs`: cálculo de limites, margens, origem automática, restrição ao Canvas, invalidação de expansão e preservação no snapshot da Biblioteca.
- `tests/group-state.test.mjs`: propagação de ocultação e bloqueio por ancestrais.
- `tests/group-reorder.test.mjs`: reordenação de subárvores e prevenção de ciclos.
- `tests/layout-merge-order.test.mjs`: preservação de ordem e inserções durante gravações concorrentes.
- `tests/group-composition.test.mjs`: composição hierárquica, idempotência e preservação das dimensões dos componentes.
- `tests/property-registry-identity.test.mjs`: IDs canônicos após mesclagem e resolução de caminhos legados.
- `tests/migration-skill-merge.test.mjs`: preservação de dados antigos quando o registro canônico existe, mas está incompleto.
- `tests/component-grid.test.mjs`: separação entre snap de posicionamento e dimensões em pixels.
- `tests/validate-package.mjs`: contratos do renderizador compartilhado, gestos do Canvas e atualização imediata de recursos.

## 5. Riscos e trabalhos ainda não concluídos

A vistoria é ampla, mas não significa que toda a dívida técnica foi eliminada. Os seguintes pontos permanecem como trabalho separado:

1. **Modularização da ficha:** `actor-sheet-v1.0.0.js` e os listeners ainda concentram responsabilidades demais. A extração deve ocorrer por domínio e com testes de contrato, não em uma reescrita geral.
2. **Sistema de propriedades:** ainda existem escritas diretas em módulos de ficha. O registro e os serviços não são ainda o único caminho de leitura e gravação.
3. **CSS legado:** há grande volume de regras e `!important`. Uma limpeza ampla sem caracterização visual tem risco alto de regressão.
4. **Design System:** existem controles de aparência na ficha e no Design System. A consolidação da fonte de verdade visual precisa de decisão e migração planejada.
5. **Mídia:** carregamento sob demanda e renderização adaptativa existem, mas conversão e decodificação completa de formatos como AV1/JXL não foram comprovadas nesta vistoria.
6. **Logic Runtime:** a infraestrutura existe, mas os executores padrão, permissões e ciclo completo de automação precisam de validação específica.
7. **Documentos Item:** a integração de tipos Item e telas dedicadas merece auditoria independente.
8. **Responsividade:** a adaptação de componentes e layouts por breakpoint ainda precisa de uma especificação funcional e de testes próprios.

Esses pontos não foram alterados por tentativa ou especulação nesta etapa.

## 6. Validação

A validação automatizada do HEAD `f90696180ed0bf046c51bb89f4787692ddda8fbe` foi concluída com sucesso no GitHub Actions, execução [#48071572305](https://github.com/yottastrofficial-boop/Nexus/actions/runs/48071572305):

- Sintaxe: **98/98 arquivos aprovados**.
- Suíte: **93/93 arquivos de teste aprovados**.
- Inclui os testes de geometria/composição/estado/reordenação de grupos, desempenho com coleções grandes, mesclagem concorrente de layouts, migração de perícias, identidade do registro de propriedades e atualização imediata de recursos.

**Importante:** essa validação automatizada não substitui teste manual dentro de uma instância real do Foundry VTT. Nenhum teste de runtime no Foundry foi declarado nesta etapa.

## 7. Próxima etapa recomendada

Depois de confirmar a execução integral da suíte no HEAD final, a próxima etapa deve ser uma revisão de persistência e ciclo de vida da Biblioteca: salvar, duplicar, inserir, reabrir e atualizar componentes/grupos entre layouts, verificando IDs, referências, overrides e conflitos de gravação. Em seguida, auditar a integração com as APIs públicas do Foundry V14 e a separação entre Design System e aparência da ficha.

# Auditoria de qualidade visual — NEXUS

Data de início: 17/12/2026  
Base de trabalho: `ui/editor-panels-rebuild` em `c078343ee6c4fac6dbedcea0f15bb17351f07ef8`  
Branch desta auditoria: `ui/visual-quality-audit-2026-12-17`

## Objetivo

Reduzir padrões visuais artificiais, genéricos e excessivamente decorativos sem uniformizar módulos que possuem funções diferentes. A qualidade deve ser avaliada no código, na hierarquia visual e na interface efetivamente renderizada no Foundry VTT 14.360.

## Critérios

- Remover contêineres e cartões sem função semântica; manter superfícies quando ajudam a agrupar conteúdo ou indicar uma área interativa.
- Evitar que regras globais imponham a mesma geometria a botões, abas, linhas de árvore, campos especializados e controles nativos.
- Usar tipografia legível e hierarquia consistente, sem aumentar indiscriminadamente texto de miniaturas ou prévias em escala.
- Preferir correção na regra proprietária do componente a novos overrides de compensação.
- Preservar contratos DOM, listeners, persistência, acessibilidade, navegação por teclado e compatibilidade com o Foundry.
- Não marcar validação visual como concluída sem inspeção no Foundry real.

## Estado por superfície

| Superfície | Estado nesta branch | Próxima validação |
|---|---|---|
| Compositor do chat | Refinamento CSS implementado; removida a apresentação como cartão independente e simplificadas as linhas da fila | Testar inserção, envio, fila, drag-and-drop, foco e estados no Foundry |
| Mensagens e referências do chat | Não alterado | Inspecionar cartões de recursos, mídia, links e mensagens longas |
| Menus e painéis do Editor | Trabalho existente preservado; não reconstruído nesta branch | Reconciliar alterações locais do Claude e validar os sete painéis |
| Biblioteca | Não alterada | Capturas de referência, cascata final, filtros, navegação, Inspector, menus e rodapé |
| Temas do Foundry | Não alterados | Testar todos os temas, contraste, ícones, fontes e isolamento de módulos externos |
| Fichas de atores | Não alteradas | Auditar hierarquia, densidade, propriedades, componentes e estados |
| Registros e demais janelas | Não alterados | Inventariar e auditar cada superfície |

## Alterações desta branch

1. `styles/nexus-v1.0.0.css`: compositor do chat integrado visualmente ao fluxo nativo; removidos fundo, borda externa completa e cartões individuais na fila; preservados drop target, controles, estados e foco visível.
2. `tests/chat-composer-visual-contract.test.mjs`: contrato para impedir o retorno da hierarquia excessivamente encaixotada e proteger foco/estados.

## Limitações da validação atual

A inspeção estática confirma que os seletores e propriedades esperados estão presentes. A suíte Node do repositório ainda precisa ser executada em ambiente com o checkout completo. A inspeção visual e funcional no Foundry VTT 14.360 permanece pendente.

Não houve alteração em `system.json`, versão, manifesto, release ou branch `main`.

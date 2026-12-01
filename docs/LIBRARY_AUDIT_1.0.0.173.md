# Auditoria crítica da Biblioteca — candidata 1.0.0.173

**Status:** revisão em andamento; não aprovada para merge/publicação.  
**Referência:** PR #151, branch `fix/library-full-rework-20261201`.  
**Base estável:** 1.0.0.172.  
**Foundry alvo:** V14.360.

Este documento separa correções já aplicadas, bloqueios comprovados e itens que ainda exigem validação real. Não equivale a uma aprovação funcional.

## Correções aplicadas nesta revisão

1. **Grid aninhado incorreto.** O painel de coleção era filho do corpo da Biblioteca, mas recebia `grid-row: 5` como se fosse filho do shell externo; o footer recebia linha 6 apesar de estar dentro do corpo. O corpo agora ocupa a linha 5 do shell; a árvore e o painel de conteúdo ficam na linha interna 1; o footer atravessa as três colunas na linha interna 2.
2. **Abas invisíveis.** Uma regra ampla escondia as abas de qualquer shell. A regra foi limitada à estrutura não standalone e as abas standalone foram explicitamente restauradas.
3. **Teste apontava para a folha errada.** `library-layout-rework-contract.test.mjs` lia `nexus-design-system.css`, embora o layout da Biblioteca esteja em `nexus-universal-library.css`. O teste agora verifica a folha correta e as regras finais autoritativas, não apenas seletores antigos.
4. **Cancelamento de arraste podia destacar aba.** O evento `dragend` trata (0,0) + `dropEffect: none` como cancelamento, não como intenção de destacar.
5. **Documentação de validação desatualizada.** Removidas afirmações de que 70/70 e o pacote aprovavam o HEAD atual. Esse resultado era de commit anterior; os commits atuais ainda precisam de CI/teste/pacote.

## Bloqueios funcionais comprovados

### P0 — Importação "Copy" não copia

Em `scripts/core/foundry-library-transfer.js`:

- `readFoundrySource()` valida `copy` e `reference`, mas sobrescreve o modo solicitado com `reference`.
- `commitFoundryLibraryImport()` resolve o documento de origem e sempre cria um atalho UUID.
- O resultado reporta `mode: "reference"`.

Portanto, a interface atual diz corretamente que cria vínculos, mas a funcionalidade **Copy** prevista no plano não existe. Isso diverge da solicitação do usuário de importar conteúdo real, não somente atalhos, e do contrato em `docs/LIBRARY_IMPORT_AND_COMPOSITIONS_PLAN.md` (cópia independente em compêndio gerenciado, referência UUID separada).

**Não resolver com uma mudança superficial de string.** É necessário implementar destino persistente gerenciado, permissões GM, preservação dos dados/embedded documents, política de duplicados, rollback/relatório de falhas e testes no Foundry. Até isso existir, Copy deve continuar explicitamente bloqueado em vez de simular sucesso.

### P0 — Verificação automatizada insuficiente

- Os testes de layout anteriores não verificavam a folha de estilos efetivamente usada.
- Testes de contrato por regex não comprovam layout renderizado, drag/drop, janelas destacadas, permissões, persistência ou importação.
- O HEAD atual não tem workflow runs nem status de CI reportados pelo GitHub neste momento.
- Nenhum teste funcional foi realizado dentro do Foundry VTT 14.360.

### P1 — Coesão e manutenção

- `scripts/library/library-application.js` concentra centenas de handlers, importação, drag/drop, abas, menu contextual, operações de pasta, clipboard e renderização em uma aplicação monolítica.
- `styles/nexus-universal-library.css` contém várias gerações de regras e overrides acumulados; o erro de Grid foi favorecido por regras contraditórias e uma folha de estilos extensa.
- `scripts/library/catalog-explorer.js` também concentra catálogo, filtros, seleção, renderização, preview e ações.

Uma refatoração segura deve extrair módulos por responsabilidade (layout/controller, tabs, transfer, context menu, clipboard/folders, import/export) e consolidar CSS em uma única seção de layout. Não mover tudo de uma vez sem testes de regressão.

## Requisitos anteriores a revalidar no Foundry

- Menu contextual completo e sem ações duplicadas.
- Footer de operação atravessando árvore, catálogo e Inspector; ações Salvar/Cancelar com hierarquia e ordem corretas; sem criar pasta/resumo indevidos.
- Abas agrupáveis, destacáveis por botão/arraste e janelas independentes; transferência entre janelas.
- Árvore de pastas, mover recursos, Grid/Lista e Inspector/preview na posição correta.
- Seleção sem highlight elíptico, sem confirmações redundantes e com preview de arraste/colocação correto.
- Barra de recurso padrão 100 × 20, sem fração numérica no Canvas.
- Importação/exportação real de conteúdo, preservando documentos nativos e relações; atalhos devem ser uma modalidade distinta.

## Propostas não devem ser confundidas com requisitos aprovados

O documento `Ideias Para Biblioteca.txt` também contém propostas (por exemplo, inserção rápida, prévia interativa avançada, histórico, desfazer/refazer e recuperação de sessão). Elas precisam de decisão de escopo; não devem ser declaradas concluídas só porque existe uma prévia estática ou uma ação similar.

## Gate de release

A candidata só pode ser considerada pronta após:
1. Implementação do Copy real e distinção explícita Copy/Reference.
2. Refatoração das responsabilidades de alto risco e consolidação do layout CSS.
3. CI e pacote executados no HEAD final.
4. Teste manual em Foundry V14.360: árvore, Grid/Lista, Inspector, footer, tabs/detach, drag/drop entre janelas, mover recursos, importação Copy/Reference, duplicados, permissões e persistência.
5. Confirmação do usuário antes de merge/publicação; o manifesto estável permanece 1.0.0.172 até essa confirmação.

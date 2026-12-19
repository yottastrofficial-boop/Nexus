# NEXUS — Revisão funcional da Biblioteca (2026-12-18)

Branch `ui/slop-cleanup-1.0.0.260`. Sem alteração de `main`, versão, manifestos, release ou PR. `nexus-library-final-overrides.css` intacto. **Nada aqui foi validado no Foundry 14.360; não há navegador, jsdom nem DOM de teste para o explorer neste ambiente.** "Funcional" abaixo significa: lido no código e coberto por teste de lógica, não observado em uso.

## 1. Inventário
**Janela e shell** — `scripts/library/library-application.js` (2897 linhas; `createLibraryApplicationClass` é um único fechamento de ~2750 linhas), `templates/library/library.hbs`, abas (`library-tab-manager.js`), navegação/histórico (`library-navigation-controller.js`, `library-breadcrumb-layout.js`), árvore (`explorer-tree-renderer.js`), backup (`library-backup-service.js`).
**Catálogo/Explorer** — `catalog-explorer.js` (2431 linhas; `createLibraryCatalogExplorer` é um fechamento de ~1200 linhas): grade/lista, cards, inspetor, seleção, favoritos/recentes, coleções, pastas, previews por tipo.
**Prévias** — `preview-renderer.js`, `theme-inspector.js`, `flow-graph-layout.js`, `logic-editors.js` (editor de lógica/fluxo).
**Serviços de dados (core, 25+ módulos `library-*`)** — store (`library-store`), preferências (`library-preferences`), provedores (`library-nexus-provider`, `library-foundry-provider`), registro de recursos e módulos, busca (`library-search-query`), importação/transferência Foundry, compartilhamento, composições, cache, mídia.
**Controles do template**: Novo (pasta, asset, importar pasta/compêndio, atalho, layout, componente, composição), busca com sintaxe `type:/source:/folder:/tag:/name:`, recortar/copiar/colar/renomear/excluir, atualizar, ordenação (12 critérios), grade/lista, histórico voltar/avançar/subir, breadcrumbs, abas.
**CSS**: v1 (legado), `nexus-universal-library.css`, `nexus-design-system.css`, `nexus-floating-panels.css`, `final-overrides` (fora de escopo).
**Documentos**: `LIBRARY_ARCHITECTURE.md`, `LIBRARY_EXPLORER_SPEC.md`, `LIBRARY_MODULE_CONTRACT.md`, `NEXUS_LIBRARY_PHASE_2_AUDIT_2026-12-17.md`, `FOUNDRY_VALIDATION_1.0.0.260.md` (cenário LIB-01..).

## 2. Verificações estáticas feitas (reprodutíveis)
- Dos 78 atributos `data-*` emitidos por template/renderizadores da Biblioteca, **77 têm consumidor** (seletor JS, `dataset` ou CSS). Os 7 valores de `data-library-new-action` e os 5 de `data-library-command` têm tratamento no JS. **Não há botão do template sem ação.**
- Inerte: `data-library-list-heading="Biblioteca"` (nenhum consumidor JS/CSS).
- `catch {}` vazios: 5 em `library-application.js`, 2 em `catalog-explorer.js`, 1 em `library-tab-manager.js`. Revisados: são detecção de recurso (`setPointerCapture`, `structuredClone`, fontes) e `JSON.parse` de payload de arrasto; **não escondem falha de persistência**.
- Persistência (favoritos, recentes, pasta, coleções) falha com aviso ao usuário em todos os fluxos lidos.
- Módulos `library-*` sem teste que os importe: `library-foundry-provider.js`, `library-resource-order.js`.
- **Nenhum teste monta o DOM do explorer** (`createLibraryCatalogExplorer`) nem o shell da janela: o comportamento de cliques, seleção, teclado e re-render só tem cobertura nas funções puras extraídas. É a maior lacuna de contrato.
- CSS da Biblioteca não tem regras específicas de Steam/Linux/Medieval (a identidade vem de tokens do Design System); estados no CSS universal: hover 72, `:focus-visible` 25, desabilitado 16, selecionado 15.

## 3. Achados
| # | Gravidade | Achado | Causa | Estado |
|---|---|---|---|---|
| F-1 | Média | Remover um favorito pelo **inspetor** não o tirava da lista na visão "Favoritos" (o botão do card re-renderizava; o do inspetor só atualizava ícones). | Três cópias da lógica de alternar favorito com comportamentos diferentes. | **Corrigido** |
| F-2 | Baixa | Limites de favoritos (500) e recentes (30) duplicados como literais no explorer, fora de `library-preferences`; `toggleLibraryFavorite`/`recordLibraryRecent` só eram usados por testes. | Lógica reimplementada na UI. | **Corrigido** (helpers únicos) |
| F-3 | Baixa | Texto incorreto: "Nenhuma conjunto criada." | Erro de concordância. | **Corrigido** ("Nenhum conjunto criado.") |
| F-4 | Baixa | Esqueleto de arrasto por ponteiro (move/finish/captura) copiado nos dois redimensionadores (colunas da lista e painéis), com `finish` podendo rodar mais de uma vez. | Duplicação. | **Corrigido** (`pointer-drag.js`, finalização idempotente) |
| F-5 | Baixa | `data-library-list-heading` sem consumidor. | Legado. | Aberto (remoção trivial, aguardando confirmar que nenhum tema externo usa) |
| F-6 | Alta (manutenção) | Dois fechamentos gigantes (≈2750 e ≈1200 linhas) concentram estado, DOM e eventos; sem testes de DOM. Qualquer refatoração é arriscada sem homologação. | Crescimento incremental. | Aberto; exige harness de DOM ou validação no Foundry antes de dividir |
| F-7 | Média | Sem cobertura: `library-foundry-provider`, `library-resource-order`. | — | Aberto |
| F-8 | Média | Biblioteca e Comportamento têm larguras distintas (1120px × 900px) e o teste antigo afirmava que eram iguais (já corrigido na auditoria de `!important`). Confirmar a intenção. | Decisão não documentada. | Aberto (decisão do dono) |

## 4. Correções implementadas
Grupo A (F-1..F-3): `toggleLibraryFavoriteKey` e `pushLibraryRecentKey` em `library-preferences.js` (puras, sem mutar); o explorer as usa nos três pontos; `toggleLibraryFavorite`/`recordLibraryRecent` passam a delegar a elas; remover favorito no inspetor em "Favoritos" re-renderiza a lista.
Grupo B (F-4): `scripts/library/pointer-drag.js` substitui os dois blocos duplicados em `library-application.js`.
**Testes**: `library-preferences.test.mjs` (+3), `library-catalog-explorer.test.mjs` (+1 contrato: sem limites duplicados, helper usado, refresh em Favoritos), novo `library-pointer-drag.test.mjs` (4 casos: captura, término único, cancelamento/perda de captura, falha de captura), `library-ui-contract.test.mjs` ajustado (o contrato agora aponta ao helper onde a captura vive; não foi removido). `node tests/run-all.mjs`: 155/155; `validate-package`: rc=0.
**Limitações**: o re-render de F-1 e a troca do arrasto (F-4) são comportamento de DOM **não exercitado**; precisam de verificação no Foundry.

## 5. Revisão visual integrada (Etapa 3)
**Não realizada**: depende de capturas no Foundry (tema padrão, Steam, Linux, Medieval) e navegador não está autorizado. Só há a verificação estática acima. Roteiro de captura: grade/lista, card selecionado/hover/foco/desabilitado, inspetor por tipo, composições, menu Novo, estados vazios, larguras mínima/padrão/máxima, em 4 temas.

## 6. Pendências e próximos passos
1. Homologar no Foundry: F-1 (Favoritos), arrasto de colunas e painéis, janela estreita.
2. Decidir F-8 e F-5.
3. Criar harness mínimo de DOM para o explorer (sem dependência de rede) **antes** de dividir `createLibraryCatalogExplorer`/`createLibraryApplicationClass`.
4. Testes para `library-foundry-provider` e `library-resource-order`.
5. Próxima interface: **Editor** — mapear painéis (`NexusPanelWindow`, inspetor, color-picker), o mesmo inventário estático, e usar o resultado de consolidação do `nexus-color-picker` da auditoria anterior.

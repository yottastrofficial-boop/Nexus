# NEXUS — Consolidação da Biblioteca e remoção de AI slop (2026-12-19)

Branch de trabalho `ui/slop-cleanup-1.0.0.260`. Sem acesso ao Foundry VTT 14.360: **nada aqui foi validado visualmente nem no Foundry**. Testes automatizados não substituem a homologação.

## 1. Estado inicial
- Branch no commit `fa79786`, árvore limpa, remoto igual ao local; `main` em `31586ef` (a mesma base da branch, sem divergência): a branch estava 14 commits à frente e a `main` não tinha commits novos.
- `manifest.json` (estável) e `system.json` em 1.0.0.260; a release `v1.0.0.260` **está publicada** (2026-12-17, `[release]` por autorização explícita, homologação manual pendente).
- Divergência encontrada: README, CHANGELOG, `FOUNDRY_VALIDATION_1.0.0.260.md` e `RELEASE_STABILITY_POLICY.md` ainda diziam que a estável era a 1.0.0.258 e que a 260 não fora publicada. Os testes de consistência passavam porque só verificavam a presença do número.
- Fluxo de release: o workflow só publica release na `main` quando o commit contém o marcador `[release]`; nenhum commit desta rodada o contém.

## 2. Arquivos e módulos analisados
`scripts/library/*` (application, explorer, tab manager, backup, navegação, redimensionadores, arrasto), `scripts/core/library-*`, `scripts/core/context-menu.js`, `styles/*.css` (exceto edição de `nexus-library-final-overrides.css`), `tests/*`, documentação de release. Busca sistemática de exports sem uso, regras CSS exatamente duplicadas e testes que apenas leem o texto do código.

## 3–5. Problemas, correções e código redundante removido
| Problema | Alteração realizada | Evidência | Resultado |
|---|---|---|---|
| Copiar pasta para dentro da própria hierarquia dava erro enganoso | Guarda explícita em `duplicateLibraryFolderTree` | Teste unitário + teste de janela; falha sem a correção | Concluído e validado (automatizado) |
| Colar com a pasta de origem já excluída travava o Colar | Clipboard limpo + aviso claro | Teste de janela; falha sem a correção | Concluído e validado (automatizado) |
| Lote de recursos podia deixar cópias órfãs | Atalhos/referências validados antes de duplicar | Teste de janela; falha sem a correção | Concluído e validado (automatizado). Falha do provedor no meio do lote ainda pode deixar cópias já criadas (sem API transacional) |
| Barra de abas duplicada no cabeçalho nativo | Remove barras obsoletas antes de mover a nova | Teste com cabeçalho; falha sem a correção | Implementado e testado no harness; o cenário real depende do Foundry |
| `void render()` de filtros/busca sem tratamento de erro | `renderSafely` avisa o usuário | Teste com falha interna; falha sem a correção | Concluído e validado (automatizado) |
| Excluir pasta padrão apagava a referência de abas para subpastas do usuário que sobreviviam; duas rotas duplicadas de exclusão | Rota única `deleteFolderWithConfirmation`, removidos = diferença real | Teste de janela; falha sem a correção | Concluído e validado (automatizado) |
| Importar código sem `DialogV2.input` falhava em silêncio; exportar sem `signal` | Aviso de erro; listener preso ao `signal` | 2 testes de janela | Concluído e validado (automatizado) |
| Código morto: `getLibraryMenuFocusIndex` (wrapper), `retainVisibleLibrarySelection` (regra duplicada do `selection.retainVisible`), `writeNexusLibraryStore`, `getLibraryFolderOptions` | Removidos; testes redirecionados ao comportamento vivo | Cobertura equivalente já existente (`context-menu`, `explorer-selection-model`, `getLibraryFolderIdByPath`) | Concluído |
| 11 regras CSS exatamente duplicadas (`universal-library`, `v1`) | Removida a cópia anterior de cada par (mesmo contexto/@media); cascata inalterada | Detector com contexto de `@media`; suíte | Concluído (sem validação visual) |
| 2 testes de menu apenas liam o texto do código | Substituídos por testes de comportamento (separador acessível; menu no documento da janela destacada) | Mutação do código faz o teste falhar | Concluído |
| Documentação contradizia o estado real (258 × 260 publicada) | README, CHANGELOG, ROADMAP, PROJECT_OVERVIEW, validação e política corrigidos | Revisão manual + `docs-consistency` | Concluído |
Trabalho das rodadas anteriores nesta branch (já commitado): CSS morto e decorações sobrepostas removidos, `!important` 4746 → 3782 (hoje 3784 ocorrências no total incluindo comentários/strings), tipografia, favoritos/recentes com regra única, `pointer-drag`, redimensionadores, harness de DOM e cobertura funcional.

## 6–8. Refatorações, melhorias funcionais e arquiteturais
- Exclusão de pasta consolidada (duas implementações → uma), eliminando divergência de comportamento.
- Sem abstração nova além disso; sem divisão dos arquivos grandes (`library-application.js` ~2800 linhas, `catalog-explorer.js` ~2400): sem benefício demonstrado nesta rodada.
- Reavaliação crítica das correções anteriores: as cinco foram confirmadas lendo o código e invertendo a correção (o teste falha sem ela). A de lotes ficou parcial para falhas de provedor (ver acima).

## Avaliado e mantido (não é slop)
`toggleLibraryFavorite`/`recordLibraryRecent` (finos, mas API pública com muitos testes), `duplicateLibraryComposition` (modelo puro sem chamador, mantido por segurança), `catches` vazios de parsing, validações de backup. CSS: `!important` restantes foram auditados em 2026-12-18; nenhuma outra duplicidade exata.

## 9. Testes (o que cada grupo verifica)
- Suíte completa `node tests/run-all.mjs` e `node tests/validate-package.mjs`: resultado final na seção 13.
- Código real com DOM mínimo: `library-window-flows-dom` (24: pastas, menus, abas, backup, colar, exclusão, cabeçalho, download), `context-menu-dom` (12), `library-window-dom` (7), `library-explorer-dom` (12), `library-resizers-dom` (9), `library-pointer-drag` (4), `mini-dom` (6).
- Serviços reais: `library-backup-integrity` (5), `library-preferences`, `library-sheet-save`, `library-catalog-explorer`.
- Contratos de texto/CSS permanecem em vários arquivos (`library-ui-contract` etc.); verificam implementação, não comportamento visual.
- Limites do harness: sem layout/CSS reais, sem `dataTransfer`/arraste nativo, sem foco real, sem `<details>` nativo; `Blob`/download simulados.

## 10. Testes pendentes (dependem do Foundry 14.360)
Arrastar abas e destacar janelas; download e abertura real do JSON; Ctrl+X/C/V; Menu e Shift+F10 com foco real; posicionamento de menus nas bordas; quatro temas; estados normal/hover/foco/selecionado/desabilitado; redimensionamento e responsividade; navegação por teclado. Roteiro em `NEXUS_LIBRARY_FUNCTIONAL_REVIEW_2026-12-18.md` §7C.

## 14. Manifest e versão
Convenção do projeto: `system.json` avança para a build em preparação; `manifest.json` (estável) só muda após homologação, publicação e confirmação do asset. Foi feito: `system.json` 1.0.0.260 → **1.0.0.261** (versão e URL do pacote), CHANGELOG com entrada 261, README/ROADMAP/overview atualizados. `manifest.json` permanece em 1.0.0.260 (publicada). Sem tag e sem release 1.0.0.261.

## 15. Limitações conhecidas
Sem homologação no Foundry; conflito C-1 do chat (fundo do `#chat-log .message-content`) aguarda decisão; cópia/colagem de recursos não é transacional com o provedor; referências de recursos recortados e depois excluídos podem deixar atribuições órfãs em preferências (sem efeito visível); arquivos grandes continuam grandes.

## 16. Próximas ações
1. Homologar a 1.0.0.261 no Foundry 14.360 com o roteiro. 2. Decidir o conflito C-1. 3. Só então publicar (`[release]`) e avançar `manifest.json`. 4. Iniciar a revisão do Editor.

## 11–13. Commits, branch, `main` e resultados finais
- **Commits desta rodada:** `fa79786` (integração final), `4568387` (consolidação, `system.json` 1.0.0.261). Total na branch: 15 commits à frente da `main` (`376a5c3` … `4568387`), sem commits de terceiros no intervalo.
- **Verificação antes da integração:** suíte completa 164/164 arquivos; `validate-package` rc=0; `package-version-contract` e `docs-consistency` aprovados; `nexus-library-final-overrides.css` e `manifest.json` idênticos à `main`; diff revisado (59 arquivos, nenhum arquivo estranho, nenhuma exclusão de arquivo).
- **Branch `ui/slop-cleanup-1.0.0.260`:** publicada no remoto; estava em `69023db` no momento da integração.
- **`main`: integrada em 2026-12-20, por fast-forward do commit `69023db`** (de `31586ef`), sem force push e sem reescrever o histórico. Hash final da `main`: `69023db75f6bb42b6961491dc5bc5702e93df85a`, idêntico na `main` local e na remota (sincronizadas).
- **Validação na `main` após a integração:** suíte 164/164 arquivos e `validate-package` rc=0.
- **Tag/release:** nenhuma tag ou release foi criada (nem a 1.0.0.261). Nenhum commit contém o marcador `[release]`. `system.json` em 1.0.0.261 e `manifest.json` em 1.0.0.260.
- **Pendências:** a homologação visual e funcional no Foundry VTT 14.360 continua pendente (a Biblioteca não está homologada) e o conflito C-1 do chat continua aguardando decisão e validação visual.
- Este commit é apenas documental e atualiza esta seção; o hash final da `main` após ele é informado na mensagem de entrega.

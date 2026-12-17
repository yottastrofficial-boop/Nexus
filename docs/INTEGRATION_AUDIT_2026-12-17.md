# Auditoria de integração e plano de atualização — 17/12/2026

## Checkpoint de referência

- Repositório: yottastrofficial-boop/Nexus.
- Base auditada inicialmente: main em 77875cea4af38602c132df15a44a98f0912c7316.
- Main após PRs #312 e #311: 9674e247af961098cc19611a1ac825ddb1c05c74.
- Main após PR #313: 0a3ec0ae45df5ac4d62f2102c04dc3ce232c2d0c.
- `system.json` na main: 1.0.0.260; `manifest.json`: 1.0.0.258.
- Manifesto de instalação estável: 1.0.0.258, apontando para v1.0.0.258/nexus.zip.
- Foundry alvo: V14 build 360.
- Nenhuma validação manual dentro do Foundry foi executada nesta auditoria.

A main e o manifesto cumprem papéis diferentes durante a preparação: system.json descreve a build em desenvolvimento; manifest.json deve continuar descrevendo exclusivamente a release estável publicada. O manifesto da main havia sido avançado indevidamente para 1.0.0.259; esta branch o restaura a partir do manifesto versionado em v1.0.0.259, que mantém a distribuição em 1.0.0.258. O manifesto restaurado lista somente os quatro CSS incluídos na release estável, sem expor arquivos exclusivos da candidata.

## Resultado da auditoria das PRs abertas

| PR | Situação observada | Decisão de integração |
|---|---|---|
| [#311](https://github.com/yottastrofficial-boop/Nexus/pull/311) — migração de perícias legadas | 2 arquivos; correção isolada; CI Validate NEXUS e Validate and Release aprovadas; marcada pronta e integrada por squash no commit `9674e247af961098cc19611a1ac825ddb1c05c74`. | **Integrada.** Preserva campos legados ausentes no registro canônico, mantém precedência canônica e adiciona teste de regressão. Homologação com Actors descartáveis ainda pendente. |
| [#215](https://github.com/yottastrofficial-boop/Nexus/pull/215) — cache e registro de módulos | Depende de #214; cadeia baseada em commits antigos. A main já possui validação contra IDs duplicados no registro e cache de promessas em library-resource-cache.js. | Não integrar. O comportamento relevante já existe em implementação posterior. |
| [#214](https://github.com/yottastrofficial-boop/Nexus/pull/214) — controlador de navegação | Depende de #213. A main já contém library-navigation-controller.js e seus testes, em versão posterior. | Não integrar. Extração já está representada na main. |
| [#213](https://github.com/yottastrofficial-boop/Nexus/pull/213) — provedores da Biblioteca | Base antiga; a main já separa library-foundry-provider.js, library-nexus-provider.js e library-resource-registry.js. | Não integrar. Arquitetura equivalente e mais evoluída já está presente. |
| [#212](https://github.com/yottastrofficial-boop/Nexus/pull/212) — lifecycle da Biblioteca | Testes sobre uma base antiga; main já contém testes atuais de aplicação, catálogo e navegação. | Não integrar em bloco. Recuperar somente cenário de regressão comprovadamente ausente. |
| [#211](https://github.com/yottastrofficial-boop/Nexus/pull/211) — estabilização estrutural | Baseia-se em branch intermediária, não em main; altera 25 arquivos e inclui redimensionamento manual de grupos, incompatível com a decisão atual do Canvas. | Não integrar. A correção de migração que ainda faltava foi extraída seletivamente para #311; restante precisa ser tratado como histórico/superado. |
| [#209](https://github.com/yottastrofficial-boop/Nexus/pull/209) — recuperação ampla da ficha | 55 arquivos, 67 commits à frente e 1182 atrás da main no comparativo atual; mistura serviços, UI e testes de uma geração anterior. | Não integrar em bloco. A main já tem contratos de leitura/gravação separados, ciclo de renderização e painéis atuais. Recuperar somente defeitos específicos reproduzidos. |
| [#193](https://github.com/yottastrofficial-boop/Nexus/pull/193) — remoção de menus/Inspector | Mudança ampla de 65 arquivos; propõe remover arquitetura de painéis e caminhos de edição. | Não integrar. Conflita com a arquitetura de painéis independentes preservada na main. |
| [#190](https://github.com/yottastrofficial-boop/Nexus/pull/190) — redimensionamento de grupos | Reintroduz oito alças de redimensionamento. | Não integrar. Contraria a decisão consolidada: grupos são selecionáveis/movíveis, mas não oferecem alças de resize. |
| [#187](https://github.com/yottastrofficial-boop/Nexus/pull/187) — remoção de menus embutidos | Remove caminhos e estruturas de painéis existentes na arquitetura atual. | Não integrar. Proposta incompatível/superada. |
| [#185](https://github.com/yottastrofficial-boop/Nexus/pull/185) — renderer de grupos | Base antiga; consolidação de renderização já chegou à main por recuperação seletiva e evolução posterior. | Não integrar. Não reabrir a implementação histórica. |
| [#156](https://github.com/yottastrofficial-boop/Nexus/pull/156) — chat e expressões | Os módulos nexus-chat-service.js, nexus-expression-engine.js e foundry-audio-adapter.js existem na main. | Não integrar novamente. Validar o comportamento atual em uma etapa própria de Chat. |
| [#155](https://github.com/yottastrofficial-boop/Nexus/pull/155) — refinamentos do Explorer | Proposta histórica substituída pela recuperação seletiva da #310 e por alterações posteriores. | Não integrar a branch antiga. Consultar a implementação já integrada na main. |
| [#144](https://github.com/yottastrofficial-boop/Nexus/pull/144) — transferência tipada | Baseada na linha antiga da Biblioteca. | Não integrar em bloco; conferir apenas lacunas funcionais específicas contra os contratos atuais. |
| [#143](https://github.com/yottastrofficial-boop/Nexus/pull/143) — importação pela sidebar | Depende de #142, também baseada em código antigo. | Não integrar a cadeia. Verificar somente se algum fluxo de transferência ainda estiver ausente na implementação atual. |
| [#142](https://github.com/yottastrofficial-boop/Nexus/pull/142) — cartões e documentos Foundry | Base antiga; recursos de cartão universal e bridge de documentos já têm implementação atual na main. | Não integrar em bloco. |
| [#141](https://github.com/yottastrofficial-boop/Nexus/pull/141) — módulos e transferência | Base antiga; sobrepõe partes do registro e da Biblioteca atual. | Não integrar em bloco. |
| [#140](https://github.com/yottastrofficial-boop/Nexus/pull/140) — providers e drag-and-drop | Base antiga e sobreposição com providers e interações atuais. | Não integrar em bloco. |
| [#139](https://github.com/yottastrofficial-boop/Nexus/pull/139) — cards extensíveis | Base antiga; registro de módulos e contratos já evoluíram na main. | Não integrar em bloco. |
| [#137](https://github.com/yottastrofficial-boop/Nexus/pull/137) — base modular de cards | Base antiga; ampla sobreposição com a Biblioteca atual. | Não integrar em bloco. |
| [#124](https://github.com/yottastrofficial-boop/Nexus/pull/124) — pesquisa estruturada | Base antiga; o motor e os testes de busca já estão na linha atual. | Não integrar em bloco. |

### Integrações já concluídas relevantes

- PR #310: recuperação seletiva derivada do histórico da #155, integrada à main por squash; não reintroduzir a branch histórica.
- PRs #301 e #302: consolidação da ficha e dos serviços, registradas no changelog da linha atual.
- PR #307: correções de layout e interação da Biblioteca que formam a candidata 1.0.0.259.
- A main atual já contém módulos e testes de navegação, providers, cache de recursos, registro de módulos, chat e expressões. A existência de uma PR antiga com o mesmo objetivo não é evidência de que o código esteja faltando.

## Plano de execução atualizado

### Etapa A — segurança de distribuição

- [x] Confirmar a build de desenvolvimento 1.0.0.260 em `system.json` após a PR #313.
- [x] Confirmar que a release estável publicada continua sendo 1.0.0.258.
- [x] Restaurar manifest.json para a descrição exata da distribuição 1.0.0.258, incluindo versão, URL de download e lista de CSS correspondente.
- [x] Revisar e integrar a PR #312 por squash; CI aprovada.
- [x] Após merge, verificar `manifest.json` 1.0.0.258 e `system.json` de desenvolvimento sem misturar os canais.
- [x] Confirmar que a URL do manifesto continua apontando para o pacote estável v1.0.0.258 e mantém somente os CSS daquela release.

### Etapa B — correção de migração

- [x] Isolar a perda de campos quando um registro canônico parcial oculta campos ainda existentes na chave legada.
- [x] Criar teste cobrindo precedência canônica, recuperação de descrição/proficiência, valor escalar, fórmula e remoção das chaves antigas.
- [x] Confirmar CI aprovada na cabeça da PR #311; release não publicada.
- [x] Revisar a #311, marcar pronta e integrar por squash; CI da PR aprovada.
- [ ] Testar a migração com Actors descartáveis no Foundry, preservando backup e confirmando que nenhuma propriedade não relacionada é alterada.

### Etapa C — estabilização funcional da ficha e do Canvas

- [ ] Executar a matriz de testes da ficha: abrir/fechar repetidamente, renderizações concorrentes, hooks, listeners, foco e painéis independentes.
- [ ] Testar edição e persistência de componentes, propriedades, aliases e recursos.
- [ ] Testar Canvas em modo de jogo e edição: seleção, movimento, cancelamento, hierarquia, grupos, clipboard e histórico.
- [ ] Confirmar ausência de resize handles de grupos; testar resize individual de componentes.
- [ ] Testar janelas múltiplas, viewport estreita, scroll, rolagem interna e limpeza no fechamento.
- [ ] Registrar evidências e defeitos reproduzíveis; abrir PRs pequenos por domínio, sem misturar mudanças não relacionadas.

### Etapa D — Biblioteca e integrações

- [ ] Validar inicialização, restauração de sessão, providers, paginação, busca, favoritos, recentes, menus e navegação.
- [ ] Validar transferência de recursos e documentos Foundry, incluindo permissões e estados de referência inválida.
- [ ] Validar concorrência e cancelamento de operações, fechamento da aplicação e descarte dos recursos.
- [ ] Executar testes de Chat, expressões e adaptador de áudio em uma etapa separada, sem presumir que a presença dos módulos comprova funcionamento completo.

### Etapa E — preparação de release

- [x] Identificar a referência versionada v1.0.0.259 e reservar 1.0.0.260 para a build seguinte, evitando reutilizar o número anterior.
- [x] Integrar a PR #313 após correção da consistência documental; CI e build 1.0.0.260 aprovadas.
- [ ] Congelar escopo da 1.0.0.260 após CI e homologação no Foundry.
- [ ] Executar node tests/run-all.mjs, validação de pacote, sintaxe/imports, documentação e build ZIP no commit final.
- [ ] Homologar no Foundry VTT 14.360 em mundo descartável e registrar resultados.
- [ ] Somente após aprovação, usar o workflow oficial para publicar o pacote e atualizar manifest.json e system.json.
- [ ] Confirmar tag, release, asset nexus.zip, URL de instalação e igualdade dos metadados publicados.

## Regras de integração

1. Nunca mesclar PRs antigas apenas porque estão abertas ou têm CI verde.
2. Não reintroduzir arquitetura de painéis removida, resize manual de grupos ou contratos de propriedade já substituídos.
3. Cada recuperação precisa apontar um defeito ou comportamento ausente na main atual, com teste que falhe antes e passe depois.
4. Manter migrações compatíveis com dados existentes e cobrir preservação de campos.
5. Não atualizar a versão estável no manifesto antes da publicação oficial.
6. Distinguir claramente: teste automatizado, pacote construído e homologação real no Foundry.

## Estado desta auditoria

As PRs #312, #311 e #313 foram integradas à main. A CI da PR #313 e a CI pós-merge passaram; o workflow construiu o artefato `nexus-1.0.0.260` (SHA-256 `39470d0d20617e60759f9a4eeba57eef446df11d1a85c01dea60a894c85b469c`). O job de publicação foi ignorado e nenhuma release foi criada. `system.json` está em 1.0.0.260 e `manifest.json` permanece corretamente em 1.0.0.258. O gate de produto permanece a homologação real da ficha, Biblioteca, Canvas e migração de Actors no Foundry VTT 14.360. A matriz executável está em [FOUNDRY_VALIDATION_1.0.0.260.md](./FOUNDRY_VALIDATION_1.0.0.260.md).

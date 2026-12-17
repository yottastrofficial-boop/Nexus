# Reconciliação de integração com main — NEXUS

Data da auditoria: 17/12/2026  
Base desta branch: `main` em `1c90764ef7ece55dfb33cbc827d52a514cd3c1a4`  
Branch candidata visual: `ui/visual-quality-audit-2026-12-17`  
HEAD de código validado: `0c7d51653b88daa1d2cbe205150b81c592d72158`  
Branch de preparação: `integration/mainline-consolidation-2026-12-17`

## 1. Decisão de integração

Não integrar as 20 PRs abertas em sequência nem fazer merge em lote. As 20 branches foram comparadas com o `main` atual e todas estão divergentes. Elas foram criadas sobre snapshots diferentes do código, algumas são dependentes/empilhadas e várias já têm partes equivalentes incorporadas ao principal por outras integrações.

A regra de trabalho será:

1. usar o estado atual de `main` como única base de integração;
2. identificar por arquivo e comportamento o que já existe, o que foi substituído e o que ainda falta;
3. portar somente as diferenças úteis, preservando contratos atuais, schemas, APIs públicas e decisões de produto;
4. agrupar mudanças relacionadas em poucas entregas testáveis;
5. não mesclar nem fechar automaticamente as PRs antigas.

## 2. Candidato visual já preparado

A branch `ui/visual-quality-audit-2026-12-17` é descendente direta do `main` auditado: 372 commits à frente, 0 atrás. O diff líquido atual é de 58 arquivos, com 5.498 adições e 4.046 remoções. O candidato foi validado no HEAD `0c7d516`; os commits após o checkpoint de código atualizam somente documentação e CI. A maior parte do trabalho está concentrada em CSS, templates, contratos visuais, Biblioteca e documentação.

O conteúdo dessa branch não deve ser refeito por cherry-picks individuais. É uma unidade candidata de integração, sujeita a uma única revisão consolidada do diff.

### Validação observada

- Workflow **Validate NEXUS #6778**: sucesso no HEAD `5ebb5a8`.
- Node.js 22 e comando `node tests/run-all.mjs`.
- 148 arquivos `.mjs` na pasta de testes; o runner executou 147/147 módulos de teste.
- A suíte automatizada terminou com sucesso.
- **Validate NEXUS #50009732774**: sucesso no candidato visual, 147/147 módulos de teste.
- **Validate and Release #50009732885**: sucesso; ZIP validado e artefato `nexus-1.0.0.259` (692.873 bytes) enviado. O job de publicação foi ignorado (canal `validate`).
- A inspeção visual/funcional dentro do Foundry VTT 14.360 não foi executada.
- A versão estável continua 1.0.0.259. Nenhum bump ou publicação foi feito.

Os commits `e018f02`, `ea753d5`, `1953c47` e `2a76cf6` atualizaram README, gatilhos de CI e documentação/contagem de testes; não alteraram a lógica de runtime.

## 3. Inventário das PRs abertas

Há 20 PRs abertas. A soma bruta dos commits listados nelas é 615, mas esse número não representa commits únicos: existem PRs empilhadas, dependências e alterações repetidas.

| PR | Commits | Arquivos na PR | Conteúdo e decisão de integração |
|---|---:|---:|---|
| #215 | 4 | 4 | Cache de metadados concorrente e validação de tipos duplicados. A implementação de registro já está no `main`; o helper de Promise em voo também existe no caminho atual de cache. Tratar como trabalho essencialmente absorvido; comparar apenas testes/diferenças residuais. |
| #214 | 8 | 4 | Extração do controlador de navegação da Biblioteca. `library-navigation-controller.js` já existe em `main`; não mesclar a branch antiga. Verificar apenas se os testes cobrem todos os casos ainda presentes. |
| #213 | 8 | 6 | Separação dos provedores NEXUS/Foundry. Os módulos de provider e helpers já existem em `main`, em versões posteriores. A PR é uma etapa histórica da arquitetura, não uma unidade para integração. |
| #212 | 2 | 2 | Testes de ciclo de vida da Biblioteca. Existe cobertura equivalente em `tests/library-application.test.mjs`; comparar cenários de renderização/fechamento concorrente e portar somente lacunas. |
| #211 | 9 | 25 | Estabilização transversal de Canvas, grupos, migração e propriedades. Baseia-se numa revisão anterior da branch que sustentou #210; o código diverge do contrato atual. Não mesclar diretamente. |
| #209 | 67 | 55 | Reconstrução seletiva da ficha. Grande parte já foi substituída por serviços atuais em `main`; a fachada de escrita da PR conflita com a API pública deliberadamente somente leitura. Não portar a PR como bloco; revisar apenas regressões funcionais pontuais. |
| #193 | 122 | 65 | Remove menus/painéis flutuantes e a arquitetura `NexusPanelWindow`. Conflita com a arquitetura de painéis flutuantes que está sendo preservada e reconstruída. Não portar as remoções. |
| #190 | 29 | 24 | Restaura resize de molduras de grupos, alças e gestos. Contradiz a decisão atual de manter quadros de grupo sem redimensionamento manual. Não reintroduzir essa interface; revisar somente correções de ponteiro/hierarquia que não dependam do resize. |
| #187 | 64 | 31 | Remove menus embutidos e infraestrutura de painéis flutuantes. Sobrepõe-se à #193 e conflita com a arquitetura atual. Não mesclar. |
| #185 | 13 | 12 | Consolida a propriedade do renderer de grupos. O renderer compartilhado já existe em `main`; comparar o fluxo atual de atualização durante gestos e portar apenas regressões comprovadas. |
| #156 | 27 | 9 | Chat, expressões seguras e mídia. O motor de expressões e o adaptador de áudio têm blobs idênticos aos de `main`; o serviço de chat, bootstrap, CSS e teste diferem. A comparação com `main` reduz a diferença atual a quatro arquivos. Revisar apenas esse delta. |
| #155 | 30 | 6 | Breadcrumbs, árvore e drag-and-drop Foundry → ficha/Biblioteca. O bridge de transferência já existe no principal, mas a PR contém diferenças de UI e normalização. Portar apenas correções que ainda não estejam cobertas. |
| #144 | 49 | 24 | Integração tipada de Actor/Item e Cartões Universais. Sobrepõe-se às #142 e #143; o modelo universal e o bridge de sidebar já existem no principal, mas suas versões diferem. Reconciliar capacidades, não arquivos inteiros. |
| #143 | 9 | 5 | Drop de cenas na sidebar do Foundry. É empilhada sobre #142; revisar junto com a cadeia de transferência, nunca isoladamente. |
| #142 | 23 | 11 | Cartões universais, referências e mídia. O modelo e parte do fluxo já existem em `main`; comparar contratos e recursos ainda ausentes antes de portar. |
| #141 | 28 | 14 | Cards persistentes por módulo e tipos registrados. A branch usa schema 3 da Biblioteca, enquanto `main` já usa schema 4. Não copiar o store nem rebaixar schema; evoluir schema 4 para schema 5 com migração aditiva; nunca substituir o store atual pelo schema 3. |
| #140 | 19 | 12 | API de módulos e drag-and-drop de grupos. Sobrepõe-se às #137, #139 e #141. Unificar com o desenho final da API, sem integrar esta PR separadamente. |
| #139 | 37 | 14 | Registry de módulos, cards tipados e importação/exportação. Sobrepõe-se ao pacote portátil da #137 e ao registro/persistência das #140/#141. Usar como fonte de requisitos e portar uma arquitetura única. |
| #137 | 46 | 20 | Fundação de cards portáteis, coleção pessoal, bridge de módulos, backup e importação/exportação. `library-card-package.js` e `library-module-bridge.js` ainda não existem em `main`; são capacidades pendentes reais, mas precisam ser adaptadas ao store schema 4 e às APIs atuais. |
| #124 | 21 | 14 | Busca estruturada, preferências transacionais, smart views e ordenação de recentes. O parser de busca já existe em `main`; `library-preferences-store.js` não existe. Revisar a fila de escrita atual e portar apenas a proteção contra atualização concorrente e os casos de paginação ainda ausentes. |

## 4. Achados técnicos que impedem merges diretos

### 4.1 Biblioteca: versões e schema

- O store de `main` declara `NEXUS_LIBRARY_SCHEMA_VERSION = 4`.
- A implementação da #141 declara schema 3 e adiciona `moduleCards` à coleção.
- Substituir o store atual pelo arquivo da #141 pode rebaixar o schema e perder compatibilidade com dados introduzidos depois.
- O pacote da #137 já valida JSON inerte, profundidade, tamanho, quantidade de nós e chaves perigosas. Esse mecanismo é uma boa base, mas precisa ser conectado ao store v4, aos backups atuais e às APIs existentes.
- O registro de módulos atual de `main` não é idêntico ao registry de cards da #141. É necessário definir um único contrato para módulos, tipos, providers, pastas, serialização e transferência.

### 4.2 Canvas: geometrias incompatíveis

- O `group-geometry.js` atual de `main` usa quadros normalizados e preserva `layoutOrigin`.
- A #211 propõe outro modelo, baseado em `surfaceInsets`; não é uma extensão compatível por simples cópia.
- O `layout-merge.js` atual contém tratamento específico para arrays indexados, além do merge por identidade. A versão da #211 não contém o mesmo tratamento.
- O `property-registry.js` atual trata IDs únicos e substituições de definições; a versão da #211 é mais antiga e não preserva toda essa lógica.
- A #190 e parte da #211 tentam restaurar resize de grupo. Isso não deve ser reintroduzido sem uma decisão explícita de produto.

### 4.3 Ficha e propriedades

- `property-read-model.js`, `property-resolver.js`, `property-registry.js`, `actor-property-definitions.js` e `actor-property-writes.js` já existem em `main`.
- `actor-property-service.js` e `sheet-render-lifecycle.js`, propostos pela #209, não existem com esses caminhos no principal, mas isso não significa ausência de capacidade equivalente.
- `actor-property-read-service.js` já expõe `game.nexus.properties` como API pública somente leitura; o comentário no bootstrap declara que a escrita fica fora desse contrato até ter revisão própria de permissões e notificações. A implementação da #209 que expõe `write()` não deve ser portada.
- `actor-sheet-v1.0.0.js` já invalida gerações de `_onRender` após renders concorrentes e em `_onClose`, além de invalidar restaurações de foco/scroll. O helper isolado da #209 é funcionalmente redundante neste estado.
- `actor-property-writes.js`, `actor-property-runtime.js`, `actor-property-definitions.js` e `actor-document-lifecycle.js` também existem em `main`. A PR #209 é principalmente uma base histórica para comparação; só portar uma correção específica se houver evidência de que o comportamento atual ainda falha.

### 4.4 Chat

- O motor de expressões e o adaptador de áudio da #156 já estão idênticos em `main`.
- O serviço de chat da PR não é idêntico à versão atual; o bootstrap e a folha principal também diferem.
- A revisão deve verificar referências vivas, permissões por cliente, resolução de UUID, caminhos de mídia e ciclo de atualização sem substituir o ChatMessage nativo.

### 4.5 Interface e arquitetura dos painéis

- #187 e #193 eliminam componentes que a linha atual utiliza para janelas e painéis flutuantes.
- Essas PRs não representam uma limpeza inofensiva: mudam o modelo de interação e removem ferramentas inteiras.
- A limpeza anti-slop deve continuar removendo duplicações e regras CSS sem função, mas preservar os painéis e fluxos funcionais atuais.

## 5. Plano de implementação no código principal

A integração será feita em uma branch baseada no `main`, criada para esse fim. Esta branch de preparação já existe como `integration/mainline-consolidation-2026-12-17`.

### Etapa 1 — incorporar o candidato visual como uma unidade

- Concluir homologação manual dos sete painéis, ficha, chat, Biblioteca, temas e janelas no Foundry VTT 14.360.
- Executar o workflow que constrói o ZIP e validar o conteúdo do pacote.
- Revisar o diff líquido de 57 arquivos, especialmente ordem/escopo de CSS, templates, hooks e estilos do host.
- Preparar uma única PR de integração do candidato visual; não criar PRs por folha de estilo ou por painel.

### Etapa 2 — ficha: confirmar equivalência e fechar lacunas da #209 (não bloqueia o candidato atual)

- Não criar uma segunda fachada de propriedades: manter `game.nexus.properties` somente leitura.
- Não duplicar o controle de geração já presente em `_onRender`/`_onClose`.
- Comparar os testes da #209 com os testes atuais e identificar apenas cenários de concorrência, aliases, migração ou Canvas que ainda não estejam cobertos.
- Portar somente uma correção reproduzível que falhe no código atual, com teste de regressão específico.
- Manter gravações internas serializadas e separadas da API pública de leitura.

### Etapa 3 — Biblioteca: cards e extensibilidade por módulos (pós-release, se aprovado no escopo)

- Consolidar requisitos de #137, #139, #140 e #141 em um único contrato.
- Evoluir o store de schema 4 para schema 5 com `moduleCards` aditivo; preservar leitura/migração de schema 1–4.
- Implementar pacote portátil inerte e evoluir o envelope de backup `NEXUS-LIBRARY/4` para `/5`, mantendo o parser retrocompatível com versões 1–4; incluir prévia, validação e confirmação.
- Integrar cards ao catálogo, busca, favoritos, recentes, pastas e backup/restore.
- Definir API de registro e transferência com identidade estável, validação de tipos e ausência de execução de payload.
- Testar migração de stores anteriores, backup round-trip, conflito de IDs, falha de importação e providers concorrentes.

### Etapa 4 — Canvas e integridade estrutural (somente correções comprovadas; restante pós-release)

- Usar o renderer e a geometria atuais de `main` como fonte de verdade.
- Extrair somente correções novas de #209/#211/#190/#185 que preservem esse contrato.
- Manter resize individual de componentes e o comportamento atual dos quadros de grupos.
- Testar seleção, bloqueios herdados, hierarquia, exclusão, duplicação, cancelamento de ponteiro, origem de layouts e merge concorrente.

### Etapa 5 — chat e transferência Foundry (melhorias incrementais pós-release)

- Comparar o delta residual de #156 e portar somente as diferenças necessárias.
- Revisar #155/#142/#143/#144 contra o bridge e modelo universal atuais.
- Unificar importação de Actor, Item e Scene por adaptadores tipados, sem duplicar documentos nem ignorar permissões.
- Cobrir referências ausentes, payloads inválidos, mídia insegura e destinos incompatíveis.

### Etapa 6 — revisão integrada e release candidate

- Executar a suíte completa e o build ZIP em Node.js 22.
- Validar schema/migrações e backup/restore em mundo descartável.
- Homologar no Foundry VTT 14.360 com GM e jogador, incluindo múltiplas janelas, temas, drag-and-drop, Canvas e chat.
- Só então preparar changelog, bump de versão e PR final para `main`.
- A publicação deve ocorrer exclusivamente pelo workflow oficial, com a marca `[release]` no commit de integração aprovado.

## 6. Ordem de execução recomendada

1. Fechar a homologação do candidato visual já preparado.
2. Fazer a reconciliação final dos contratos de ficha/Canvas da #209/#211/#190/#185; portar somente falhas reproduzidas que ainda não estejam cobertas.
3. Implementar a persistência de cards de módulos e o pacote portátil como uma única arquitetura, evoluindo store schema 4 → 5 e backup `NEXUS-LIBRARY/4` → `/5`.
4. Portar as diferenças residuais de transferências Foundry e Biblioteca (#155/#142/#143/#144) que não existam no bridge atual.
5. Revisar o delta residual de chat (#156) e de busca/preferências (#124).
6. Fazer uma validação integrada, gerar o pacote e preparar a atualização.

A ordem prioriza primeiro o que já está pronto para integração, depois os contratos fundamentais de dados e propriedades, e por fim extensões e recursos que dependem dessas bases.

## 7. Não fazer durante esta integração

- Não mesclar as 20 PRs antigas em lote.
- Não fechar PRs antigas automaticamente; primeiro registrar quais foram absorvidas, substituídas ou abandonadas.
- Não rebaixar schema 4 para schema 3.
- Não copiar arquivos completos de branches divergentes sem comparação de conteúdo.
- Não restaurar resize de grupos nem remover painéis flutuantes por causa de PRs antigas.
- Não criar múltiplas PRs pequenas para a mesma arquitetura.
- Não alterar a versão estável, `manifest.json` público ou `main` antes dos gates.
- Não declarar homologação visual com base apenas em testes estáticos ou CI.

## 8. Estado desta preparação

- Branch de integração criada a partir de `main`: `integration/mainline-consolidation-2026-12-17`.
- Nenhuma PR foi mesclada, fechada ou alterada nesta auditoria.
- Nenhum código de produção foi copiado de PR antiga para `main`.
- O CI inicial da branch de integração revelou um erro real no README: ele indicava 1.0.0.258 como estável, enquanto o manifesto publicado já era 1.0.0.259. A correção foi portada para a branch de integração e para o candidato visual; os workflows seguintes passaram.
- Workflows `Validate NEXUS` e `Validate and Release` agora incluem branches `integration/**`; pushes nessa branch devem executar testes e build de pacote, mantendo o canal em validação e sem publicar release.
- Próxima implementação recomendada: homologar o candidato visual e preparar uma única PR para `main`. Cards de módulos e pacote portátil ficam como etapa pós-release, não como novo bloqueio. A #209 não justifica criar uma nova fachada ou lifecycle: esses contratos já existem no principal.

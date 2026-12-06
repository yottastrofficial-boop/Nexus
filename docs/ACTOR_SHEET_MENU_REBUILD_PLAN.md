# Histórico de reconstrução e remoção da interface da ficha — NEXUS

> **Nota de vigência:** este documento preserva o histórico das decisões anteriores. A decisão final de remoção definitiva, registrada ao final, substitui as instruções anteriores que mantinham painéis ou exceções de Inspetor.

**Base:** main em 0528ba19ffe7e6b6e8d33e7c648f34ec0256cf1f
**Branch:** refactor/sheet-menu-functional-rebuild-2026-12-06
**Referência funcional histórica:** NEXUS 1.0.0.70 (0282e4701d14f8eb2fb34145422e45f7a89c0565)

## Objetivo

Reconstruir os menus e ferramentas da ficha com uma interface mais consistente e uma ligação funcional explícita entre controles, eventos, serviços e persistência. Recuperar capacidades antigas que foram removidas ou regrediram, aproveitando os serviços atuais da Biblioteca, Design System, propriedades, Canvas e Workspace.

A reconstrução substitui a camada de interface e seus handlers quando necessário; não apaga indiscriminadamente os modelos, APIs, IDs, flags, layouts ou dados existentes.

## Escopo funcional

1. **Configurações:** grade, encaixe, tamanho da grade e guias inteligentes; o Canvas segue dimensões padronizadas de 800 × 800.
2. **Aparência:** temas atuais do Design System, perfis pessoais/da campanha, cores, tipografia e sincronização visual nas janelas.
3. **Propriedades:** inspeção contextual, edição de dados, apresentação, dimensões, mídia, recursos, grupos e propriedades específicas por tipo.
4. **Organização:** árvore de camadas, grupos aninhados, recolhimento, visibilidade, bloqueio, renomeação, reordenação e movimentação.
5. **Estrutura de dados:** propriedades nativas e aliases próprios, com criação, seleção, edição, redefinição, exclusão, tipos e destinos válidos.
6. **Comportamento:** gatilhos, condições, ações, fluxos e persistência do editor de interações.
7. **Biblioteca Universal:** permanece uma aplicação independente. Recuperar nela as capacidades que antes estavam no painel embutido — salvar componentes/grupos/layouts, organizar, pesquisar, importar/exportar e inserir recursos — usando os serviços e modelos canônicos atuais. Não recriar um segundo catálogo legado dentro da ficha.

## Referências e decisões

- A versão 1.0.0.70 mantinha seis painéis embutidos e um painel próprio de Biblioteca. A partir das atualizações de Biblioteca, as operações de recursos passaram para a Biblioteca Universal.
- A PR #153 migrou leituras antigas da ficha para o Library Store canônico, mantendo espelhos legados por compatibilidade.
- As PRs #159/#160 introduziram o ciclo de vida Base, Compartilhado, Referência, Instância e Derivação Independente.
- A PR #182 reconstruiu a navegação com sete acessos e seis janelas ApplicationV2 independentes; a Biblioteca continua sendo uma aplicação separada.
- A reconstrução deve preservar a distinção entre seleção visual do Canvas, alvo do Inspector e foco da janela.

## Auditoria inicial confirmada

- A referência histórica 1.0.0.70 oferecia largura (800–1000) e altura (300–3000) configuráveis.
- A arquitetura atual, o CSS e o template da ficha já adotam Canvas lógico fixo de 800 × 800; a normalização também força esse padrão em todos os layouts.
- A decisão de produto confirmada em 06/12/2026 é manter 800 × 800 para todas as fichas. Os controles históricos de largura/altura não devem ser restaurados, pois sugerem uma personalização que não faz parte do padrão.
- Layouts antigos com dimensões diferentes são normalizados para 800 × 800 sem alterar o restante de seus dados.
- O painel antigo da Biblioteca foi removido; suas ações devem ser verificadas na aplicação Universal, não copiadas de volta para o template da ficha.

## Etapas

- [x] Comparar template e handlers da referência 1.0.0.70 com a versão atual.
- [x] Identificar o comportamento histórico de dimensões configuráveis.
- [x] Confirmar o padrão arquitetural atual de Canvas fixo em 800 × 800.
- [x] Remover os controles de dimensão e os handlers de redimensionamento, mantendo a normalização de todos os layouts para 800 × 800.
- [ ] Auditar cada controle dos seis painéis contra handlers, APIs e persistência atuais.
- [ ] Mapear operações do painel antigo da Biblioteca para a Biblioteca Universal.
- [ ] Reconstruir e modularizar as interfaces/handlers com contratos explícitos.
- [ ] Cobrir cada operação com testes de regressão.
- [ ] Validar CI, pacote e cenários manuais no Foundry VTT 14.360.

## Restrições

- Não alterar IDs, schemas, flags, caminhos de propriedades, formatos de layout ou API pública sem migração explícita.
- Não reintroduzir o painel legado da Biblioteca nem duplicar o Library Store.
- Não mover regras mecânicas para a camada visual.
- Não declarar validação funcional no Foundry com base apenas em testes estáticos.
- Trabalhar por fatias pequenas, revisáveis e reversíveis; manter main e o manifesto estável inalterados até aprovação.

## Matriz inicial de preservação

| Área | Referência antiga | Estado atual observado | Direção |
|---|---|---|---|
| Configurações | Grade, encaixe, guias e Canvas padronizado | Canvas fixo em 800 × 800; a referência histórica oferecia dimensões configuráveis, mas essa opção foi descartada por decisão de produto | Manter 800 × 800 em todos os layouts, remover controles de dimensão e validar o Canvas fixo no Foundry |
| Aparência | Temas, cores e tipografia locais | Temas migraram para escolhas do Design System e perfis da Biblioteca; cores e tipografia continuam no fluxo de layout | Manter uma fonte de temas e validar escopo/precedência |
| Propriedades | Dados, apresentação, posição, mídia, recursos e configurações por componente | Inspector e handlers especializados continuam presentes; alvo contextual foi modernizado | Preservar a API de propriedades e revisar cada tipo de componente |
| Organização | Árvore, grupos, visibilidade, bloqueio e ordem | Árvore atual preserva grupos e possui comandos dedicados de movimentação/ordenação | Revisar operações com grupos aninhados e persistência |
| Estrutura de dados | Propriedades nativas e aliases com tipos primitivos | Editor foi migrado para categorias; o tipo primitivo deixou de ser parte do contrato e os valores são inferidos a partir do conteúdo armazenado | Não reintroduzir campo de tipo legado sem necessidade comprovada; preservar leitura de dados antigos |
| Comportamento | Editor de interações e fluxos | Continua ligado ao runtime de interações e a listeners focados | Verificar criação, edição, duplicação, exclusão e persistência |
| Biblioteca | Assets, componentes pessoais, grupos, layouts, fluxos, temas, importação e exportação | Responsabilidades migradas para a Biblioteca Universal, Library Store, composições e serviço de backup | Recuperar operações na aplicação Universal; não duplicar painel ou armazenamento |

### Fronteiras atuais verificadas

- Navegação: sheet-tool-navigation.js.
- Dimensões e ciclo de vida dos painéis: sheet-tool-registry.js, panel-window.js e NexusActorSheet._mountFloatingUI().
- Aliases: actor-alias-listeners.js e actor-aliases.js.
- Perícias e proficiências: actor-sheet-skill-listeners.js.
- Recursos: actor-sheet-resource-listeners.js.
- Valores e seleção de propriedades: actor-property-value-listeners.js e actor-property-picker-listeners.js.
- Biblioteca: LibraryApplication, library-sheet-save.js, library-backup-service.js e library-compositions.js.

A presença de um handler ou a aprovação de um teste de contrato não prova, isoladamente, que o controle funciona no Foundry. A validação visual e interativa permanece necessária.


## Diretriz atual — 06/12/2026

### Decisão de padronização do Canvas

- [x] Manter o Canvas lógico em **800 × 800 px** para todas as fichas e todos os layouts.
- [x] Remover controles de largura e altura: dimensões não são uma preferência individual de layout.
- [x] Preservar a normalização de layouts antigos para 800 × 800, sem descartar componentes, posições ou demais configurações.
- [x] Manter a adaptação da janela externa e a rolagem do Canvas em telas menores; a área lógica não deve ser escalada nem redimensionada.
- [x] Cobrir o contrato fixo com testes automatizados.

A referência histórica 1.0.0.70 permitia dimensões variáveis, mas a decisão atual prioriza consistência entre fichas. Quando o viewport não comporta os 800 × 800 px, o Canvas permanece em seu tamanho lógico e utiliza rolagem, em vez de ser redimensionado.

### Validação da padronização — 06/12/2026

- [x] Validate NEXUS aprovado: 107/107 arquivos de teste no commit `3cf5f05b849ac4ffe34a6ab8dbbedc5c0378871c` (run [47604681291](https://github.com/yottastrofficial-boop/Nexus/actions/runs/47604681291)).
- [x] Validate and Release aprovado: pacote `nexus-1.0.0.192` construído; publicação ignorada (run [47604649720](https://github.com/yottastrofficial-boop/Nexus/actions/runs/47604649720)).
- Artefato de teste ID `15968438715`, SHA-256 `98681052be158a41246e0c538d3c11a1a2fc91c31ca8cbcc4516ceb36a48444b`.
- [ ] Validar o comportamento visual/interativo no Foundry VTT 14.360.




A orientação mais recente do responsável pelo projeto substitui a navegação lateral anterior: **todos os menus/ferramentas posicionados à esquerda devem ser removidos dessa lateral e reconstruídos em uma navegação mais clara**. A camada visual pode ser substituída sem descartar os serviços, contratos, dados ou persistência que sustentam as operações.

### Primeira etapa de interface

- [x] Remover a disposição vertical dos sete acessos na lateral esquerda.
- [x] Reapresentar os sete destinos em uma barra horizontal no topo da área de trabalho, com rótulos em português e estados acessíveis.
- [x] Preservar as seis janelas ApplicationV2 independentes e a Biblioteca Universal separada, conforme a decisão de Workspace vigente.
- [x] Reservar espaço no Canvas para a barra, evitando sobreposição dos componentes.
- [x] Adaptar a navegação para telas estreitas, ocultando apenas os rótulos e mantendo títulos/nomes acessíveis.
- [ ] Revisar e redesenhar a apresentação interna de cada painel, em etapas, mantendo suas operações atuais.
- [ ] Reavaliar a experiência do Inspector contextual sem duplicar o estado canônico de seleção.
- [ ] Validar a navegação e cada painel no Foundry VTT 14.360.

A decisão atual remove a navegação vertical à esquerda; ela não autoriza apagar os serviços internos, nem altera por si só a decisão vigente de manter painéis independentes. Uma consolidação posterior em Inspector único exige uma etapa própria de arquitetura e paridade funcional.


## Correções incrementais — 06/12/2026

### Auditoria de Camadas

- [x] Remover comandos duplicados de ordenação: a barra contextual mantém apenas a movimentação para grupos; os quatro comandos de ordem permanecem no bloco próprio.
- [x] Adicionar nomes acessíveis e estado `aria-pressed` aos controles de visibilidade e bloqueio.
- [x] Adicionar contrato automatizado para impedir a duplicação dos comandos e verificar a acessibilidade dos controles.
- [x] Validar os workflows de regressão, manifesto, templates, estilos e empacotamento.

**Resultado:** CI aprovado no commit `dddcb5a83f803e519b7e0bd959056f293b8643de`. Artefato de teste `nexus-1.0.0.192`, SHA-256 `e08b0e36616fc8a18f5539d8d2d749692a6beb595030582c8f5ccda8305ed5d5`. A publicação foi ignorada.

### Próxima fatia — Inspector de Propriedades

A próxima auditoria deve se concentrar na hierarquia da edição contextual: estado vazio, componente único, grupo selecionado e alternância entre abas. A seleção canônica continua pertencendo à ficha; o painel deve apenas projetar esse estado. Antes de mudar a estrutura visual, verificar os campos que dependem de tipo de componente, os controles de grupo e os fluxos de persistência já existentes.

A validação visual/interativa no Foundry VTT 14.360 permanece pendente; CI não substitui esse teste.


## Auditoria do Inspector — 06/12/2026

### Seleção de grupo e foco de componente

A auditoria encontrou uma ambiguidade real: um grupo com apenas um componente produzia o mesmo conjunto de IDs de uma seleção individual. A implementação anterior podia inferir o grupo apenas pela coincidência dos descendentes, misturando o Inspector de grupo com a edição do componente.

- [x] Separar a resolução do grupo selecionado da resolução do componente em foco.
- [x] Passar o identificador do grupo explicitamente nas ações da árvore que selecionam um grupo.
- [x] Não inferir um grupo de um único componente; grupos com vários descendentes ainda podem ser reconhecidos quando toda a composição é selecionada.
- [x] Preservar o grupo selecionado ao reabrir um painel ApplicationV2.
- [x] Sincronizar o estado canônico de seleção depois de resolver o grupo, evitando que o Inspector receba um estado anterior.
- [x] Cobrir seleção individual, grupo de um membro, multisseleção equivalente a grupo e grupo vazio com testes.
- [x] Ocultar a seção de dados do componente enquanto o Inspector de grupo estiver ativo, evitando um bloco vazio/confuso.

**Resultado:** Validate NEXUS aprovado, suíte `107/107` arquivos de teste; Validate and Release aprovado, pacote construído e artefato enviado. Commit de validação: `7379e97f186f8c1cd2dbb632cba9a6c4a53222a8`. Artefato `nexus-1.0.0.192`, ID `15966490765`, SHA-256 `46268af711f065f7f6d643089d49206d9af426bfea5c5ffeec945cbd10f492e1`.

### Próxima etapa

Prosseguir para a organização visual interna do Inspector, começando por uma auditoria dos estados vazio, componente, grupo e multisseleção. A prioridade será reduzir a densidade e melhorar a hierarquia visual sem alterar os contratos de persistência, os controles condicionais por tipo ou a API de propriedades.

A validação visual/interativa no Foundry VTT 14.360 permanece pendente.


## Reconstrução visual do Inspector — 06/12/2026

### Auditoria da cascata de estilos

A revisão confirmou que a apresentação do Inspector estava dividida entre `nexus-v1.0.0.css`, `nexus-design-system.css` e `nexus-floating-panels.css`. Regras legadas com `!important` prevaleciam sobre definições mais novas e criavam divergências de espaçamento, abas, seções e controles.

- [x] Remover o bloco duplicado de apresentação do Inspector do Design System geral.
- [x] Centralizar a apresentação do Inspector no stylesheet de painéis, carregado depois do Design System.
- [x] Atualizar o cabeçalho do Design System para documentar corretamente a ordem de carregamento.
- [x] Usar abas segmentadas com estado ativo, foco visível, largura responsiva e posição sticky.
- [x] Organizar seções em cartões discretos, com subseções internas separadas por divisores.
- [x] Adaptar grades de campos à largura disponível e padronizar controles, seletores de cor e botões de restauração.
- [x] Preservar estados vazios de Propriedades e Comportamento, que ficam fora do elemento principal do Inspector.
- [x] Manter atributos `hidden` respeitados mesmo diante das regras legadas de exibição.
- [x] Criar contratos de teste para ordem de carregamento, propriedade única dos estilos, estados ocultos, hierarquia, grade responsiva e estados vazios.

**Resultado:** Validate NEXUS aprovado, `107/107` arquivos de teste; Validate and Release aprovado, pacote construído e artefato enviado. Commit validado: `f7b2281d11001c7f479b6b3c14e4033373607464`. Artefato `nexus-1.0.0.192`, ID `15967405570`, SHA-256 `e1d1a5de8703f03b26fb289071078af83af83d9fa9badf5dc32abd0348716477`.

**Limite:** a validação automatizada confirma contratos de CSS e estrutura, não a aparência renderizada dentro do Foundry VTT 14.360. A avaliação visual real continua pendente.

### Próxima etapa

Auditar e reconstruir a árvore de Camadas, com foco em hierarquia de grupos aninhados, seleção, expansão/recolhimento, visibilidade, bloqueio, ordenação e movimentação entre grupos. Preservar a semântica das operações e a sincronização com a seleção do Canvas.


## Auditoria e reconstrução da árvore de Camadas — 06/12/2026

### Estado de seleção e hierarquia

A revisão encontrou dois problemas de estado: grupos vazios podiam aparecer selecionados por uma condição de conjunto vazio, e a seleção visual da árvore dependia de classes aplicadas diretamente ao DOM, podendo desaparecer em uma nova renderização.

- [x] Projetar o estado selecionado de componentes e grupos no view-model, para que a seleção sobreviva a re-renderizações.
- [x] Distinguir grupo explicitamente selecionado de componente individual dentro de um grupo de um membro.
- [x] Marcar grupos por multisseleção apenas quando a seleção corresponder exatamente a todos os descendentes.
- [x] Evitar que grupos vazios sejam marcados automaticamente; manter o destaque quando selecionados explicitamente.
- [x] Expor `aria-pressed` nas linhas e `aria-expanded` nos grupos.
- [x] Manter todas as linhas no DOM e atualizar a visibilidade no próprio painel, derivando o estado do conjunto completo de grupos recolhidos; isso preserva foco e estados aninhados.
- [x] Corrigir a indentação duplicada: a profundidade agora é representada uma única vez.
- [x] Fazer a linha da camada usar a grade de alinhamento pretendida, prevalecendo sobre a declaração flex legada.
- [x] Acrescentar testes para seleção individual, grupo unitário, grupo vazio, multisseleção exata, estado após renderização e recolhimento aninhado.
- [x] Ordenar um componente como unidade do seu grupo proprietário imediato, incluindo todos os subgrupos descendentes, usando a hierarquia do layout recém-lido.
- [x] Cobrir com testes a diferença entre membro direto, membro de subgrupo e componente sem grupo.
- [x] Preservar a seleção do grupo e de todos os descendentes após movê-lo para outro pai.
- [x] Distinguir visualmente e por rótulos acessíveis estados herdados de visibilidade/bloqueio dos estados locais, sem alterar o valor de `aria-pressed` da propriedade própria.
- [x] Extrair a ordenação Z para uma operação pura e testável, mantendo a ordem relativa dos membros selecionados nas ações de frente/trás/avançar/recuar.
- [x] Recalcular o Z de grupos a partir de todos os descendentes, inclusive quando o grupo contém apenas subgrupos.
- [x] Montar os destinos de movimentação usando os pais normalizados da hierarquia, incluindo grupos órfãos/ciclos reparados na projeção.

**Resultado:** Validate NEXUS aprovado, `107/107` arquivos de teste; Validate and Release aprovado, pacote construído e artefato enviado. Commit validado: `b515e3651e04228a5c5bca1bcb2a3c461f178686`. Artefato `nexus-1.0.0.192`, ID `15966524675`, SHA-256 `b83193ef1e8312ad9ad7d36c6ebf5b83ad01d336dcac91dbbdbbe2374000c0f9`.

**Limite:** a validação automatizada cobre projeções, contratos e estrutura da árvore; a navegação visual real continua pendente no Foundry VTT 14.360.

### Próxima etapa

Preparar a validação manual da navegação, Inspector e árvore no Foundry VTT 14.360. A validação automatizada não substitui a checagem visual/interativa real; registrar eventuais divergências antes de considerar a etapa pronta para merge.


## Modo temporário Canvas-only — 06/12/2026 (histórico superado)

### Objetivo

Apresentar somente o layout ativo e o Canvas durante a etapa de simplificação da ficha, sem apagar a arquitetura de edição já existente.

### Alterações desta etapa

- Ocultar a barra de ferramentas da ficha.
- Ocultar a navegação de layouts e o botão **Adicionar página**.
- Manter o layout ativo carregado normalmente no Canvas.
- Manter os dados, IDs, configurações e demais layouts armazenados sem migração ou regravação.
- Preservar os seis painéis ApplicationV2, a Biblioteca Universal, seus serviços e suas raízes de conteúdo no código.
- Impedir que painéis antigos sejam reabertos automaticamente enquanto o modo Canvas-only estiver ativo.
- Preservar os métodos internos de troca e criação de layouts para uma futura reativação controlada.

### Limites

Este modo é uma alteração temporária de apresentação, controlada por `SHEET_CANVAS_ONLY_MODE` em `scripts/sheets/actor-sheet-v1.0.0.js`. Não representa a remoção dos subsistemas de edição nem uma migração do formato de layouts.

A validação automatizada deve confirmar que os controles não são expostos, que o layout ativo continua sendo resolvido pelo fluxo existente e que os dados de layouts não são apagados. A validação visual/interativa em uma sessão real do Foundry VTT 14.360 continua obrigatória antes de considerar a etapa concluída.


### Correção histórica do modo Canvas-only — 06/12/2026 (exceção superada)

O modo Canvas-only mantém o painel **component** (Inspetor de Propriedades) como exceção funcional. Os caminhos de menu contextual e duplo clique podem solicitar esse painel; os painéis administrativos permanecem bloqueados. Ao sair do modo de aparência, o Inspetor é fechado. O estado de seleção/alvo permanece sob responsabilidade do fluxo de interação existente.

A infraestrutura do portal flutuante ainda é mantida como suporte ao ciclo de vida dos painéis ApplicationV2; sua remoção não faz parte desta alteração para evitar acoplamento indevido com o Inspetor. A confirmação visual e interativa continua dependente de teste em Foundry VTT 14.360.


## Remoção definitiva da interface antiga — 06/12/2026

**Esta decisão substitui explicitamente as seções anteriores que preservavam os seis painéis ApplicationV2, o Inspetor de Propriedades, a navegação de layouts e a infraestrutura flutuante. Não existe mais exceção para o painel `component`.**

### Objetivo vigente

Manter a ficha concentrada no Canvas, sem menus, painéis, barras de ferramentas ou navegação legados. Os novos menus e botões serão projetados em uma etapa posterior, com contratos próprios, sem reaproveitar a antiga camada visual.

### Remoção da camada de interface

- Remover as raízes de conteúdo dos painéis, o portal flutuante, as janelas ApplicationV2 e a navegação antiga.
- Remover os pontos de entrada por menu contextual, duplo clique, abas de Inspetor e árvore de Camadas.
- Remover os listeners exclusivos de Propriedades, aliases, seleção de propriedades, Comportamento e edição visual antiga.
- Remover os módulos de janela, registro/navegação de ferramentas, contexto de painéis e renderização do Inspetor.
- Remover os estilos legados do stylesheet principal, do Design System e da Biblioteca Universal, além da referência do stylesheet de painéis no manifesto.
- Remover testes que exigiam a permanência da interface antiga e substituí-los por contratos que proíbem sua reintrodução.

### Funcionalidades e dados preservados

- Canvas ativo, seleção, movimentação, redimensionamento, molduras de grupo, alinhamento, atalhos, histórico, duplicação e exclusão.
- Persistência de layouts, componentes, grupos, propriedades, configurações e demais dados já armazenados.
- Controles de recursos, perícias, tabelas, campos e interações configuradas nos componentes.
- Serviços de propriedades, resolução de vínculos, operações de grupos e integração interna com a Biblioteca Universal.
- Estrutura de layouts e IDs armazenados, sem migração destrutiva ou exclusão de dados.

### Critério de conclusão

- [x] Remover a marcação dos painéis e a navegação antiga do template.
- [x] Remover os pontos de entrada dos menus antigos e a abertura contextual de Propriedades.
- [x] Retirar a montagem e o ciclo de vida das janelas flutuantes da ficha.
- [x] Retirar os listeners e view-models exclusivos dos painéis antigos.
- [x] Retirar os estilos e a referência do stylesheet de painéis do manifesto.
- [x] Atualizar os testes para exigir a ausência da interface antiga e preservar os contratos do Canvas.
- [ ] Executar a suíte completa e a validação de pacote no CI.
- [ ] Validar manualmente a ficha no Foundry VTT 14.360; esta checagem não é substituída pelos testes automatizados.

**Limite:** esta etapa remove a interface antiga, não os serviços de domínio nem os dados dos personagens. A reconstrução de menus e botões fica deliberadamente fora deste escopo.

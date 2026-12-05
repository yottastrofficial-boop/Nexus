# NEXUS — Consolidação do Workspace da ficha

## Objetivo

Evoluir a navegação das ferramentas da ficha para um Workspace coerente, sem transformar ferramentas diferentes em um único editor e sem deslocar as barras laterais independentes.

O Workspace deve organizar a descoberta, a abertura, o foco e o ciclo de vida das ferramentas. Cada ferramenta continua responsável pelo próprio domínio, estado e persistência.

## Estado de origem

A implementação atual em `_mountFloatingUI()` mantém sete destinos no trilho esquerdo:

| Chave | Ferramenta | Responsabilidade |
|---|---|---|
| `settings` | Configurações do editor | Preferências e comportamento do Canvas/editor |
| `style` | Aparência global | Design System e perfil visual |
| `component` | Propriedades | Edição contextual do componente |
| `library` | Biblioteca de elementos | Abertura da Biblioteca Universal |
| `layers` | Organização | Hierarquia, grupos e ordem dos elementos |
| `aliases` | Estrutura de dados | Propriedades, aliases e caminhos de dados |
| `behavior` | Comportamento | Eventos e interações do componente |

A ordem de identidade dos painéis não é a mesma ordem visual do trilho. O Inspector já combina Propriedades, Organização e Comportamento em uma janela com abas; os três botões permanecem como atalhos para a aba correspondente. A Biblioteca abre a aplicação Universal e não deve ser recriada como um painel interno.

O Core de Workspace existente (`workspace-manager.js`, `workspace-session-manager.js` e `workspace-window-coordinator.js`) é genérico e já atende a Biblioteca multi-janela. Não se deve presumir que ele já coordene todas as ferramentas da ficha.

## Decisões arquiteturais

1. **Registro único de ferramentas:** identidade, título, dimensões padrão, ícone e ordem de navegação ficam centralizados em `sheet-tool-registry.js`.
2. **Duas ordens explícitas:** a ordem de identidade/painéis é independente da ordem visual do trilho. Não derivar uma da outra.
3. **Barras independentes:** o trilho esquerdo continua dedicado a ferramentas; o trilho direito continua dedicado à navegação entre páginas/layouts.
4. **Inspector contextual:** Propriedades, Organização e Comportamento compartilham a mesma janela e mantêm suas abas internas e estados especializados.
5. **Biblioteca independente:** a entrada da Biblioteca continua chamando `game.nexus.library.open()`; não passa a ser uma aba de conteúdo duplicada na ficha.
6. **Domínios separados:** Aparência, Configurações do editor e Estrutura de dados não serão fundidos em um único formulário. Uma navegação comum não significa compartilhar modelos ou persistência.
7. **Compatibilidade:** esta fase não altera flags, schemas, layouts, IDs, permissões, dados de Actor nem a API pública.

## Etapa atual — registro central

Implementado nesta branch:

- `sheet-tool-registry.js` declara os sete destinos e suas dimensões/títulos.
- O registro preserva separadamente a ordem canônica dos painéis e a ordem do trilho.
- O markup dos botões é gerado a partir do registro, mantendo `data-floating-panel`, títulos, rótulos acessíveis e ícones.
- `NexusActorSheet._mountFloatingUI()` consome as chaves, títulos, dimensões e markup do registro.
- Testes cobrem identidade, ordenação, dimensões, unicidade, acessibilidade e integração da ficha.

Esta extração centraliza metadados; não altera a experiência visual ou a forma como os painéis são abertos.

## Próximas etapas

### Fase de ciclo de vida — proteção de abertura concorrente

Implementado nesta etapa:

- Cada ficha mantém um registro próprio das promessas de abertura de painéis.
- Solicitações repetidas para a mesma ferramenta aguardam a mesma renderização ApplicationV2, sem iniciar uma segunda janela.
- Uma nova abertura aguarda a conclusão de uma geração anterior que esteja sendo encerrada ou substituída.
- A restauração de janelas durante re-renderização não rouba foco quando a chamada usa `focus: false`.
- O registro de aberturas pendentes é limpo no fechamento da ficha; continuações obsoletas não reassumem o controle do painel.
- Testes Node verificam os contratos de concorrência, foco e teardown.
- O harness Playwright local agora cobre abertura repetida, troca das três abas, fechamento por Escape, reabertura e isolamento entre duas fichas.

**Validação restante:** executar `npm test` em `tools/foundry-testing` com Foundry VTT 14.360, mundo descartável e sessão GM. O harness não é executado pela CI do GitHub porque depende de um Foundry local autenticado.

### Auditoria dos adapters

- Ferramentas de ficha continuam usando `NexusPanelWindow` e o registro central.
- A Biblioteca Universal continua sendo uma aplicação independente, acessada por sua API própria.
- O Core Workspace da Biblioteca não foi conectado artificialmente à ficha; não há evidência de que precise substituir o ciclo de vida atual.
- Não foi introduzido um segundo gerenciador global de janelas ou estado de foco.

### Fase posterior — Workspace visual

- Definir se a navegação compartilhada deve ser apresentada como abas, categorias ou command surface, usando o registro como fonte.
- Manter os dois trilhos independentes e o Canvas central sem elementos de navegação sobrepostos.
- Não remover ferramentas ou painéis existentes até demonstrar paridade funcional.
- Comparar visualmente em diferentes tamanhos de janela e perfis de tema.

## Critérios de aceite

- Uma única fonte de metadados para as ferramentas e sua navegação.
- Nenhuma duplicação da Biblioteca Universal.
- Nenhuma alteração na identidade ou persistência dos dados.
- O trilho esquerdo mantém a ordem visual definida e o direito permanece independente.
- O Inspector continua compartilhando uma janela sem perder as três abas.
- Abertura, foco, re-renderização e fechamento não criam janelas ou listeners duplicados.
- Testes automatizados aprovados e validação manual no Foundry VTT 14.360 registrada separadamente.

## Limites de validação

Os testes automatizados podem confirmar contratos e integridade do registro, mas não comprovam posição, sobreposição, foco real ou legibilidade no Foundry. A validação visual/funcional no Foundry VTT 14.360 continua obrigatória antes de integrar e publicar a etapa.

# Refatoração dos menus da ficha

## Objetivo

Consolidar o contrato dos menus flutuantes do editor da ficha antes de reorganizar o Inspector e implementar o editor avançado de componentes. A personalização da ficha permanece separada do Estúdio global de interface do sistema.

## Registro compartilhado

`scripts/sheets/sheet-editor-panels.js` é a fonte única para:
- chaves e títulos dos menus;
- rótulos acessíveis, tooltips e ícones da barra;
- ordem de apresentação da barra lateral;
- distinção entre janelas ApplicationV2 e superfícies externas;
- geometria responsiva das janelas convencionais.

O ciclo de vida das janelas continua em `NexusPanelWindow`, e o Foundry continua responsável pela pilha, foco e posicionamento da aplicação. O registro não substitui ApplicationV2 nem cria um segundo gerenciador de janelas.

## Contratos preservados

- Menus convencionais: 400 × 600 px quando há espaço disponível.
- Abertura em cascata com deslocamento de 28 px.
- Geometria limitada ao viewport.
- Biblioteca: abertura externa e dimensões próprias; não participa do tamanho médio.
- Ordem de ciclo de vida: style, component, layers, library, aliases, settings, behavior.
- Ordem visual da barra: settings, style, component, layers, aliases, behavior, library.

## Etapas implementadas

### Registro e geometria dos menus

O registro compartilhado centraliza os metadados e o cálculo de geometria. A ficha consome a mesma definição para montar a barra e abrir as janelas, sem substituir o ciclo de vida do ApplicationV2.

### Inspector de Propriedades

O Inspector mantém três áreas de trabalho:
- **Dados:** identificação, vínculo com dados do personagem, conteúdo e configurações funcionais do componente.
- **Aparência:** superfície do cartão, identificação visual, tipografia, mídia e opções visuais do componente.
- **Avançado:** CSS personalizado validado e restrito à instância, além da identificação técnica do componente.

O CSS individual foi retirado da área de aparência comum e movido para Avançado. Os campos e seus atributos de integração foram preservados, assim como o formato persistido em `component.ui.appearance.customCss`.

As abas agora usam semântica ARIA de tablist/tab/tabpanel, mantêm `aria-selected` e foco roving, e aceitam navegação por setas, Home e End. A seleção do componente continua sendo controlada pela ficha; trocar de aba não cria um novo estado de seleção.

As seções do Inspector respeitam explicitamente o atributo `hidden`, evitando que a regra visual de layout reexiba controles que não se aplicam ao componente atual.

## Modelo de documento HTML personalizado

O contrato inicial está em `scripts/core/sheet-ui-document.js`. Ele adiciona ao documento normalizado do componente um campo opcional e independente:

```js
customView: {
  schemaVersion: 1,
  enabled: false,
  markup: "<section><p>Conteúdo</p></section>"
}
```

- `customView` é opcional; componentes antigos continuam sem esse campo.
- O normalizador preserva somente a versão conhecida, o estado booleano e o HTML canônico validado.
- A aparência CSS continua em `ui.appearance.customCss`; não há duplicação nem migração destrutiva.
- O campo `enabled` faz parte do contrato, mas o runtime atual ainda não substitui o renderizador padrão por HTML personalizado. Isso depende da implementação da prévia e do renderer seguro.

### Gramática HTML permitida

O documento aceita uma lista explícita de elementos estruturais e de texto (por exemplo: `div`, `section`, `article`, `header`, `footer`, títulos, parágrafos, listas, tabelas, `span`, `strong`, `em`, `code`, `pre`, `details` e `summary`). Os slots `data-nexus-ui-slot` precisam existir no catálogo do componente.

Atributos permitidos são limitados a classes com prefixo `custom-`, título, rótulo acessível, roles semânticas aprovadas, slots, vínculos de propriedade e atributos tabulares controlados. O prefixo evita colisões com classes internas do Foundry e do NEXUS. Vínculos `data-nexus-bind` aceitam somente caminhos simples de propriedades, sem expressões, índices ou segmentos perigosos.

Limites atuais: 24.000 caracteres, 600 nós, 12 níveis de profundidade e 8 atributos por elemento.

### Preservação do controle funcional

Botões HTML são declarativos: exigem `type="button"`, `aria-label` e um `data-nexus-event` da lista de eventos suportados. Podem também declarar `data-nexus-interaction="ID"` para selecionar um fluxo específico do componente. O Inspector apresenta os IDs e nomes dos fluxos ativos para evitar referências improvisadas. Quando o atributo é informado, o motor de interações filtra a execução para aquele ID; quando omitido, preserva-se a execução de todos os fluxos compatíveis com o evento, mantendo compatibilidade com marcações anteriores. Referências inexistentes ou desativadas são recusadas no runtime. Condições e ações continuam configuradas no editor de Comportamentos do NEXUS. Nenhum handler inline ou código arbitrário é aceito. O HTML personalizado só é habilitado para componentes do renderer de catálogo que declaram o slot `control`. O documento precisa conter exatamente um elemento `data-nexus-ui-slot="control"`. Esse elemento funciona como ponto de inserção do controle nativo produzido pelo renderer NEXUS; assim, a personalização altera a estrutura ao redor sem remover o controle, seus eventos, validação ou persistência. Componentes sem esse slot permanecem no renderer original até receberem um contrato próprio. A prévia do Inspector usa o mesmo renderer nativo em modo inerte e aplica o CSS personalizado validado no escopo isolado da instância.

### Fronteiras de segurança

O editor não executará JavaScript arbitrário. São rejeitados:
- `script`, `style`, `iframe`, SVG, formulários e controles HTML nativos;
- atributos de evento (`onclick`, `oninput` etc.), `style`, IDs e atributos não reconhecidos;
- URLs em `src` ou `href`, protocolos executáveis e conteúdo externo;
- seletores CSS globais, escapes de escopo e declarações fora da allowlist já aplicada ao CSS individual.

O HTML validado é somente uma estrutura declarativa. Quando o renderer for implementado, valores de `data-nexus-bind` deverão ser inseridos como texto (`textContent`), nunca interpretados como HTML. Ações e comportamentos deverão usar contratos declarativos ligados a operações NEXUS previamente registradas, sem `eval`, `Function`, módulos dinâmicos ou handlers inline.

### Compatibilidade

- A ausência de `customView` não altera documentos existentes.
- `ui.appearance.customCss` mantém o formato e o validador atuais.
- `props`, `value`, `dataPath`, ações e bindings existentes permanecem independentes do HTML personalizado.
- Tipos com renderizador legado não aceitam este contrato até receberem uma implementação própria.

## Próximas etapas

1. Revisar grupos de propriedades específicos por tipo para reduzir duplicações e ocultar campos irrelevantes sem remover funcionalidades.
2. Homologar no Foundry V14.360 os menus, Inspector, editor HTML, prévia, inserção do controle nativo e associação individual de botões a fluxos.
3. Avaliar contratos próprios para os componentes que ainda usam renderizador legado ou não declaram slot `control`.

## Validação

Os testes `sheet-editor-panels.test.mjs` e `floating-panel-design-contract.test.mjs` cobrem o registro, a geometria e os contratos visuais dos menus. `sheet-ui-document.test.mjs` cobre o schema opcional, a normalização, a gramática HTML permitida, os limites e a rejeição de conteúdo executável, URLs, atributos de evento, classes reservadas e vínculos inseguros. A homologação no Foundry permanece necessária para confirmar foco, empilhamento e comportamento em execução.

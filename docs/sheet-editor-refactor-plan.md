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

## Próximas etapas

1. Revisar os grupos de propriedades específicos por tipo para reduzir duplicações e ocultar campos irrelevantes sem remover funcionalidades.
2. Definir o modelo de documento do componente para HTML/CSS/JavaScript avançado, incluindo fronteiras entre conteúdo, bindings e eventos.
3. Definir política de segurança e compatibilidade com Foundry antes de permitir execução de código personalizado.
4. Implementar editor, prévia isolada, validação, histórico e persistência somente após o modelo e a política de segurança estarem definidos.
5. Homologar menus, Inspector e editor no Foundry V14.360.

## Validação

O teste `sheet-editor-panels.test.mjs` cobre registro, ordem, dimensões, limites de viewport e exceção da Biblioteca. `floating-panel-design-contract.test.mjs` verifica que a ficha e os contratos visuais continuam consumindo a fundação compartilhada. A homologação no Foundry permanece necessária para confirmar foco, empilhamento e comportamento em execução.

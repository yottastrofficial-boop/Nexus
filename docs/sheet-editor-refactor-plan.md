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

## Escopo desta etapa

Esta etapa centraliza os metadados e o cálculo de geometria e faz a ficha consumir o mesmo registro para montar a barra e abrir as janelas. Não redesenha ainda o conteúdo interno dos painéis nem altera o Inspector. Essa sequência reduz o risco de combinar refatoração estrutural com mudanças de UX e facilita validar os contratos existentes.

## Próximas etapas

1. Revisar e simplificar a hierarquia interna dos painéis sem remover controles funcionais.
2. Organizar o Inspector em Dados, Aparência e Avançado, preservando os contratos atuais de edição e seleção.
3. Definir o modelo de documento do componente para suportar HTML/CSS/JavaScript avançado sem comprometer vínculos e comportamento.
4. Implementar o editor, prévia isolada, validação, histórico e persistência somente após a definição do modelo e da política de segurança.
5. Homologar no Foundry V14.360.

## Validação

O teste `sheet-editor-panels.test.mjs` cobre registro, ordem, dimensões, limites de viewport e exceção da Biblioteca. `floating-panel-design-contract.test.mjs` verifica que a ficha e os contratos visuais continuam consumindo a fundação compartilhada. A homologação no Foundry permanece necessária para confirmar foco, empilhamento e comportamento em execução.

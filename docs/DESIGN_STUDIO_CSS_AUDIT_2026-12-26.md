# Auditoria de CSS do Estúdio de Aparência — 2026-12-26

## Escopo

A limpeza foi limitada à camada do Estúdio de Aparência incorporada ao final de `styles/nexus-actor-sheet-quality.css`. Nenhuma regra de ficha, Canvas, Biblioteca, componentes globais ativos ou tema foi alterada deliberadamente.

## Método

Foram comparados os seletores da camada com:
- `templates/apps/design-studio.hbs` e os oito partials de prévia;
- `scripts/apps/design-studio.js`;
- módulos centrais de perfil, temas, biblioteca, CSS personalizado e catálogo de componentes;
- testes específicos do Estúdio e do sistema visual.

Foram excluídos da remoção classes nativas do Foundry, estados dinâmicos, tokens, classes ativas do catálogo, classes de estilos globais e classes usadas nos partials. Seletores agrupados foram filtrados por ramo para preservar os seletores ainda utilizados.

## Resultado

- 33 classes antigas sem referência nos templates, scripts ou testes consultados foram identificadas.
- 78 regras e 98 ramos de seletores obsoletos foram removidos.
- Redução aproximada de 13,5 KB na camada do Estúdio.
- Regras compartilhadas com seletores ativos foram preservadas apenas com os ramos válidos.
- Nenhuma regra do CSS da ficha foi removida.

Classes removidas:
- `nexus-design-preview-card`
- `nexus-design-preview-top`
- `nexus-design-preview-dot`
- `nexus-design-preview-content`
- `nexus-design-preview-stats`
- `nexus-design-preview-progress`
- `nexus-design-preview-actions`
- `nexus-design-preview-note`
- `nexus-design-preview-components`
- `nexus-design-preview-sample`
- `nexus-design-preview-label`
- `nexus-design-preview-heading`
- `nexus-design-sample-panel`
- `nexus-design-sample-container`
- `nexus-design-sample-buttons`
- `nexus-design-sample-type`
- `nexus-design-sample-scroll`
- `nexus-design-sample-state`
- `nexus-design-category-filter`
- `nexus-design-catalog-item`
- `nexus-design-catalog-heading`
- `nexus-design-catalog-item-head`
- `nexus-design-catalog-sample`
- `nexus-design-catalog-button`
- `nexus-design-catalog-panel`
- `nexus-design-catalog-container`
- `nexus-design-catalog-highlight`
- `nexus-design-catalog-input`
- `nexus-design-studio-preview`
- `nexus-design-studio-nav`
- `nexus-design-studio-mark`
- `nexus-design-component-code`
- `nexus-design-component-global`

## Acessibilidade

- A busca do catálogo recebeu nome acessível explícito.
- Botões de categoria continuam sendo botões de alternância (não abas ARIA), com `aria-pressed`, agrupados semanticamente e ligados aos painéis por `aria-controls`.
- Cada painel tem nome acessível e papel de região.
- Botões icon-only da Biblioteca receberam nomes contextuais.
- O disclosure Importar/Exportar continua usando `<details>/<summary>` nativo; não foi adicionado `aria-expanded` redundante, pois o navegador já expõe o estado aberto/fechado.

## Limitações

A auditoria estática não substitui teste com leitor de tela, teclado e Foundry V14.360. A remoção foi protegida por teste de contrato para os seletores retirados e por testes de relação acessível entre controles e painéis.

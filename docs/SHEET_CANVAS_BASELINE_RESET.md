# Reinicialização da interface da ficha — NEXUS

**Direção vigente:** 06/12/2026  
**Base:** NEXUS 1.0.0.195  
**Objetivo:** manter a ficha e o Canvas como superfície central, removendo a interface antiga de ferramentas para reconstruir menus e botões posteriormente.

## Decisão

Remover a camada antiga de interface da ficha, incluindo:

- Barra .nexus-floating-tools e seus sete acessos.
- Portal .nexus-floating-ui, navegação flutuante de páginas e botão de adicionar layout.
- Janelas ApplicationV2 criadas por NexusPanelWindow, incluindo IDs por chave como layers, component, behavior, settings, style e aliases.
- Painéis-fonte ocultos data-tool-panel e contêineres .nexus-appearance-drawer.
- Menus contextuais antigos da ficha e do Canvas.
- Handlers, ciclo de vida, estado, templates e estilos que existiam exclusivamente para essa interface.

## O que permanece

- Ficha do Actor e janela nativa do Foundry.
- Canvas lógico de 800 × 800 px.
- Renderização dos componentes e grupos.
- Hierarquia canônica, visibilidade e bloqueio efetivo de grupos.
- Seleção, movimentação, redimensionamento, guias, encaixe, histórico e atalhos do Canvas.
- Interações próprias dos componentes e controles que fazem parte do conteúdo renderizado.
- Persistência, migrações, schemas, flags, IDs dos componentes, formatos de layout e serviços de domínio.
- Biblioteca Universal como aplicação independente e operações de arrastar conteúdo para o Canvas.

## Fronteiras

A remoção da interface não significa apagar os serviços de domínio que os futuros menus voltarão a utilizar. Operações como inserir componentes, editar propriedades, organizar camadas, alterar aparência, gerenciar aliases e configurar comportamentos devem permanecer onde forem independentes da interface. Os novos controles serão reconstruídos depois, com uma arquitetura nova e contratos explícitos.

## Restrições da migração

- Não alterar os dados persistidos dos Actors nem os schemas.
- Não renomear IDs de componentes, layouts, grupos ou referências.
- Não apagar a Biblioteca Universal nem o Library Store.
- Não remover controladores do Canvas por dependerem de botões antigos.
- Não declarar o Canvas validado apenas por testes estáticos; executar a validação manual no Foundry VTT 14.360.
- A main e o manifesto estável permanecem inalterados até revisão e autorização de integração.

## Critérios de aceite

- Nenhum .nexus-floating-tools, .nexus-floating-ui ou janela de ferramenta da ficha é criado.
- Nenhum painel data-tool-panel permanece no template.
- Nenhuma referência de ciclo de vida a NexusPanelWindow permanece na ficha.
- A ficha renderiza apenas a superfície Canvas, sem as barras antigas.
- Canvas mantém seleção, movimento, redimensionamento, rolagem/viewport, persistência e interações dos componentes.
- A Biblioteca Universal continua independente e pode transferir conteúdo para o Canvas.
- Testes automatizados cobrem a ausência da interface antiga e a ativação dos controladores do Canvas.

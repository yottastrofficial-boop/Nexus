# Plano de atualização — Estúdio de Aparência NEXUS

**Escopo:** redesenhar o Estúdio de Aparência em uma interface de três painéis, mantendo compatibilidade com Foundry VTT 14.360 e com os perfis NEXUS-DESIGN/5 e pacotes NEXUS-THEME/1.

## 1. Diagnóstico da implementação atual

A interface atual organiza a edição em abas horizontais (Paleta, Componentes, Biblioteca UI, Tipografia, Layout, Acessibilidade, CSS avançado e Preferências), com um editor principal e uma prévia lateral. Isso fragmenta tarefas relacionadas, exige alternância constante de abas e deixa a prévia separada dos controles do componente selecionado.

O código já contém recursos que devem ser preservados e reorganizados, não reescritos sem necessidade:
- Perfis globais e locais, escopos Campanha/Meu usuário, rascunho, prévia, salvar/descartar e restauração.
- Presets, paleta global, tipografia, densidade, raios, acessibilidade e diagnósticos de contraste.
- Personalização de cinco categorias gerais de interface e de cada tipo do catálogo de componentes.
- CSS validado por categoria e por componente, importação/exportação de perfil/tema e Biblioteca de Aparências.
- Catálogo de componentes, variantes, tamanhos e renderizadores de demonstração.

Problemas estruturais a resolver:
- As abas superiores transformam propriedades de aparência em destinos separados, em vez de categorias de personalização dentro de um mesmo fluxo.
- A prévia atual representa uma ficha inteira e uma sequência de cartões de amostra; não deixa claro qual componente está sendo editado.
- Biblioteca UI, estilos por categoria e CSS por componente estão em áreas diferentes, embora sejam facetas do mesmo objeto selecionado.
- Não existe um ponto único e evidente para aplicar um preset a todo o sistema ou substituir globalmente uma família de cores.
- A distribuição atual privilegia o formulário e comprime a prévia; falta uma hierarquia estável de seleção → visualização/edição → tipo de personalização.

## 2. Arquitetura visual pretendida

### Painel esquerdo — Componentes
- Árvore/lista pesquisável de componentes agrupados por família: ações, campos, seleção, estrutura, navegação, dados, feedback, sobreposições e exibição.
- Seleção persistente do componente que está sendo editado.
- Itens mostram nome e, quando útil, um ícone discreto; sem cartões individuais ou bordas em excesso.
- A seleção de uma família pode filtrar/expandir a lista, sem substituir o componente selecionado.
- O painel não deve conter propriedades de estilo.

### Painel central — Visualização e edição
- Prévia principal, ampla e contextual, do componente selecionado; demonstração muda de acordo com o tipo e seus estados.
- A prévia é interativa quando o componente comportar interação, mas não altera dados reais de Actors.
- Abaixo da prévia: editor de propriedades da personalização ativa (cores, estilo, dimensões, tipografia, estados, CSS etc.).
- CSS deve ser um modo de edição central, com validação, mensagens de erro, slots disponíveis e prévia imediata; não uma aba superior isolada.
- Evitar cartões aninhados: usar uma área de prévia e uma área de edição, separadas principalmente por espaçamento e hierarquia tipográfica.

### Painel direito — Tipos de personalização
Navegação vertical, com categorias claras:
1. **Temas:** presets oficiais e temas salvos/importados; aplicar um tema globalmente ou como base do componente atual.
2. **Cores:** paleta global do sistema, edição de tokens e ações para aplicar/redefinir cores de forma global.
3. **Estilos:** variantes, superfícies, bordas, raios, estados, densidade e dimensões.
4. **Tipografia:** família, escalas e hierarquia tipográfica.
5. **Layout:** espaçamento, altura dos controles e densidade.
6. **Acessibilidade:** contraste, foco e movimento reduzido.
7. **CSS:** editor de código contextual ao componente selecionado, com opção de CSS global apenas se houver escopo e validação próprios.
8. **Preferências:** destino Campanha/Meu usuário e permissões aplicáveis.
A seleção no painel direito muda o conjunto de controles mostrado abaixo da prévia; não muda o componente selecionado à esquerda.

## 3. Temas e personalização global
- Manter uma galeria de presets padrão como ponto de partida (os temas definidos em DESIGN_THEME_CHOICES).
- Selecionar um preset aplica sua base global ao perfil inteiro; variantes e CSS específicos de cada componente permanecem como exceções quando a opção de preservação está ativa.
- A paleta é global ao perfil; a ação **Restaurar paleta do tema** repõe apenas os tokens de cor do preset, sem descartar outras personalizações.
- Separar claramente três níveis: tema base, tokens globais e sobrescritas por componente.
- Definir precedência previsível: valores específicos do componente prevalecem sobre família/categoria; família prevalece sobre tokens globais; tokens globais prevalecem sobre o preset base.
- Antes de operações globais destrutivas, oferecer confirmação e opção de preservar sobrescritas existentes.
- Não alterar dados de personagem, documentos de campanha ou geometria do Canvas.

## 4. Revisão e correção de pendências antes da migração
1. Mapear cada controle atual para um dos três painéis e verificar se todos os handlers data-* continuam conectados.
2. Corrigir inconsistências de estado: seleção de componente, tipo de personalização ativo, troca de destino, prévia, rascunho e dirty state.
3. Garantir que o CSS global não seja confundido com CSS de componente; ambos precisam de validadores e escopos explícitos.
4. Verificar que a mudança de componente não descarte edições ainda não salvas.
5. Corrigir importação/exportação e migração sem quebrar NEXUS-DESIGN/5 e NEXUS-THEME/1.
6. Revisar responsividade e dimensões mínimas; em janelas estreitas, painéis laterais devem recolher/virar drawers sem quebrar a edição.
7. Remover a navegação horizontal superior antiga após a equivalência funcional de todos os recursos.
8. Conferir contraste, foco por teclado, navegação, leitores de tela e movimento reduzido.
9. Não carregar fontes externas nem depender de serviços externos.
10. Testar no Foundry V14.360; testes de unidade/contrato não substituem homologação visual.

## 5. Sequência de implementação
### Etapa A — Inventário e contratos
- Registrar o mapeamento de funcionalidades, eventos, caminhos de perfil e persistência.
- Criar testes de contrato para seleção do componente, troca de categoria de personalização, precedência de tema e ações globais.
- Não modificar main, manifesto de release ou versão estável.

### Etapa B — Nova estrutura de três painéis
- [x] Reorganizar o Handlebars em painel esquerdo, centro e painel direito.
- [x] Introduzir estado explícito selectedComponentType e selectedCustomization.
- [x] Preservar as rotas de eventos de seleção e troca de categoria.
- [x] Tornar a prévia do componente uma região permanente do painel central, independente da categoria selecionada.
- [ ] Validar os contratos de renderização e interação no Foundry V14.360.

### Etapa C — Editores contextuais
- [x] Consolidar paleta, variantes/estilos, tipografia, layout, acessibilidade e preferências no fluxo central.
- [x] Manter seleção de componente à esquerda e remover a seleção duplicada da navegação direita.
- [x] Colocar variante/tamanho em Estilos e CSS específico do componente na categoria CSS.
- [x] Exibir apenas os controles da categoria selecionada, mantendo a prévia do componente visível.
- Integrar editor CSS contextual com validação e atualização ao vivo.
- Remover cartões duplicados e prévias repetidas.

### Etapa D — Temas e operações globais
- Galeria de presets e Biblioteca de Aparências no painel direito.
- Aplicação global de tema e paleta com confirmação, preservação opcional de sobrescritas e feedback claro.
- Aplicação local ao componente selecionado sem afetar os demais.

### Etapa E — Revisão e homologação
- Executar suíte completa e validar pacote.
- Corrigir erros de console, acessibilidade, layout, foco, persistência e compatibilidade.
- Homologar visualmente no Foundry V14.360 em janela ampla e estreita.
- Só então retirar o status Draft e considerar integração.

## 6. Critérios de aceite
- Não há abas horizontais superiores de Paleta/Tipografia/Layout etc.
- Os três painéis têm papéis distintos e permanecem visíveis em janela ampla.
- Selecionar um componente à esquerda atualiza a prévia central e os editores contextuais.
- Selecionar Temas/Cores/Estilos/etc. à direita altera somente o editor central, sem perder a seleção do componente.
- Aplicar um preset ou paleta global altera todos os componentes abrangidos e informa o que será sobrescrito.
- Sobrescritas locais são preservadas quando a opção correspondente for escolhida.
- CSS global e CSS de componente são separados, validados e escopados.
- Rascunho, prévia, salvar, descartar, importação, exportação e Biblioteca continuam funcionando.
- Nenhum dado de Actor ou conteúdo de campanha é alterado pela personalização.
- A aparência segue a direção visual do desenho: três áreas claras, superfícies discretas, poucos contêineres e foco no componente.
- Foundry V14.360 aprovado antes do merge.

## 7. Restrições de escopo
- Trabalhar na branch feature/sheet-ui-component-library e na PR #319.
- Não atualizar main, manifest.json, system.json para nova versão ou release nesta etapa.
- Não usar Playwright.
- Não introduzir dependências externas, scripts executáveis de tema ou URLs remotas.
- Não reimplementar os serviços de perfil/tema sem demonstrar necessidade.
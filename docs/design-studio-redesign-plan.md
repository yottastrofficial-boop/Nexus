# Plano de atualização — Estúdio de Aparência NEXUS

**Escopo:** redesenhar o Estúdio de Aparência em uma interface de três painéis, mantendo compatibilidade com Foundry VTT 14.360 e com os perfis NEXUS-DESIGN/5 e pacotes NEXUS-THEME/1.

## 1. Diagnóstico da implementação atual

A interface atual organiza a edição em abas horizontais (Paleta, Componentes, Biblioteca UI, Tipografia, Layout, Acessibilidade, CSS avançado e Preferências), com um editor principal e uma prévia lateral. Isso fragmenta tarefas relacionadas, exige alternância constante de abas e deixa a prévia separada dos controles do componente selecionado.

O código já contém recursos que devem ser preservados e reorganizados, não reescritos sem necessidade:
- Perfis globais e locais, escopos Campanha/Meu usuário, rascunho, prévia, salvar/descartar e restauração.
- Presets, paleta global, tipografia, densidade, raios, acessibilidade e diagnósticos de contraste.
- Personalização de cinco categorias gerais de interface, dos 62 tipos com renderizador independente e das instâncias selecionadas no Inspetor.
- CSS validado por categoria, tipo de componente e instância, importação/exportação de perfil/tema e Biblioteca de Aparências.
- Campo de texto e tabela legados permanecem nos renderizadores especializados da ficha; não são tratados como componentes do novo runtime.
- Catálogo de componentes, variantes, tamanhos e renderizadores de demonstração.

Problemas estruturais a resolver:
- As abas superiores transformam propriedades de aparência em destinos separados, em vez de categorias de personalização dentro de um mesmo fluxo.
- A prévia atual representa uma ficha inteira e uma sequência de cartões de amostra; não deixa claro qual componente está sendo editado.
- Biblioteca UI, estilos por categoria e CSS por componente estão em áreas diferentes, embora sejam facetas do mesmo objeto selecionado.
- A distribuição anterior privilegiava o formulário e comprimia a prévia; a nova hierarquia seleção → visualização/edição → tipo de personalização já foi implementada.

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
1. **Temas e cores:** presets oficiais, paleta global e Biblioteca de Aparências.
2. **Estilos:** variantes e tamanhos do componente selecionado, além das superfícies, bordas, raios e estados das categorias gerais.
3. **Tipografia:** família, escalas e hierarquia tipográfica.
4. **Layout:** espaçamento, altura dos controles e densidade.
5. **Acessibilidade:** contraste, foco e movimento reduzido.
6. **CSS:** editor de código do componente selecionado e CSS global por categoria, com validadores e escopos separados.
7. **Preferências:** destino Campanha/Meu usuário e permissões aplicáveis.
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
- [x] Registrar o mapeamento de funcionalidades, eventos, caminhos de perfil e persistência.
- [x] Criar testes de contrato para seleção do componente, troca de categoria de personalização e preservação de exceções ao aplicar preset.
- [x] Não modificar main, manifesto de release ou versão estável.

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
- [x] Integrar editor CSS contextual por tipo e por categoria, com validação e atualização ao vivo.
- [x] Corrigir o handler do CSS global por categoria, que estava presente no template mas não era processado pelo controlador.
- [x] Remover cartões duplicados, prévias repetidas e regras CSS antigas da galeria/abas horizontais.

### Etapa D — Temas e operações globais
- [x] Galeria de presets no editor central e Biblioteca de Aparências na seção Temas e cores.
- [x] Aplicação global do preset com opção de preservar ou redefinir variantes e CSS específicos por componente.
- [x] Edição global da paleta e restauração independente das cores do preset.
- [x] Aplicação de variante e tamanho padrão por tipo, preservando sobreposições explícitas de cada instância.
- [x] Migração dos valores antigos `standard`/`medium` para herança do perfil, preservando escolhas explicitamente diferentes e permitindo novas escolhas explícitas.
- [x] Emissão das regras CSS de todas as variantes/tamanhos; a seleção efetiva do runtime decide qual regra se aplica.
- [x] CSS por tipo limitado aos 62 componentes com renderizador independente; campo de texto e tabela legados continuam com seus renderizadores especializados.
- [x] Editor de CSS individual no Inspetor, validado e escopado ao ID da instância.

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
- Aplicar um preset ou editar a paleta global altera o perfil inteiro; a opção de preservação deixa explícito quais exceções por componente permanecem.
- Sobrescritas locais são preservadas quando a opção correspondente for escolhida.
- CSS global por categoria, CSS por tipo e CSS por instância são separados, validados e escopados.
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
## 8. Estado implementado após a etapa de refinamento (2026-12-24)
Somente o que foi realmente feito; nada abaixo foi validado em renderização real.
- **Estados de edição:** a prévia é aplicada a cada edição (sem botão Aplicar). Rodapé ao vivo: *Salvo*, *Prévia aplicada · não salvo*, *Rascunho · CSS inválido não aplicado*. Salvar/Descartar desabilitados quando salvo; salvar bloqueado com CSS inválido pendente; fechar com alterações pede confirmação (`close()` do Estúdio).
- **Inspetor:** "Herdar do perfil (valor)" mostra o valor efetivo e é atualizado quando o perfil muda (`nexusDesignApplied`).
- **Responsividade:** o layout do Estúdio usa `@container` pela largura da janela (850px e 600px).
- **Métricas:** alturas de campo, botão e checkbox seguem os tokens `--nexus-menu-*` (regras antigas com `!important` fixo foram corrigidas); raios fora da escala removidos. Contrato em `tests/menu-metrics-tokens.test.mjs`.
- **Não alterado:** estrutura de três painéis, cascata de seis níveis, serviços de perfil, contratos NEXUS-DESIGN/5 e NEXUS-THEME/1.
- **Pendente de homologação no Foundry V14.360:** janelas larga, média e estreita; efeito visual de raio/altura; indicadores e confirmação; herança viva; painéis flutuantes de 400px (regras ainda por `@media` da tela).

## 9. Etapa 1 — rede de segurança (testes; sem mudança de comportamento)
- `tests/design-studio-component-contract.test.mjs`: contrato por componente dos 22 itens do catálogo (navegação, prévia, controles tipados por propriedade, vínculo controle↔rascunho, contrato de opções/normalização, efeito no adaptador de `design-system.js`) mais verificações de metadados e de slots.
- `tests/helpers/handlebars-subset.mjs`: interpretador mínimo do subconjunto de Handlebars usado por `design-studio.hbs`. **Não é Handlebars nem navegador**: verifica o markup emitido para um contexto, não layout, CSS, foco ou comportamento no Foundry. Construtos fora do subconjunto lançam erro.
- Lacunas conhecidas ficam fixadas nos testes (tamanhos `large` no metadado de 4 componentes cujo `size` só aceita small/medium, estado `default` ausente em `progress`, slots só no template ou só no catálogo). Corrigir uma delas exige atualizar a lista, de propósito.
- Nenhum arquivo de produção, CSS ou template foi alterado. Homologação no Foundry V14.360 continua manual e pendente.


## 10. Etapa 4 — hierarquia visual do espaço de trabalho
- [x] Identificação discreta do Estúdio e do escopo global no cabeçalho.
- [x] Manter o catálogo de componentes no painel esquerdo, sem controles de estilo nesse painel.
- [x] Manter a prévia e as propriedades do componente no painel central.
- [x] Mover os editores contextuais das categorias para o painel central, abaixo da prévia.
- [x] Manter no painel direito somente a navegação entre tipos de personalização.
- [x] Mover a seleção do tema base para a seção Temas e cores, junto das operações de paleta.
- [x] Ajustar as proporções das três colunas e os pontos de quebra para a largura real da janela.
- [x] Adicionar contrato automatizado para a hierarquia e a localização dos controles.
- [ ] Verificar visualmente em Foundry V14.360 (janelas larga, média e estreita).
- [ ] Homologar navegação por teclado, foco e persistência após alternar componente/categoria.

### Complemento da Etapa 4 — estilos globais por família
- [x] Implementar a categoria **Estilos** com edição global das cinco famílias de interface: fundo, texto, borda, tipo/espessura da borda e raio.
- [x] Fornecer ao template os metadados das famílias e as opções de estilo de borda.
- [x] Reativar o contexto usado pelos editores de CSS global por categoria, que dependiam da lista de famílias.
- [ ] Homologar no Foundry a aplicação visual das cinco famílias e a persistência de seus valores.


## 11. Etapa E — endurecimento de interação e revisão automatizada
- [x] Restaurar o foco do teclado no componente selecionado após a renderização da prévia, evitando que a navegação por teclado volte ao início da janela.
- [x] Adicionar contrato automatizado para a restauração de foco.
- [ ] Verificar foco, ordem de tabulação e estados acessíveis no Foundry V14.360.
- [ ] Verificar a navegação completa entre componentes e categorias com mouse e teclado.
- [ ] Verificar persistência após salvar, descartar, fechar e reabrir o Estúdio.
- [ ] Inspecionar console e comportamento visual em janelas ampla, média e estreita.
- [ ] Corrigir problemas encontrados na homologação antes de retirar Draft das PRs.

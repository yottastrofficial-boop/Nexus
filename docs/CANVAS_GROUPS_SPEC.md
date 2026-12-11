# Especificação técnica — Grupos compostos do Canvas

**Estado:** especificação aprovada para implementação incremental  
**Escopo:** editor de fichas do Foundry VTT V14  
**Decisões do usuário:** quatro modos; destaque sutil dos membros; biblioteca para componentes e grupos.

## 1. Objetivo

Evoluir os grupos do Canvas para uma ferramenta de composição visual versátil, previsível e personalizável, sem comprometer as mecânicas, os dados dos Actors, os layouts existentes ou a liberdade do modo livre.

O grupo é uma estrutura de organização e apresentação. Não é uma imagem única, não funde seus componentes e não altera o significado funcional dos componentes.

## 2. Auditoria da implementação existente

A base já contém:
- Hierarquia de grupos por `parentGroupId`, com componentes diretamente associados por `componentIds`.
- Proteção contra ciclos e referências inválidas na hierarquia.
- Tipos de grupo `folder`, `container` e `section`.
- Modos persistidos `free`, `horizontal`, `vertical` e `grid`.
- Renderização de uma superfície independente para cada grupo.
- Inspector com propriedades de nome, grupo superior, tipo, layout, espaçamento, preenchimento, colunas, alinhamento, título, cabeçalho e aparência.
- Salvamento de componentes e grupos na biblioteca pessoal do usuário.
- Importação/exportação de composições e recriação de IDs ao inserir grupos salvos em outro Canvas.

Arquivos centrais identificados:
- `scripts/core/group-hierarchy.js`
- `scripts/core/group-composition.js`
- `scripts/sheets/canvas-group-rendering.js`
- `scripts/sheets/actor-sheet-v1.0.0.js`
- `scripts/sheets/actor-sheet-listeners.js`
- `scripts/sheets/library-view.js`
- `templates/actors/actor-sheet.hbs`
- `styles/nexus-v1.0.0.css`
- `tests/validate-package.mjs`

A existência dessas rotinas não comprova que todos os fluxos estejam corretos no Foundry real. A auditoria de código deve ser complementada por testes funcionais.

## 3. Princípios invariáveis

1. **Compatibilidade:** layouts antigos continuam abrindo sem exigir conversão destrutiva.
2. **Identidade:** IDs de grupos e componentes permanecem estáveis durante edição normal.
3. **Independência:** componentes continuam editáveis e funcionais individualmente.
4. **Separação:** regras e dados do Actor não são modificados por operações visuais.
5. **Geometria:** redimensionar um grupo não escala seus filhos automaticamente.
6. **Superfície única:** o grupo desenha o fundo e a borda compartilhados; membros não duplicam bordas por padrão.
7. **Exceções explícitas:** estilos individuais configurados pelo usuário são preservados.
8. **Hierarquia segura:** um componente pertence diretamente a no máximo um grupo; grupos não podem conter ciclos.
9. **Persistência segura:** alterações são salvas por operações explícitas, com histórico e sem gravações por frame.
10. **Desempenho:** seleção e movimento não devem reconstruir a ficha inteira desnecessariamente.
11. **Resize:** as bordas e os cantos reais da superfície do grupo são as áreas de redimensionamento; o quadro muda sem escalar os filhos.

## 4. Modelo conceitual

Manter dois eixos independentes:

### 4.1 Tipo visual/semântico do grupo (`kind`)

- `folder`: agrupamento organizacional, sem superfície visual obrigatória.
- `container`: superfície compartilhada, sem cabeçalho obrigatório.
- `section`: seção com cabeçalho opcional, título e possibilidade futura de recolhimento.

### 4.2 Organização interna (`layoutMode`)

- `free`: posições manuais independentes.
- `horizontal`: pilha horizontal.
- `vertical`: pilha vertical.
- `grid`: grade configurável.

Na interface, horizontal e vertical serão apresentados como o modo **Pilha**, com seletor de direção. A **Seção** será um preset de apresentação/estrutura, não um algoritmo geométrico separado: uma seção pode organizar o conteúdo em modo livre, pilha ou grade. Essa separação evita duplicar o motor de layout.

### 4.3 Estrutura persistida proposta

Exemplo ilustrativo (campos opcionais só são persistidos quando configurados):

```js
{
  id: "grp-stable-id",
  name: "Atributos",
  parentGroupId: "",
  componentIds: ["cmp-for", "cmp-des"],
  kind: "container",
  layoutMode: "grid",
  columns: 2,
  gap: 8,
  padding: 12,
  align: "center",
  showHeader: false,
  title: "Atributos",
  backgroundColor: null,
  borderColor: null,
  borderRadius: 8,
  collapsed: false,
  order: ["cmp-for", "cmp-des"]
}
```

O exemplo é um contrato-alvo, não uma ordem para substituir imediatamente os objetos existentes. A implementação deve preservar campos legados desconhecidos e normalizar apenas valores conhecidos.

A implementação pode armazenar um campo opcional `manualBounds: { x, y, w, h }` para registrar uma superfície de grupo expandida manualmente. Esse quadro é independente da geometria dos componentes: nunca redimensiona nem reposiciona os filhos. Os campos legados `x`, `y`, `w` e `h` continuam representando os limites resolvidos para renderização; não devem ser tratados como fonte exclusiva de geometria manual. Ao mover o grupo, o quadro manual acompanha o mesmo deslocamento. Ao mover/redimensionar membros ou alterar o conteúdo estrutural do grupo, o quadro manual afetado é descartado e os limites voltam a acompanhar o conteúdo. Na Biblioteca, o quadro é serializado em coordenadas relativas à composição e convertido novamente ao inserir. A origem dos layouts automáticos (layoutOrigin) também deve ser convertida para coordenadas relativas e restaurada na inserção, duplicação ou colagem; preservar apenas o quadro visual não é suficiente para manter a posição de uma Pilha ou Grade.


## 5. Comportamento dos quatro modos

### 5.1 Livre

- Componentes conservam coordenadas e dimensões próprias.
- Grupo acompanha os limites reais dos descendentes visíveis.
- Mover o grupo move todos os descendentes pelo mesmo deslocamento.
- Mover um membro move apenas esse membro; o limite do grupo é recalculado.
- Redimensionar a superfície do grupo não altera as dimensões dos membros.
- Propriedades exibidas: nome, hierarquia, preenchimento visual, fundo, borda, raio e comportamento de seleção.

### 5.2 Pilha

- Distribuição em uma direção: horizontal ou vertical.
- Espaçamento uniforme configurável.
- Alinhamento transversal: início, centro, fim ou preencher (preencher pode ser habilitado quando a geometria dos componentes suportar).
- Ordem dos membros determinística e editável.
- Arrastar um membro pode alterar sua posição na ordem; não deve provocar deslocamentos imprevisíveis.
- Propriedades exibidas: direção, espaçamento, preenchimento, alinhamento, ordem e dimensionamento.
- Ao voltar para Livre, preservar a última geometria calculada como novas coordenadas manuais.

### 5.3 Grade

- Colunas configuráveis (limite inicial: 1–12).
- Linhas calculadas automaticamente.
- Espaçamento horizontal e vertical configuráveis.
- Alinhamento dentro das células.
- Ordem de leitura previsível: esquerda para direita e de cima para baixo.
- Componentes de tamanhos diferentes são alinhados sem serem escalados.
- Futuros spans de linha/coluna devem ser adicionados somente após o caso básico estar estável.

### 5.4 Seção

- Cabeçalho com título opcional.
- Superfície compartilhada e hierarquia visual clara.
- Conteúdo pode usar Livre, Pilha ou Grade.
- Recolher/expandir é estado de apresentação; não exclui, desativa nem altera os dados dos filhos.
- A seção recolhida deve manter uma área de cabeçalho clicável e um indicador de estado.
- Não impor cabeçalho ou fundo quando o usuário os desativar.

## 6. Inspector de grupo

O Inspector deve ser contextual e mostrar apenas opções relevantes.

### Geral
- Nome.
- Grupo superior (com prevenção de ciclos).
- Tipo: Pasta, Container ou Seção.

### Organização
- Livre / Pilha / Grade / Seção (presets claros).
- Para Pilha: direção horizontal/vertical.
- Para Grade: colunas e alinhamentos.
- Espaçamento e preenchimento.
- Ordem dos membros.

### Aparência
- Fundo: herdado / personalizado / transparente.
- Borda: herdada / personalizada / nenhuma.
- Espessura, cor e raio quando aplicáveis.
- Cabeçalho e título apenas para Seção.
- Controles de restauração por propriedade.

### Conteúdo
- Lista hierárquica de membros.
- Reordenar, selecionar, remover do grupo e adicionar seleção.
- A remoção do grupo não exclui o componente.
- Ações de duplicar, desagrupar e salvar na biblioteca.

### Avançado
- IDs técnicos e estado de compatibilidade somente leitura.
- Não expor campos internos sem utilidade cotidiana.

Evitar campos redundantes, opções sem efeito no modo atual e controles genéricos sem explicação. Agrupar configurações avançadas em seções recolhíveis.

## 7. Seleção e feedback visual

Padrão aprovado: **destaque sutil**, aplicado à borda real dos elementos.

- Sem seleção: superfície do grupo discreta, sem contornos permanentes em cada filho.
- Card selecionado: alterar somente a cor da borda real; não mudar o preenchimento, o texto, a espessura da borda nem adicionar outline ou brilho externo.
- Membros de um grupo: manter o fundo compartilhado da superfície; estilos individuais explicitamente configurados continuam prevalecendo.
- Grupo selecionado: destacar somente a borda real da superfície do grupo, sem um segundo contorno.
- Subgrupos: destacar apenas a hierarquia relevante; evitar contornos concorrentes excessivos.
- Resize: detectar as oito direções diretamente nas bordas e cantos da superfície, como nos cards; não criar botões ou alças visuais separadas.
- Hover: realce leve, sem competir com seleção ativa.
- Cores devem derivar dos tokens do tema, com contraste acessível.
- Em modo de jogo, nenhuma borda de edição ou guia deve aparecer.

A camada de seleção deve ser visual e independente da renderização funcional dos componentes.

## 8. Biblioteca pessoal: componentes e grupos

A decisão é manter ambos os fluxos.

### 8.1 Componentes

Salvar configuração reutilizável do componente, preservando tipo, aparência, conteúdo inicial intencional, caminhos de propriedades e interações permitidas. Não salvar identidade do Actor nem valores dinâmicos do personagem como se fossem parte do modelo.

### 8.2 Grupos

Salvar snapshot completo e autocontido:
- Grupo raiz e subgrupos.
- Ordem e relações hierárquicas.
- Modos de layout e configurações visuais.
- Componentes e configurações reutilizáveis.
- Referências internas remapeáveis.

Ao inserir:
- Gerar novos IDs para todos os componentes e grupos.
- Remapear referências internas.
- Posicionar a composição em uma área livre do Canvas.
- Preservar a geometria relativa.
- Não sobrescrever componentes já existentes.
- Registrar uma única operação no histórico.

### 8.3 Organização da Biblioteca

Em Assets → Meus itens, separar claramente:
- Componentes salvos.
- Grupos salvos.

Cada cartão deve ter prévia, nome, quantidade de membros e ações: adicionar, visualizar, duplicar, renomear, exportar e excluir. Pesquisa e filtros devem abranger os dois tipos. A ação de salvar deve mudar a Biblioteca para Meus itens e atualizar a lista imediatamente, mesmo quando o painel ainda não estava montado.

A persistência deve continuar no escopo do usuário, não no Actor, salvo decisão futura explícita.

## 9. Desempenho e interação

- Movimento contínuo atualizado por `requestAnimationFrame`.
- Geometria calculada uma vez por frame no máximo, com cache de retângulos.
- Persistência somente ao concluir gesto ou alteração de propriedade.
- Histórico registra uma transação por gesto, não por frame.
- Alterações no Inspector atualizam apenas o grupo e a prévia necessária.
- Não reconstruir todo o DOM da ficha para cada mudança de gap, cor ou seleção.
- Usar delegação de eventos e limpar listeners/observers ao fechar ou re-renderizar.
- Evitar observers duplicados e consultas globais repetidas.
- Respeitar prefers-reduced-motion; animações curtas e opcionais.
- Grupos grandes devem degradar com elegância; não introduzir animações ou sombras pesadas em cada membro.

## 10. Compatibilidade e migração

- `free`, `horizontal`, `vertical` e `grid` existentes continuam válidos.
- `folder`, `container` e `section` continuam válidos.
- Campos desconhecidos são preservados.
- Valores inválidos são normalizados em memória com fallback seguro.
- Não executar migração persistente em `_prepareContext()`.
- Se uma migração se tornar necessária, usar o Migration Manager, com versão, idempotência, registro e teste de repetição.
- A troca de modo não deve apagar cores, títulos ou configurações não aplicáveis; devem permanecer armazenadas e voltar a valer quando o modo for reativado.

## 11. Etapas de implementação

### Etapa 0 — Caracterização e diagnóstico
- Registrar snapshots de layouts atuais e cenários de regressão.
- Mapear todos os leitores/escritores de grupos e biblioteca.
- Reproduzir o problema de salvar grupo e de exibição em Meus itens.
- Identificar atualizações de DOM e cálculos geométricos durante arraste.
- Não alterar dados persistidos nesta etapa.

**Saída:** relatório de causa-raiz e testes reproduzíveis.

### Etapa 1 — Seleção e apresentação
- Refinar estados de seleção de grupo/membro.
- Implementar contornos sutis de membros relacionados.
- Consolidar uma superfície por grupo e remover bordas duplicadas.
- Garantir que modo de jogo não exiba affordances de edição.

**Aceite:** seleção individual, múltipla, grupo, subgrupo e modo de jogo aprovados.

### Etapa 2 — Inspector contextual
- Reorganizar o Inspector em Geral, Organização, Aparência, Conteúdo e Avançado.
- Exibir controles condicionais ao modo.
- Adicionar restauração/herança por propriedade.
- Evitar render completo a cada alteração simples.

**Aceite:** nenhuma propriedade irrelevante aparece; alterações persistem após fechar e reabrir a ficha.

### Etapa 3 — Motor de layout
- Estabilizar Livre sem alterar comportamento existente.
- Consolidar Pilha horizontal/vertical.
- Refinar Grade.
- Adicionar comportamento visual de Seção e recolhimento.
- Definir reordenação, alinhamento, preenchimento e transição entre modos.
- Testar idempotência: recalcular layout repetidamente não deve deslocar componentes progressivamente.

**Aceite:** layouts previsíveis, reversíveis e sem escala involuntária dos filhos.

### Etapa 4 — Biblioteca pessoal
- Corrigir ciclo de vida do painel e atualização imediata.
- Separar Componentes e Grupos.
- Adicionar prévias e ações de gerenciamento.
- Garantir clonagem, remapeamento de IDs e posicionamento ao inserir.
- Testar importação/exportação e compatibilidade com pacotes antigos.

**Aceite:** salvar → visualizar → fechar ficha → reabrir → inserir em outro layout funciona sem perda ou colisão de IDs.

### Etapa 5 — Desempenho
- Medir arraste, seleção e alterações do Inspector com grupos pequenos, médios e grandes.
- Otimizar cálculos e renderização com cache e atualização por frame.
- Reduzir efeitos e repaints desnecessários.
- Verificar limpeza de listeners, observers e estado temporário.

**Aceite:** interação suave em Canvas com múltiplos grupos, sem regressões de seleção ou salvamento.

### Etapa 6 — Validação e release
- Testes automatizados de hierarquia, composição, layout, biblioteca e migração.
- Testes de regressão de componentes, propriedades, interações, temas e layouts antigos.
- Teste real no Foundry VTT V14.
- Verificar atualização sobre a versão anterior e instalação limpa.
- Atualizar changelog, documentação e pacote.

**Aceite:** não publicar como validado no Foundry sem executar teste real nessa plataforma.

## 12. Matriz mínima de testes

- Grupo livre vazio, com um membro e com muitos membros.
- Pilha horizontal e vertical com tamanhos diferentes.
- Grade com quantidade não divisível pelo número de colunas.
- Seção com/sem título, recolhida/expandida.
- Grupo dentro de grupo, reparenting e prevenção de ciclo.
- Mover membro, grupo e subgrupo.
- Redimensionar superfície sem escalar filhos.
- Alterar layout e voltar para Livre sem perda de geometria.
- Seleção individual, múltipla, grupo e subgrupo.
- Componente com estilo individual dentro de grupo.
- Salvar componente e grupo; reabrir ficha; adicionar em outro layout.
- Duplicar, renomear, exportar, importar e excluir itens da biblioteca.
- IDs remapeados sem referências quebradas.
- Undo/redo e persistência após reabrir.
- Layout antigo sem campos novos.
- Modo de jogo sem controles de edição.
- Múltiplas fichas e múltiplas janelas.
- Teste de desempenho com 1, 10 e 30 grupos e 100+ componentes.

## 13. Fora do escopo inicial

- Layout responsivo baseado em breakpoints e reflow por largura da ficha.
- Spans arbitrários de linhas/colunas e layouts tipo masonry.
- Animações elaboradas e transições complexas.
- Sincronização colaborativa em tempo real entre usuários.
- Marketplace ou compartilhamento remoto de bibliotecas.
- Arrastar cards para fora do Canvas e soltá-los no chat, Biblioteca ou outros destinos. Essa extensão deve ser planejada sobre os adaptadores e o pipeline de transferência da Biblioteca, sem acoplar o Canvas diretamente a cada destino.

Esses recursos podem ser avaliados depois que o modelo básico estiver estável.

## 14. Critério de sucesso

O editor deve permitir ao usuário começar com uma composição livre e evoluir para pilhas, grades e seções sem perder componentes, dados, identidade ou controle. Personalização não pode significar imprevisibilidade: cada opção deve ter efeito claro, reversível, persistente e coerente com o modo escolhido.


## 15. Contratos de integridade estrutural — revisão 1.0.0.228

A implementação deve manter separadas três representações que não são intercambiáveis:

- **Seleção visual:** componentes atualmente destacados no Canvas.
- **Seleção estrutural:** grupos explicitamente selecionados e componentes independentes.
- **Membros visíveis:** elementos que participam dos limites e da apresentação visual das superfícies.

A seleção estrutural é resolvida por unidades independentes. Quando um grupo e um de seus descendentes estão selecionados simultaneamente, o grupo ancestral representa a subárvore inteira para operações de movimento e reparentamento. Componentes já contidos nessa subárvore não podem ser processados novamente como elementos avulsos.

O renderer deve fornecer índices distintos para membros estruturais e membros visíveis. Operações que movem uma composição incluem também membros ocultos; geometria visual exclui componentes e subgrupos ocultos por herança. A visibilidade nunca deve remover membros da estrutura persistida.

Bloqueio é herdado pela hierarquia. Movimento, reparentamento e reordenação devem validar o estado efetivo do elemento e de seus ancestrais/descendentes antes de alterar a composição. Uma operação estrutural não pode contornar o bloqueio por ser iniciada pela árvore de camadas ou pelo teclado.

Toda mudança de pai deve validar ciclos independentemente da posição escolhida (inside, before ou after). Operações de desagrupamento que removem simultaneamente pai e filho validam somente as relações que sobrevivem à transformação.

A normalização persistida deve reparar IDs de grupo ausentes/duplicados, referências de pai inválidas e ciclos de forma determinística e idempotente. A primeira ocorrência de um ID duplicado mantém a identidade original; referências existentes continuam apontando para essa primeira ocorrência. Diagnósticos de reparação devem permanecer disponíveis para testes e futuras ferramentas de manutenção.

Duplicação, colagem e inserção da Biblioteca selecionam as raízes da composição criada, não o primeiro item do array de grupos. Menus contextuais devem calcular a disponibilidade das operações a partir das unidades estruturais, e ações de edição não devem aparecer no modo de jogo.

Esses contratos preservam a arquitetura de superfícies independentes e a hierarquia lógica por parentGroupId; não introduzem containers DOM reais nem coordenadas locais nesta etapa.


## 16. Seleção estrutural e geometria real — refatoração

A identidade de um grupo selecionado é independente do conjunto de componentes destacados. A seleção visual pode ser parcial ou estar temporariamente desatualizada; operações estruturais devem resolver o conteúdo completo do grupo pela hierarquia canônica. Ao agrupar vários grupos, somente as raízes selecionadas são movidas para o novo pai, preservando intactas as relações internas dos subgrupos. Ao desagrupar, IDs de grupos explicitamente selecionados têm prioridade sobre a seleção visual de seus componentes.

A geometria inicial das superfícies deve ser medida no espaço de coordenadas do Canvas a partir dos retângulos efetivamente renderizados pelo navegador, compensando escala/zoom. Não se deve inferir dimensões finais apenas pela leitura de strings CSS inline. Alterações de tamanho dos componentes devem invalidar e recalcular os limites dos grupos e ancestrais, sem exigir movimento manual. Observadores geométricos são temporários, devem ser desconectados no fechamento da ficha e nunca devem gravar o layout por frame.


## 17. Integridade da composição visual aninhada — correção

O cálculo dos limites de uma nova composição deve considerar os quadros manuais de todos os grupos pertencentes às subárvores selecionadas, não somente os quadros dos grupos-raiz selecionados. Isso evita ignorar expansões válidas de subgrupos ao criar um novo ancestral.

A ordem de pintura das superfícies deve ser determinística em toda renderização. Superfícies reutilizadas no DOM precisam ser reordenadas explicitamente em ordem hierárquica (ancestrais antes dos descendentes). Não se pode depender da ordem histórica de criação/inserção dos nós: grupos pai e filho podem compartilhar o mesmo nível de empilhamento, e o fundo opaco do pai não pode cobrir as bordas dos subgrupos.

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
- Renderização de uma superfície visual por grupo, como elemento independente no Canvas; componentes permanecem filhos diretos do Canvas. A hierarquia é lógica e não corresponde atualmente a containers DOM aninhados.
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

### 2.1 Tentativa experimental de containers DOM — 1.0.0.231 (revertida)

A versão 1.0.0.231 tentou representar a hierarquia persistida por wrappers DOM aninhados e mover os componentes para dentro desses wrappers. A alteração provocou uma regressão grave de renderização: componentes desapareciam ou eram exibidos de forma intermitente durante a atualização da ficha.

O hotfix 1.0.0.232 reverteu essa abordagem. Portanto, o comportamento descrito nesta subseção é histórico e **não representa a arquitetura atual**.

Estado atual:
- A hierarquia continua persistida por `parentGroupId` e `componentIds`.
- Os componentes permanecem filhos diretos do Canvas.
- O renderer cria superfícies visuais independentes para os grupos.
- As superfícies são calculadas a partir dos descendentes visíveis.
- Não há wrappers DOM aninhados, coordenadas locais de container nem clipping de conteúdo.

Qualquer nova tentativa de containers DOM deve ser desenvolvida isoladamente, com validação de posicionamento, camadas, hit-testing, seleção, ciclo de vida e compatibilidade antes de substituir o renderer estável.

## 3. Princípios invariáveis

1. **Compatibilidade:** layouts antigos continuam abrindo sem exigir conversão destrutiva.
2. **Identidade:** IDs de grupos e componentes permanecem estáveis durante edição normal.
3. **Independência:** componentes continuam editáveis e funcionais individualmente.
4. **Separação:** regras e dados do Actor não são modificados por operações visuais.
5. **Geometria:** redimensionar um grupo não escala seus filhos automaticamente.
6. **Superfície e bordas conectadas:** a superfície do grupo é responsável pelo fundo e pelo quadro externo compartilhado. Bordas individuais de membros não devem criar divisórias duplicadas ou linhas internas indesejadas. Em contatos entre quaisquer superfícies do Canvas, somente o trecho efetivamente compartilhado pode ser mascarado; as partes não conectadas da borda permanecem visíveis. A identificação individual é preservada por destaque de seleção no modo de edição. O ajuste de cantos ocorre somente nos contatos geométricos reais.
7. **Exceções explícitas:** estilos individuais configurados pelo usuário são preservados.
8. **Hierarquia segura:** um componente pertence diretamente a no máximo um grupo; grupos não podem conter ciclos.
9. **Bloqueio e visibilidade:** componentes ocultos ou bloqueados, inclusive por herança de qualquer grupo ancestral, não podem ser movidos por mouse nem teclado. Uma seleção mista move somente os elementos elegíveis; uma seleção totalmente bloqueada não cria histórico nem grava alterações.
10. **Persistência segura:** alterações são salvas por operações explícitas, com histórico e sem gravações por frame.
11. **Desempenho:** seleção e movimento não devem reconstruir a ficha inteira desnecessariamente.

### 3.1 Contatos parciais e continuidade das bordas

A detecção de contato deve trabalhar com intervalos geométricos, não somente com classes de lados e cantos.

- Um contato lateral é válido quando duas bordas estão dentro da tolerância geométrica e existe sobreposição positiva no eixo perpendicular.
- O intervalo de sobreposição deve ser calculado separadamente nas coordenadas locais de cada superfície.
- Contato somente por um ponto não cria segmento de borda; continua sendo tratado pelo ajuste de raio dos cantos.
- Em junções em T, a borda longa perde somente o trecho ocupado pelos elementos adjacentes. Os segmentos restantes continuam intactos.
- Contatos com o quadro do próprio grupo mascaram somente a borda do membro; o quadro externo permanece sob responsabilidade do grupo.
- Pares selecionados durante a edição preservam o destaque individual, sem a máscara de contato esconder o contorno de seleção.
- Superfícies ocultas não participam do cálculo.
- As máscaras são uma camada visual derivada e não alteram dimensões, posições, dados persistidos ou hit-testing dos componentes.

O cálculo deve ser centralizado em `scripts/sheets/canvas-connected-corners.js`; a apresentação das máscaras pertence ao Design System. Isso evita duplicar a geometria em renderizadores e folhas de estilo.

### 3.2 Consistência de bloqueio entre dispositivos de entrada

O estado efetivo de bloqueio e ocultação de um componente é calculado a partir do próprio componente e de todos os seus grupos ancestrais. O mesmo estado deve ser respeitado por gestos de ponteiro e atalhos de teclado. Em seleções múltiplas, os elementos bloqueados/ocultos permanecem selecionados se já estavam selecionados, mas não entram no conjunto movimentado. Se nenhum elemento for elegível, a operação é um no-op e não deve capturar histórico.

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

### 4.3 Geometria do grupo

A evolução da geometria deve distinguir o quadro do grupo dos limites calculados pelo conteúdo:

- `geometryMode: "content"`: comportamento compatível com grupos legados; o quadro é derivado dos componentes diretamente associados e dos quadros dos subgrupos.
- `geometryMode: "fixed"`: o grupo possui um quadro explícito em coordenadas do Canvas, armazenado em `frame: { x, y, w, h }`. O quadro pode existir mesmo sem membros.
- Redimensionar um quadro fixo não escala nem reposiciona os componentes.
- Mover um grupo desloca seu quadro, os quadros de todos os subgrupos e os componentes descendentes pelo mesmo delta.
- Ao mover um grupo com layout automático, `layoutOrigin` também deve ser deslocado para impedir que o próximo recálculo reverta o movimento.
- Um grupo em modo `content` inclui o quadro dos subgrupos, não apenas os retângulos dos componentes descendentes.

Layouts antigos sem `geometryMode` ou `frame` continuam sendo interpretados como `content`. A introdução de quadros fixos é explícita e não deve alterar automaticamente a geometria dos grupos existentes.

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
- Ao desagrupar um grupo explicitamente selecionado, remover somente esse grupo e promover seus subgrupos ao nível do antigo pai, preservando a hierarquia interna.
- Ações de duplicar, desagrupar e salvar na biblioteca.

### Avançado
- IDs técnicos e estado de compatibilidade somente leitura.
- Não expor campos internos sem utilidade cotidiana.

Evitar campos redundantes, opções sem efeito no modo atual e controles genéricos sem explicação. Agrupar configurações avançadas em seções recolhíveis.

## 7. Seleção e feedback visual

Padrão aprovado: **destaque sutil**.

- Sem seleção: superfície do grupo discreta, sem contornos permanentes em cada filho.
- Membro selecionado: borda de foco mais forte no membro ativo; contorno fino e translúcido nos demais membros do mesmo grupo.
- Grupo selecionado: contorno externo único, alças/controles do grupo e indicação clara do nome.
- Subgrupos: destacar apenas a hierarquia relevante; evitar contornos concorrentes excessivos.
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

## 10. Correções de integração — 2026-12-11

A revisão posterior à restauração do fluxo 1.0.0.185 identificou problemas de integração que não eram resolvidos apenas pela troca dos módulos de grupos:

- O controlador de edição ainda verificava o modo legado `appearance`, enquanto a ficha normaliza os modos para `edit` e `play`. Os guardas de eventos agora usam os modos efetivos.
- O gesto de movimentação coletiva existia, mas não era iniciado pela interação com a superfície do grupo. O pointerdown da superfície agora inicia esse gesto quando o grupo pode ser movido.
- A edição e o modo de jogo mantinham caminhos distintos de renderização. Ambos agora usam `renderCanvasGroups` como renderer canônico.
- A renderização e a atualização dos limites não devem gravar coordenadas derivadas nos objetos persistidos dos grupos. Os limites são calculados a partir dos membros e aplicados à superfície DOM.
- Componentes agrupados continuam participando do cálculo de contatos e preservam bordas individuais, permitindo divisórias visíveis entre cards adjacentes.

**Validação:** os workflows automatizados e a montagem do pacote Foundry passaram na branch de correção. A validação funcional e visual dentro do Foundry VTT continua obrigatória antes da integração na `main`.

## 8.1 Reparentamento em lote e preservação da subárvore

- Operações com vários grupos devem ser validadas como uma única transação antes de alterar o layout.
- Se a seleção contiver um grupo e um ou mais de seus descendentes, somente os grupos selecionados mais altos recebem o novo pai; as relações internas dos descendentes são preservadas.
- Componentes selecionados que já pertencem à subárvore de um grupo movido acompanham o grupo e não são reassociados individualmente.
- Grupos irmãos selecionados podem ser movidos juntos, preservando sua ordem relativa na coleção persistida.
- Destinos inexistentes, ciclos, IDs duplicados ou seleções inválidas recusam a operação sem mutação parcial e sem entrada de histórico.
- Uma operação sem mudança efetiva não grava o layout nem cria entrada de histórico.

## 8.2 Ordenação, persistência e histórico

A versão atual mantém separados a ordem estrutural da árvore e o empilhamento visual do Canvas. Essa distinção evita tratar a posição de um grupo na hierarquia como se fosse, automaticamente, o seu nível visual.

- A ordem dos grupos irmãos é determinada pela ordem de suas definições na coleção persistida `groups`.
- A ordem dos componentes diretamente pertencentes a um grupo é determinada por `componentIds`.
- Componentes soltos mantêm sua sequência na coleção `components`.
- O empilhamento visual dos componentes usa `z` como nível principal e `stackOrder` como desempate.
- O valor `z` de um grupo é derivado do menor `z` entre todos os componentes descendentes; não representa uma camada independente.
- Uma ação de camada sobre um componente agrupado expande a operação para a subárvore do seu grupo proprietário mais próximo. Componentes soltos continuam sendo operações individuais.

A mesclagem de snapshots deve preservar uma reordenação explícita de `components` ou `groups`, sem descartar edições concorrentes em propriedades de registros identificados. Se o snapshot desejado não alterou a ordem, a ordem mais recente continua prevalecendo. Registros adicionados apenas pelo outro snapshot devem permanecer presentes.

O modelo atual não exige um novo campo persistido de ordenação. Um campo adicional só deve ser considerado se uma necessidade futura exigir intercalar, na mesma sequência, componentes e subgrupos como irmãos diretos — algo que as coleções separadas atuais não representam.

### Histórico

Uma operação estrutural ou visual deve produzir uma única transação de histórico. O snapshot inclui todas as coleções de layouts e o identificador do layout ativo, de modo que relações pai-filho, propriedade direta, ordem, `z` e `stackOrder` sejam restaurados em conjunto.

Gravações enfileiradas precisam fornecer o estado lógico mais recente ao histórico. Undo/redo deve ser serializado e só consumir a entrada da pilha depois que a restauração for persistida com sucesso.

### Compatibilidade legada

A leitura continua aceitando os formatos antigos já reconhecidos por `_readLayouts()`: layout único, lista de layouts, coleção indexada e coleções antigas de componentes, cartões, elementos ou grupos. A normalização ocorre em cópia, preserva propriedades desconhecidas e não exige migração destrutiva nem novos campos de ordenação.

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

Esses recursos podem ser avaliados depois que o modelo básico estiver estável.

## 14. Critério de sucesso

O editor deve permitir ao usuário começar com uma composição livre e evoluir para pilhas, grades e seções sem perder componentes, dados, identidade ou controle. Personalização não pode significar imprevisibilidade: cada opção deve ter efeito claro, reversível, persistente e coerente com o modo escolhido.

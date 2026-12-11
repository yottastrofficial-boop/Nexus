> **Hotfix 1.0.0.232:** a tentativa de reparentar os cards em wrappers DOM foi revertida após regressão visual grave. O renderer estável mantém componentes como filhos diretos do Canvas e desenha superfícies de grupo separadamente. A hierarquia DOM real permanece uma etapa futura, condicionada a testes de layout, empilhamento e interação no Foundry.

> **Atualização 1.0.0.231:** a árvore DOM agora espelha a hierarquia persistida por meio de wrappers aninhados. As coordenadas dos componentes continuam no espaço global do Canvas para preservar os layouts anteriores; clipping e coordenadas locais seguem fora desta etapa.

# Auditoria do Canvas: grupos, containers e qualidade de manutenção

**Base da auditoria:** branch `main`, revisão 1.0.0.216  
**Escopo desta etapa:** hierarquia de grupos, estados herdados, geometria, renderização, interação e sinais de dívida de manutenção.

## 1. Diagnóstico do modelo atual

O layout persiste componentes e grupos em coleções separadas. A relação hierárquica é representada por `parentGroupId`, enquanto `componentIds` registra os componentes diretamente pertencentes a cada grupo.

A hierarquia lógica suporta descendentes, grupos aninhados, cópia de árvores e cálculo de limites. Entretanto, o renderer atual mantém os cards como filhos diretos do Canvas e cria uma superfície DOM independente para cada grupo. Portanto, o nesting existe nos dados e na geometria, mas ainda não corresponde a containers DOM com coordenadas locais, clipping e fluxo de conteúdo próprios.

Isso é uma distinção intencional da implementação atual, mas limita o comportamento que podemos prometer como “container real”.

## 2. Problemas identificados

### 2.1 Estados de grupo não eram herdados

Antes desta etapa, `hidden` e `locked` eram aplicados à superfície do próprio grupo. Os componentes descendentes não recebiam necessariamente o mesmo estado, e um grupo filho podia continuar visível mesmo com um ancestral oculto.

**Correção nesta etapa:** a hierarquia agora calcula estados efetivos de visibilidade e bloqueio, propagando-os aos grupos descendentes e aos componentes pertencentes à árvore. Cards ocultos por um ancestral deixam de participar do hit-test. Cards bloqueados por um ancestral não iniciam gestos de edição.

### 2.2 Validação incompleta de reparenting

A validação impedia ciclos e pais inexistentes, mas não rejeitava explicitamente a tentativa de alterar a hierarquia de um grupo que não existe.

**Correção nesta etapa:** `validateGroupParent` agora exige que o grupo movido exista, além de validar o destino e impedir ciclos.

### 2.3 Tipos de grupo ainda são majoritariamente visuais

`folder`, `container` e `section` recebem classes e tratamentos visuais diferentes, mas não constituem ainda três modelos completos de layout.

A distinção funcional recomendada para a evolução é:

| Tipo | Responsabilidade | Geometria | Conteúdo |
|---|---|---|---|
| Grupo | Organizar objetos como uma unidade | Limites acompanham os descendentes | Não recorta os filhos |
| Container | Definir uma área independente | Quadro próprio, redimensionável | Pode recortar conteúdo e conter outros containers |
| Seção | Separar e identificar uma região | Normalmente acompanha o conteúdo | Cabeçalho e organização visual |

Não converter automaticamente os grupos existentes em containers fixos. Isso poderia mudar a geometria dos layouts salvos.

## 3. Arquitetura recomendada para containers reais

A implementação completa deve ser incremental e preservar os layouts antigos.

1. **Modelo:** formalizar `kind`, quadro próprio, padding, `clipContent`, visibilidade, bloqueio e política de overflow.
2. **Coordenadas:** definir coordenadas locais dos filhos em relação ao container e conversões explícitas entre espaço local e espaço do Canvas.
3. **Árvore de renderização:** renderizar filhos dentro do container pai, respeitando a ordem de camadas e o nesting.
4. **Interação:** resolver seleção por nível, permitir entrar/sair de níveis, selecionar o pai sem perder acesso aos filhos e respeitar bloqueios ancestrais.
5. **Geometria:** redimensionar um container sem deformar os filhos por padrão; definir separadamente comportamento de constraints e layout automático.
6. **Clipping:** aplicar recorte na fronteira do container, inclusive para mídia e elementos aninhados.
7. **Persistência:** migrar layouts antigos de forma idempotente, sem mover visualmente os componentes.
8. **Histórico:** desfazer/refazer deve restaurar árvore, coordenadas, visibilidade, bloqueio e dimensões como uma única operação coerente.

Não é seguro simular esses recursos apenas adicionando mais bordas, seletores CSS ou superfícies sobrepostas.

## 4. Referências externas consultadas

- Figma diferencia grupos e frames: grupos acompanham os limites dos filhos; frames têm dimensões próprias, aceitam nesting e podem recortar conteúdo.
- A documentação de seleção do Figma descreve a seleção do pai por padrão e a entrada em níveis internos por duplo clique ou navegação pela árvore.
- Auto Layout demonstra como containers aninhados podem combinar direção, espaçamento, padding e alinhamento sem depender de posições absolutas para tudo.

Essas referências servem como comparação de comportamento, não como obrigação de copiar a interface do Figma.

## 5. Revisão de qualidade e “AI slop”

“AI slop” não é uma categoria técnica de lint nem prova de autoria. A revisão deve procurar sintomas observáveis que aumentam o custo de manutenção.

### Sinais medidos nesta base

| Área | Medição | Leitura |
|---|---:|---|
| CSS principal | 607.797 caracteres / 10.273 linhas | Folha muito grande para revisão localizada |
| Regras CSS | 3.448 | Alto volume de regras |
| Seletores repetidos | 473 grupos de seletores aparecem mais de uma vez | Cascata distribuída e difícil de prever |
| `!important` | 5.080 ocorrências | Forte dependência de precedência forçada |
| `canvas-interactions.js` | 62.951 caracteres / 1.111 linhas | Controlador concentra muitos tipos de interação |
| Renderer de grupos | 7.419 caracteres / 114 linhas | Mistura reconciliação DOM, estado visual, geometria e acessibilidade |

Esses números não significam que cada repetição seja errada. Há casos legítimos de estilos responsivos e overrides por modo. Eles mostram onde uma revisão por cascata e responsabilidade deve começar.

### Práticas a evitar

- Criar abstrações genéricas sem dois ou mais usos reais que justifiquem a abstração.
- Acrescentar comentários que apenas repetem o que a linha já expressa.
- Duplicar lógica de mídia, validação, normalização ou atualização em módulos diferentes.
- Criar testes que apenas procuram trechos de código, sem verificar comportamento.
- Acrescentar blocos CSS no fim do arquivo para vencer regras antigas em vez de corrigir a origem.
- Introduzir wrappers defensivos, fallbacks e estados que não correspondam a cenários reais.
- Reescrever arquivos grandes inteiros quando uma alteração pequena e testável resolve o problema.

### Diretrizes para as próximas revisões

- Cada função deve ter uma responsabilidade identificável e limites de entrada/saída claros.
- Preferir nomes de domínio do NEXUS a abstrações genéricas.
- Manter comentários para explicar decisões, invariantes e compatibilidade — não narrar sintaxe.
- Remover duplicação quando a regra compartilhada for realmente a mesma.
- Testar resultados e transições de estado, não apenas expressões regulares sobre o código.
- Consolidar CSS por componente e estado somente com comparação de estilos computados e regressão visual.
- Preservar a separação já definida no projeto: interface em português; identificadores e código em inglês.

## 6. Critérios de aceite para containers aninhados

- Criar containers dentro de containers sem limite artificial de profundidade além de um limite técnico documentado.
- Mover o pai preserva a composição de todos os descendentes.
- Mover um filho não desloca irmãos nem ancestrais.
- Redimensionar o pai mantém os filhos em escala 1:1 por padrão.
- O recorte é aplicado apenas quando habilitado e respeita todos os ancestrais.
- Um container oculto oculta toda a sua árvore; ao reexibir, o estado individual dos filhos é preservado.
- Um container bloqueado impede edição de descendentes sem impedir a navegação da árvore.
- Seleção, resize, cantos, bordas e hit-testing permanecem coerentes em qualquer profundidade.
- Copiar, colar, duplicar, agrupar, desagrupar, excluir e desfazer/refazer preservam a hierarquia.
- O preview e a ficha final usam a mesma geometria e a mesma árvore.

## 7. Limite desta etapa

O hotfix 1.0.0.232 restaura o renderer anterior e impede a reparentagem dos componentes. A conversão do Canvas para DOM aninhado, coordenadas locais ou clipping de frames **não está implementada** e não deve ser tratada como concluída. Esses recursos precisam de implementação e testes próprios antes de serem apresentados como funcionais.


## 8. Revisão integral da seleção e dos contatos — 1.0.0.216

A revisão posterior identificou duas lacunas na implementação anterior:

- O cálculo de cantos consultava somente `.nexus-component`; as superfícies `.nexus-group-surface` tinham seletores CSS, mas não recebiam classes de contato.
- Regras antigas de contato por lateral zeravam os dois raios de uma borda mesmo quando o contato cobria apenas parte dela. A cascata também continha regras duplicadas que voltavam a exibir bordas de membros sem seleção.

A correção reúne componentes e quadros de grupo no mesmo conjunto geométrico, atribuindo prefixos de classe próprios. A seleção de grupo agora recebe uma classe explícita nos descendentes selecionados, permitindo manter o quadro destacado sem mostrar todas as bordas internas. Ao selecionar um componente individual, seu contorno é destacado e os membros relacionados podem receber um contorno contextual discreto.

As regras de borda e canto foram consolidadas em blocos únicos, preservando a largura reservada de 1 px e os valores personalizados de fundo/raio. Os testes cobrem contato card–grupo, contato parcial e a distinção visual entre seleção de grupo e seleção individual.

**Limite:** a hierarquia ainda é lógica e as superfícies continuam irmãs dos componentes no DOM. Esta revisão não implementa containers DOM aninhados, coordenadas locais ou clipping.


## 8. Implementação estrutural de containers — 1.0.0.231

A renderização agora cria um wrapper DOM por grupo, aninhado sob o wrapper de seu grupo superior. Os componentes são movidos para o container que os possui diretamente; componentes não agrupados permanecem filhos do Canvas. A superfície visual continua separada do conteúdo e é calculada pelos descendentes visíveis.

A reconciliação preserva os nós dos componentes: primeiro os move temporariamente para o Canvas, remove os wrappers antigos e então reconstrói a árvore. Isso evita substituir os elementos e perder estado transitório, como foco e conteúdo de campos.

Os wrappers ocupam todo o plano do Canvas. Portanto, os estilos left, top, width e height já persistidos continuam válidos, mesmo com a nova relação de pais DOM. A hierarquia agora é real no DOM, mas ainda não utiliza coordenadas locais.

**Limites mantidos intencionalmente nesta entrega:**
- Não há clipping automático do conteúdo.
- O tamanho visual continua acompanhando os descendentes; não foi introduzido quadro independente persistido.
- Grupos vazios não exibem uma área redimensionável.
- Não foi executada migração destrutiva nem alteração dos dados dos Actors.

**Validação exigida:** suíte automatizada e build do pacote no CI; depois, teste no Foundry VTT 14.360 para confirmar movimento de pai, edição de filho, seleção, resize de componentes, ocultação, bloqueio, undo/redo e persistência após reabrir a ficha.

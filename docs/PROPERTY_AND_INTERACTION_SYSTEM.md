# Propriedades e interações — contrato inicial

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


Este documento registra o primeiro contrato técnico para evoluir as propriedades e os comportamentos dos componentes. Ele descreve o que já foi implementado nesta etapa e o que continua planejado.

## 1. Propriedades

Uma propriedade é a unidade de dado reconhecida pelo NEXUS. Atributos, perícias, recursos e outros dados são classificações de propriedades, não sistemas independentes.

### Identidade e apresentação

- `id`: identificador interno estável, com namespace, independente do nome exibido.
- `key`: chave técnica curta, em inglês, utilizada nos caminhos de dados.
- `label` ou `name`: nome apresentado ao usuário, em português.
- `category`: classificação organizacional ou funcional da propriedade, quando aplicável.
- A propriedade não declara um tipo primitivo fixo. Seu valor é resolvido em tempo de execução e pode mudar de natureza conforme os dados recebidos.
- Campos `type` encontrados em dados legados são ignorados na normalização e não fazem parte do contrato atual; não é necessária uma migração imediata dos flags existentes.
- `value`: valor armazenado, quando aplicável.

Exemplo conceitual:

```js
{
  id: "nexus.core.skill.stealth",
  key: "stealth",
  name: "Furtividade",
  category: "skills",
  value: -5
}
```

O exemplo representa o contrato desejado. `category` organiza a propriedade, mas não restringe o tipo do valor: `value` é preservado como recebido, sem coerção ou classificação primitiva fixa.

Valores que sejam objetos também devem ser preservados integralmente quando forem propriedades comuns do Actor. O campo interno `value` só é desembrulhado quando a leitura identifica explicitamente o contêiner legado de armazenamento de um alias. A presença de uma chave chamada `value`, isoladamente, não transforma um objeto em contêiner de propriedade nem autoriza descartar seus demais campos.

### Valores numéricos

- Qualquer número finito pode ser armazenado, inclusive valores negativos.
- `0` é um valor válido e não deve ser confundido com ausência de dado.
- Valores negativos não devem ser convertidos automaticamente para zero.
- Limites só devem ser aplicados quando forem definidos explicitamente pela propriedade ou por uma regra do módulo.
- Cálculos devem preservar sinais e resultados negativos.

### Proficiência

As perícias utilizam um único campo numérico persistido: `proficientLevel`.

| Valor | Significado |
|---:|---|
| `0` | Sem proficiência |
| `1+` | Proficiente |
| `-1 ou menor` | Deficiência; aplica o modificador de proficiência no sentido oposto |

Na regra-base implementada nesta etapa, o sinal determina a direção do modificador: positivo adiciona MB, negativo subtrai MB e zero não aplica MB. A magnitude do nível é preservada no dado, mas não multiplica o MB.

A propriedade derivada `proficient` pode ser utilizada pela interface para exibição, mas não é um segundo campo persistido.

### Compatibilidade

As chaves técnicas das 18 perícias utilizam inglês, mantendo os nomes exibidos em português. Durante a migração, o NEXUS transfere o valor para `proficientLevel` na chave canônica e remove a chave antiga em português no mesmo update do Actor. Se a migração falhar, a leitura de compatibilidade continua reconhecendo os dados antigos até uma nova tentativa.

## 2. Interações de componentes

O Inspector separa as áreas de Dados, Comportamento, Aparência e Avançado. A área Avançado expõe identificadores técnicos do componente sem permitir editar diretamente sua identidade estável.

O contrato de interação separa três responsabilidades:

1. **Trigger** — evento que inicia a interação, como `click`, `change`, `submit` ou `hover`.
2. **Condition** — expressão booleana segura, avaliada antes das ações.
3. **Action** — operação executada em resposta ao evento.
4. **Configuration** — parâmetros específicos daquela operação.

As condições novas utilizam expressões no mesmo formato do motor de regras, por exemplo `@resources.pv.value >= 10`, `@identity.level == 3`, `@attributes.for.value < @progression.mb.value`, `contains(@identity.lineage, "elf")` ou `isEmpty(@identity.legacy)`. O fluxo mantém a combinação Todas (E) / Qualquer (OU) entre condições; linhas de condição ainda vazias são ignoradas durante a configuração. Fluxos antigos com os campos `path`, `operator` e `value` continuam sendo lidos e convertidos para expressões equivalentes; novas condições são salvas como `expression`.

Estrutura conceitual:

```js
{
  id: "interaction-1",
  triggers: [{ id: "trigger-1", event: "click" }, { id: "trigger-2", event: "doubleClick" }],
  name: "Consultar recurso",
  enabled: true,
  conditions: [],
  conditionJoin: "all",
  actions: [
    {
      id: "action-1",
      type: "roll",
      config: {
        formula: "1d20 + @DES"
      }
    },
    {
      id: "action-2",
      type: "toggle",
      config: {
        targetId: "component-target"
      }
    }
  ],
  execution: { mode: "sequential", onError: "stop" }
}
```

Um fluxo pode conter vários Triggers independentes: qualquer um deles inicia suas Actions. Condições opcionais são avaliadas antes da execução e podem ser combinadas como AND (todas) ou OR (qualquer). Quando o mesmo fluxo escuta pointerDown e click, os dois eventos gerados pelo mesmo clique primário são tratados como um único gesto e o fluxo executa uma vez; fluxos independentes continuam sendo avaliados normalmente. As Actions são executadas na ordem em que aparecem e podem ser reordenadas no Inspector. Cada ação mantém sua própria configuração. A política de erro define se uma falha interrompe o fluxo ou permite continuar.

Nos gatilhos keyDown e keyUp, a tecla é capturada diretamente pelo botão **Definir tecla** e os modificadores podem ser registrados junto dela (Ctrl, Shift, Alt e Meta). Um componente com atalho configurado recebe foco ao ser clicado e também pode ser alcançado com Tab. A tecla só é processada quando o componente está focado; campos de texto e controles de formulário não disparam atalhos do Canvas. Gatilhos de teclado sem tecla definida permanecem inativos, e a repetição automática do teclado não repete a ação enquanto a tecla está pressionada.

### Apresentação de propriedades

As regras de apresentação ficam no painel **Propriedades**, junto à propriedade que o componente utiliza. O menu **Comportamento** fica reservado aos fluxos de interação (Triggers e Actions).

- Cada propriedade pode ter regras ordenadas; a primeira condição verdadeira é aplicada.
- Cada regra tem uma condição e um único campo de conteúdo, que pode misturar texto, números, ícones, imagens e valores interpolados.
- `@caminho.completo` referencia uma propriedade em expressões; `{{@caminho.completo}}` insere seu valor no conteúdo.
- `{{icon:fa-solid fa-fire}}` insere um ícone Font Awesome; `{{image:icons/exemplo.webp}}` insere uma imagem local ou URL HTTP(S).
- `=` e `==` representam igualdade. Comparações numéricas e fórmulas continuam sendo avaliadas sem JavaScript arbitrário.
- Abreviações duplicadas são sinalizadas; quando houver ambiguidade, use o caminho completo da propriedade.
- Configurações antigas em `component.representation` são lidas por compatibilidade; novas edições são salvas em `component.propertyPresentation`.

A apresentação é somente visual: não altera nem persiste o valor da propriedade de origem.

### Tipos de ação previstos

- `roll`: realizar uma rolagem.
- `calculate`: calcular um valor.
- `update`: atualizar uma propriedade.
- `open`: abrir uma interface ou documento.
- `toggle`: alternar um estado ou componente.
- `interact`: chamar uma interação definida por outro componente ou sistema.
- `execute`: executar uma operação avançada por uma API controlada.

O editor oferece configuração contextual para os tipos listados. O executor implementa rolagem, cálculo, atualização de propriedades, abertura de documentos/componentes, alternância, encadeamento de interações e operações avançadas de uma lista permitida. A ação execute não interpreta JavaScript arbitrário.

### Compatibilidade com componentes antigos

Componentes que ainda utilizam `actionType`, `rollFormula` e `actionTargetId` são convertidos em interações equivalentes em tempo de leitura. Os dados antigos não precisam ser regravados imediatamente.

## 2.1. Biblioteca de fluxos reutilizáveis

O editor de Comportamento oferece modelos prontos e uma biblioteca pessoal do usuário atual no Foundry. A biblioteca fica disponível entre os Actors abertos por esse usuário e não depende de um personagem específico. Fluxos salvos podem ser inseridos em outros componentes sem compartilhar os mesmos identificadores internos.

O primeiro modelo é **Rolagem de perícia**. Ele guarda a chave técnica da perícia, e a execução consulta os dados atuais do Actor por meio das regras de perícias do NEXUS: atributo relacionado, nível de proficiência, bônus de proficiência e modificador final. Assim, trocar a perícia no seletor não exige duplicar fórmulas.

A biblioteca armazena uma cópia do fluxo. Ao inserir um modelo, o NEXUS gera novos IDs para o fluxo, gatilhos, condições e ações. Isso evita que editar uma instância altere o modelo salvo ou outra instância.

## 3. Cálculos e automação

Cada propriedade poderá escolher seu modo de cálculo:

- **Manual:** o valor é definido diretamente.
- **Automático:** o valor é calculado a partir de uma fórmula ou dependências.
- **Automático com substituição manual:** o cálculo fornece o padrão, mas o usuário pode sobrescrever o resultado.

A automação não deve ser obrigatória. MB, atributos, recursos e outras propriedades não devem ser forçados a um único comportamento universal.

Dependências futuras deverão detectar ciclos, referências inválidas e atualizações recursivas. Fórmulas devem referenciar chaves ou IDs estáveis, nunca rótulos exibidos.

## 4. Segurança e evolução

O modo avançado poderá oferecer operações mais expressivas, mas código arbitrário não deve ser executado sem limites. A execução avançada dependerá de uma API controlada, validação de entradas, permissões e limites de execução.

## 5. Registro e cálculo incremental de propriedades

O registro de leitura combina propriedades do Core, propriedades nativas, personalizadas e caminhos externos do Actor. Ele não altera os locais de persistência existentes. Caminhos externos descobertos que ainda não possuam uma definição Core, nativa ou personalizada entram no registro como definições de origem `external`; caminhos já cobertos por uma definição existente não são duplicados. Propriedades cujo valor efetivo é numérico podem usar modo manual ou fórmula automática; essa capacidade é verificada pelo valor recebido, não por um tipo fixo na definição. O valor manual é mantido mesmo quando a fórmula está ativa.

A arquitetura segue incremental: o registro atual não equivale ainda a um sistema global de módulos, grafo universal de dependências ou migração universal de IDs. Expressões de texto e regras de representação já são reavaliadas por eventos de atualização do Actor, sem polling. A ficha compara os caminhos alterados com as referências dos componentes e atualiza apenas os afetados; isso ainda não equivale a um grafo global de dependências com nós e ciclos explícitos.

## 6. Implementação por etapas

### Implementado nesta etapa

- Chaves técnicas em inglês para as 18 perícias.
- Campo numérico `proficientLevel`, com valores positivos, zero e negativos.
- Migração dos campos antigos para a chave canônica, com remoção segura das chaves legadas após preparar o valor novo.
- Preservação de modificadores e valores negativos nas rolagens.
- Motor de interações com vários Triggers por fluxo, condições AND/OR e Actions sequenciais.
- Editor visual no Inspector para criar, configurar, ativar, remover e reordenar fluxos, Triggers e Actions.
- Condições por expressões booleanas seguras, com leitura compatível de condições antigas.
- Executores controlados para rolagem, cálculo, atualização, abertura, alternância, encadeamento e operações permitidas.
- Compatibilidade de leitura para ações antigas de rolagem e alternância.

### Próximas etapas

1. Expandir o `PropertyRegistry` para registro global de módulos e metadados completos.
2. Migrar progressivamente os dados para identificadores neutros sem quebrar vínculos.
3. Expandir a invalidação reativa para um grafo global de dependências, com cálculo incremental e detecção explícita de ciclos.
4. Consolidar o `Roll Dialog` universal.
5. Evoluir a interface visual de comportamentos e a API avançada segura.

A evolução deve continuar incremental. Não se deve reconstruir a ficha inteira nem declarar concluída uma camada que ainda esteja apenas definida neste contrato.


## 7. Fórmulas e descrições personalizadas de perícias

- `skills.<pericia>.value` continua sendo um valor calculado e somente leitura no editor de valor.
- `skills.<pericia>.formula` permite definir uma fórmula opcional para substituir o cálculo padrão daquela perícia. Quando vazia, o cálculo-base do NEXUS permanece ativo.
- `força` ou `for` referencia o atributo associado à perícia; `mb` referencia o Modificador Base; `proficiencia` retorna o sinal do nível de proficiência (-1, 0 ou +1), preservando a regra-base de que a magnitude do nível não multiplica o MB.
- Caminhos completos também podem ser utilizados, como `attributes.for.value` e `skills.athletics.proficientLevel`.
- `skills.<pericia>.description` aceita uma descrição personalizada por personagem; sem valor personalizado, usa a descrição padrão do catálogo.
- O avaliador é restrito a expressões aritméticas seguras; não executa JavaScript arbitrário. Fórmulas inválidas não substituem o valor calculado padrão.


## Organização futura na área Lógica

Propriedades, regras, comportamentos e fluxos passam a ser administrados em uma única área de trabalho da Biblioteca chamada **Lógica**, sem fundir seus modelos de dados ou seus executores. Propriedades continuam definindo dados; regras avaliam/calculem/validam; comportamentos associam eventos; fluxos organizam gatilhos, condições e ações. O contrato de envelope comum, dependências, permissões e migração está em docs/LOGIC_WORKSPACE_SPEC.md.

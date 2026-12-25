# Personalização da interface do sistema — plano de implementação

**Branch:** `feat/system-ui-personalization-foundation-1.0.0.267`  
**Base:** `main` (release estável 1.0.0.266)  
**Escopo:** aparência da interface do próprio NEXUS/Foundry. Não inclui componentes de ficha, dados de Actor ou regras do RPG.

## Princípio de separação

O catálogo `sheet-ui-components.js` descreve controles usados para montar fichas. Ele não deve ser a fonte de verdade da personalização de botões, menus, janelas e painéis do sistema. A infraestrutura de tokens, temas, perfis, rascunho, CSS validado e persistência pode ser compartilhada, mas os catálogos e os exemplos de demonstração precisam ter domínios explícitos e separados.

## Estrutura de experiência

- **Painel esquerdo:** seletor pesquisável de componentes da interface, agrupados por família. Sem ícones ilustrativos obrigatórios.
- **Painel central:** documentação e demonstração do componente escolhido, com exemplos, variantes, tamanhos, estados, propriedades e controles de personalização.
- **Painel direito:** seletores de tema e categorias globais (cores, tipografia, espaçamento, bordas, efeitos e CSS). Tema escolhido por dropdown; tipografia permanece como categoria global.
- **Centro é o customizador.** Os painéis laterais selecionam o objeto e a dimensão de personalização; não duplicam controles de edição.

## Catálogo inicial

A primeira versão de `system-ui-components.js` é declarativa e separada do catálogo de componentes de ficha. Inclui famílias de ações, campos, seleção, superfícies, navegação, sobreposições, feedback e estrutura.

O Button é o componente-piloto e descreve:
- variantes `text`, `contained` e `outlined`;
- tamanhos `small`, `medium` e `large`;
- cores semânticas e personalizadas;
- estados `default`, `hover`, `focus-visible`, `active`, `disabled` e `loading`;
- propriedades de largura, altura, borda, elevação, ícones e espaçamento;
- exemplos separados para Basic button, cada variante, Sizes, Colors, States, Full width e Buttons with icons.

## Etapas

1. **Concluída:** Fundação do catálogo: separar definições de componentes de sistema das definições de componentes de ficha.
2. **Concluída:** Armazenamento isolado: schema 6, migração compatível com perfis anteriores e validadores CSS por domínio.
3. **Concluída parcialmente:** Adaptador de prévia e customizador-piloto do Button: variantes, tamanhos, cores, estados, largura total, propriedades e CSS individual.
4. **Concluída parcialmente:** Aplicação e herança: opções do Button são aplicadas aos controles de interface NEXUS identificados como botões de sistema; o CSS individual usa escopo próprio. O mapeamento completo de todos os componentes ainda não foi feito.
5. **Categorias globais:** reorganizar tema e categorias globais no painel direito, incluindo dropdown de tema e controles globais de cores, tipografia, espaçamento, bordas, efeitos e CSS.
6. **Expansão:** criar demonstrações e contratos de edição para campos, seleção, superfícies, navegação, sobreposições e feedback.
7. **Validação:** executar a suíte Node existente, build do pacote e homologação manual no Foundry V14.360. Não usar Playwright.

## Critérios de aceite

- Nenhum dado, label ou exemplo de personagem na personalização da interface do sistema.
- A seleção da esquerda nunca edita diretamente; a edição acontece no centro.
- O painel direito seleciona a categoria global e o tema.
- Button exibe as três variantes, tamanhos, cores, estados e exemplos adicionais.
- Personalização global propaga-se aos componentes que herdam os tokens; exceções locais não contaminam outros componentes.
- Perfis `NEXUS-DESIGN/5` e temas `NEXUS-THEME/1` continuam retrocompatíveis.
- Nenhuma alteração em `manifest.json`, `system.json` ou release durante esta fundação.

## Limites desta etapa

O catálogo é uma fundação de domínio, não declara concluída a integração visual no Estúdio. A próxima alteração deverá conectar o catálogo ao Estúdio com um renderer próprio e substituir a atual dependência direta do catálogo de ficha na experiência de personalização do sistema. A validação visual exige Foundry V14.360.


## Estado da implementação — armazenamento isolado

- O perfil foi atualizado para o schema 6 e exporta o formato `NEXUS-DESIGN/6`.
- A importação continua aceitando `NEXUS-DESIGN/5` e versões anteriores já suportadas.
- `componentStyles` e `componentOptions` continuam reservados aos componentes de ficha e são normalizados sem serem reaproveitados pelo Estúdio de sistema.
- `systemComponentStyles` e `systemComponentOptions` guardam separadamente CSS e propriedades declaradas no catálogo de interface.
- O CSS individual de sistema usa validador próprio, limitado aos slots, estados, variantes e tamanhos declarados por cada componente.
- O motor visual compila esse CSS em seletores escopados por `data-nexus-system-ui`; as opções de sistema são aplicadas separadamente das opções de ficha.
- Foram adicionados testes de migração do perfil legado, isolamento dos dois domínios, validação/compilação CSS e preservação das personalizações ao trocar de preset.

O Estúdio já oferece controles para editar as propriedades do Button e uma prévia configurada que responde ao rascunho. As demonstrações comparativas permanecem independentes dessas propriedades para continuar mostrando variantes, tamanhos e estados lado a lado. O motor aplica os valores do perfil aos botões de interface NEXUS marcados durante a renderização, excluindo controles dentro de fichas, Canvas e componentes registrados de ficha; isso ainda não representa a integração completa de todos os componentes nem substitui a homologação visual no Foundry V14.360. A suíte de testes foi atualizada, mas não há execução de CI registrada para os commits mais recentes.


## Atualização após a integração do Button

- A exportação/importação de CSS agora distingue `@component` (componentes de ficha) de `@system-component` (componentes da interface do sistema), sem misturar os respectivos catálogos.
- A prévia do Button recebe as opções do rascunho; os exemplos comparativos continuam independentes para mostrar variantes, tamanhos e estados.
- Os estilos e propriedades de sistema são aplicados a botões reconhecidos nas aplicações NEXUS/Foundry, excluindo fichas, Canvas e componentes registrados de ficha.
- Desativado e carregando afetam apenas a prévia de documentação, não os botões reais do Foundry.
- CI do commit `7d86beb5b96c3b5590efcc16beb20f13b45eac68`: 131/131 scripts com sintaxe válida e 189/189 arquivos de teste aprovados; a validação e a construção do pacote também passaram.

Pendências: campo hexadecimal para a opção de cor personalizada, expansão dos controles e demonstrações aos demais componentes do catálogo e homologação visual no Foundry V14.360. A aprovação da CI não substitui o teste manual dentro do Foundry.

# NEXUS — Piloto Button (E4)

## Escopo

E4 conclui o primeiro fluxo editável da interface do sistema usando o componente `button`. A ficha de personagem continua fora deste editor. A etapa não migra os outros 21 componentes.

## Implementado nesta etapa

- Escopos de edição: Família (`actions`), Componente (`button`) e Variante (a variante escolhida para a prévia).
- A variante selecionada continua sendo uma propriedade de comportamento em `systemComponentOptions`; ela escolhe o escopo, mas não entra na cascata.
- Propriedades visuais do Button são editadas em `systemUI`, resolvidas por propriedade na ordem variante → componente → família → global → padrão do catálogo.
- Cada propriedade exibe sua origem efetiva. Uma substituição no escopo atual oferece “Restaurar herança”; o botão de restauração do nível remove somente os dados daquele nível.
- Propriedades de comportamento (variante, disabled, loading e conteúdo dos ícones) permanecem fora da cascata.
- A projeção para `systemComponentOptions` mantém o adaptador legado compatível enquanto a migração dos componentes ocorre em etapas.
- O raio global do perfil é aplicado ao Button quando não existe substituição em família, componente ou variante. Os outros componentes mantêm o baseline E1b até seus respectivos lotes em E5.
- A prévia, os botões reais identificados pelo adaptador e o HTML/CSS exportado usam os mesmos valores resolvidos.
- Exportação/importação de perfil e tema preserva o namespace `systemUI` e os dados da ficha.

## Testes automatizados

- Resolução e precedência de família, componente e variante.
- Origem exibida e controles do editor Button.
- Escrita do namespace `systemUI` e preservação de `componentOptions`/ `componentStyles` da ficha.
- Igualdade de valores efetivos entre adaptador e código gerado.
- Herança do raio global sem override mais específico.
- Round-trip de exportação/importação de perfil e tema.
- Contrato dos 22 componentes permanece ativo; para Button, controles visuais passam ao novo editor e propriedades de comportamento continuam no contrato legado.

## Roteiro de homologação manual — Foundry V14.360

> Este roteiro ainda precisa ser executado no Foundry real. Testes Node e renderização por template não substituem esta homologação.

### Preparação

- [ ] Fazer backup do mundo e do perfil visual atual.
- [ ] Instalar uma cópia de teste do pacote, sem substituir a versão em uso.
- [ ] Entrar como Mestre e abrir Configurações → Estúdio de Aparência.
- [ ] Confirmar que o Estúdio abre sem erros de console e que a janela continua utilizável nas dimensões previstas.

### Cascata e prévia

- [ ] Selecionar Button e confirmar que a variante da prévia pode ser alterada.
- [ ] No escopo Família, alterar a cor para Sucesso; confirmar que a origem indica Família.
- [ ] No escopo Componente, alterar o raio da borda; confirmar que o valor do componente prevalece sobre a família.
- [ ] No escopo Variante, escolher Contornado e alterar uma propriedade visual; confirmar que a substituição afeta somente essa variante.
- [ ] Voltar a Preenchido e confirmar que a substituição de Contornado não vaza para outra variante.
- [ ] Alterar uma propriedade da família e confirmar que overrides específicos permanecem intactos.
- [ ] Restaurar uma propriedade e confirmar que somente a chave daquele nível é removida.
- [ ] Restaurar o nível e confirmar que níveis mais específicos/gerais não são apagados.
- [ ] Alterar Layout → raio global sem overrides específicos e confirmar que o Button herda o valor.

### Aplicação real

- [ ] Abrir janelas e menus NEXUS que contenham botões reais.
- [ ] Confirmar que cor, raio e elevação correspondem à prévia, sem alterar estado, ação, texto ou disponibilidade dos botões.
- [ ] Confirmar que controles da ficha e componentes de ficha não recebem as opções do Estúdio.
- [ ] Conferir foco visível, hover, disabled e loading.

### Persistência e compatibilidade

- [ ] Salvar o perfil e fechar o Estúdio.
- [ ] Reabrir o Estúdio e confirmar que os valores e as origens persistem.
- [ ] Exportar e reimportar um perfil; confirmar que as três camadas permanecem.
- [ ] Exportar e reimportar um tema; confirmar que as três camadas permanecem.
- [ ] Restaurar uma propriedade, salvar, fechar e reabrir; confirmar que ela voltou a herdar.
- [ ] Repetir em escopo de usuário, se a política da campanha permitir.
- [ ] Abrir um perfil legado v6 e confirmar que a migração não altera a aparência dos componentes de ficha.

### Resultado

- [ ] Registrar versão do Foundry, navegador, perfil usado e resultado de cada bloco.
- [ ] Registrar erros de console e capturas de tela da prévia e de botões reais.
- [ ] Aprovar ou rejeitar o piloto antes de iniciar E5.

## Limites conhecidos

- A prévia automatizada e o adaptador mini-DOM não provam pixels, foco real, clipboard ou camadas CSS do Foundry.
- O comportamento visual dos outros 21 componentes não foi migrado para o editor de cascata nesta etapa.
- A regra de compatibilidade que reconcilia os campos legados permanece temporária; sua remoção pertence à E7, depois de a nova interface ser responsável por todas as escritas.
- Não há alteração em `system.json`, `manifest.json`, versão, `main`, tags ou releases nesta etapa.

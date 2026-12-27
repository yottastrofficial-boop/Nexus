# Homologação final E7 — Foundry V14.360

Estado: checklist preparado; execução manual pendente. Executar em mundo de teste/cópia, nunca sobre o único mundo com perfis importantes.

## Preparação e recuperação

- [ ] Confirmar Foundry V14.360 e instalar o ZIP de CI da PR #335 em ambiente de teste.
- [ ] Antes de salvar qualquer perfil, exportar os perfis importantes da Library.
- [ ] Registrar o perfil visual de campanha e o perfil individual de teste.
- [ ] Confirmar que os snapshots antigos de campanha/usuário/Library existem quando o perfil de origem é schema 6 ou 7.
- [ ] Manter a opção de restauração de snapshot disponível até terminar a homologação.

## Estúdio — separação visual/comportamento

- [ ] Abrir Configurações do Foundry → Estúdio de Aparência.
- [ ] Selecionar componentes de famílias diferentes: Button, Slider, Accordion, Chip, Avatar, Panel, Tabs e Dialog.
- [ ] Alterar uma propriedade visual (cor, tamanho, espaçamento, raio, dimensão) e confirmar que a prévia muda.
- [ ] Alterar uma propriedade comportamental (variant, disabled, selected, label, orientation, min/max/step) e confirmar que o estado/estrutura muda sem criar override visual.
- [ ] Salvar, fechar e reabrir o Estúdio; confirmar persistência de aparência e comportamento.
- [ ] Restaurar uma propriedade e depois uma família; confirmar que os demais níveis permanecem intactos.

## Perfis, importação e Library

- [ ] Importar um perfil schema 6 com valores visuais personalizados; confirmar que a aparência é convertida e preservada.
- [ ] Importar um perfil schema 7 com divergência entre systemUI e systemComponentOptions; confirmar que systemUI prevalece para estilo.
- [ ] Confirmar que comportamentos e seletor de variante dos perfis antigos permanecem.
- [ ] Exportar o perfil migrado, importar novamente e comparar os valores efetivos.
- [ ] Abrir Library com perfis antigos; confirmar que a listagem funciona sem gravação automática destrutiva.
- [ ] Restaurar um snapshot em ambiente de teste e confirmar retorno ao conteúdo bruto anterior.

## Integridade da ficha e acessibilidade

- [ ] Abrir fichas de personagem e NPC; confirmar que componentes, estilos e opções locais da ficha não mudaram.
- [ ] Testar foco, Tab/Shift+Tab, Enter/Espaço e setas nos controles relevantes.
- [ ] Confirmar nomes acessíveis, rótulos e estados de controles nativos.
- [ ] Verificar console do Foundry por erros de normalização, importação ou aplicação do tema.
- [ ] Testar em tela estreita e janela redimensionada; confirmar que o Estúdio continua utilizável.

## Critério de aprovação

A homologação só passa quando todos os itens aplicáveis forem concluídos sem perda de dados, sem erro no console e sem alteração indevida da ficha. Registrar resultados e capturas da interface real antes de marcar a PR #335 como pronta para revisão.

A CI já aprovou 207/207 arquivos de teste, a validação do pacote e a construção do ZIP; isso não substitui esta execução manual.

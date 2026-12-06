# Auditoria corretiva de interface — NEXUS 1.0.0.185

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


## Objetivo

Corrigir falhas concretas identificadas após a publicação da 1.0.0.184 e impedir que a próxima versão seja publicada apenas com base em alterações de CSS e testes estáticos.

## Correções implementadas nesta candidata

### 1. Superfície clicável das abas da Biblioteca

Arquivo: `scripts/library/library-application.js`.

O botão seletor e o botão de fechar continuam sendo controles irmãos. Um listener no contêiner da aba encaminha somente cliques ocorridos no espaço livre para o botão seletor. Cliques no seletor não são duplicados; cliques no X permanecem isolados.

### 2. Escopo dos estados selecionados

Arquivo: `styles/nexus-design-system.css`.

A regra genérica anterior aplicava cores, bordas e fundos a qualquer elemento dentro de uma superfície de design que recebesse classes como `.active` ou `.is-selected`, ou determinados atributos ARIA. Isso misturava estados de componentes, contêineres e controles.

A regra agora se limita a botões e elementos com papéis interativos explícitos (`button`, `role=button`, `role=tab` e `role=option`). Os estados específicos de seleção do Canvas, grupos e cards continuam sendo tratados por suas regras próprias.

### 3. Regressões automatizadas

Arquivo: `tests/library-ui-contract.test.mjs`.

Foram adicionadas verificações para:
- encaminhamento do clique na superfície da aba;
- preservação independente do seletor e do botão de fechar;
- limitação do estilo genérico de seleção a controles interativos.

## Validação automatizada

A suíte de validação e empacotamento do GitHub Actions passou para o commit candidato. O workflow criou o artefato de validação `nexus-1.0.0.185`. Isso confirma os testes e a integridade do pacote no CI, não a aparência no Foundry.

## Gate manual obrigatório — Foundry VTT 14.360

A release não deve ser publicada antes de registrar os resultados abaixo em uma instalação real do Foundry VTT 14.360, com mundo descartável:

### Biblioteca
- [ ] Clicar no texto da aba seleciona a aba.
- [ ] Clicar no espaço livre entre texto e X seleciona a aba.
- [ ] Clicar no X fecha somente a aba correspondente.
- [ ] Foco de teclado aparece alinhado ao botão seletor ou ao X, nunca no contêiner inteiro.
- [ ] Navegação por setas, Home e End continua funcionando.
- [ ] Arrastar, reordenar, agrupar, desagrupar e destacar abas continua funcionando.
- [ ] Fechar a última aba e reabrir a Biblioteca não cria janelas duplicadas nem janelas vazias.

### Canvas e highlights
- [ ] Seleção simples de componente.
- [ ] Seleção múltipla de componentes.
- [ ] Seleção e inspeção de grupo.
- [ ] Estado de hover não permanece após retirar o ponteiro.
- [ ] Foco de teclado não é confundido com seleção persistente.
- [ ] Cards e componentes não recebem destaque indevido em estados inativos.
- [ ] Modo Aparência mantém os indicadores de seleção e redimensionamento necessários.

### Geral, Propriedades e Comportamentos
- [ ] Navegar entre as seções de Geral.
- [ ] Navegar entre as abas de Propriedades.
- [ ] Campos, selects, botões e estados ativos permanecem legíveis e alinhados.
- [ ] Criar, editar, duplicar, excluir e salvar um fluxo.
- [ ] Fechar e reabrir a ficha e confirmar a persistência do fluxo.

### Workspace
- [ ] Abrir e fechar Biblioteca principal e destacada.
- [ ] Reabrir imediatamente após fechar.
- [ ] Testar duas solicitações de abertura simultâneas.
- [ ] Restaurar uma sessão com janelas e abas.
- [ ] Confirmar que nenhuma aba é perdida ou duplicada.

## Política de publicação

- Não atualizar `manifest.json` manualmente.
- Não integrar esta PR enquanto os gates manuais estiverem pendentes.
- Após CI e validação manual aprovados, integrar na `main` com a marca `[release]` no commit de publicação.
- O workflow oficial deverá publicar o ZIP, verificar o asset e sincronizar `manifest.json` e `system.json`.
- Conferir a versão instalada no Foundry e a URL de download do manifesto após a publicação.

## Limitações

A validação manual precisa ser executada na instalação Foundry do projeto. CI, inspeção de código e DOM simulado não substituem essa etapa. Não há evidência de que a candidata tenha sido visualmente validada no Foundry VTT nesta auditoria.

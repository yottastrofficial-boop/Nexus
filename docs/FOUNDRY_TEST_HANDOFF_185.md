# Homologação no Foundry VTT — candidata baseada na 1.0.0.185

**Branch:** `recovery/185-selective-sheet-remaster`  
**Versão esperada:** `1.0.0.185` (confirmar em `game.system.version`)  
**Ambiente-alvo:** Foundry VTT 14.360  
**Tipo de validação:** manual, no cliente real do Foundry. Este roteiro não usa Playwright.

## Objetivo e limites

Este roteiro prepara a candidata para uma sessão de teste reproduzível. CI aprovado e ZIP íntegro comprovam sintaxe, contratos automatizados e empacotamento; não comprovam renderização, eventos de ponteiro, foco, persistência real ou compatibilidade visual no Foundry.

A candidata permanece isolada da distribuição estável. Não altere `manifest.json` nem publique uma release para executar estes testes.

## 1. Preparação segura

1. Baixe o artefato `nexus-foundry-test-<commit>` na execução do workflow **Validate NEXUS** correspondente ao commit candidato.
2. Extraia `nexus-foundry-test.zip` e confirme que `system.json` está na raiz do pacote.
3. Faça backup da pasta do sistema NEXUS atualmente instalada e do mundo que será usado.
4. Instale o conteúdo do ZIP em `Data/systems/nexus/`, substituindo apenas a cópia de teste do sistema. Não instale sobre uma campanha principal.
5. Crie um mundo descartável, com um usuário GM, e selecione NEXUS RPG.
6. Inicie o mundo e confirme no console:
   ```js
   game.system.id
   game.system.version
   game.version
   game.nexus.getDiagnostics()
   ```
7. A versão deve ser `1.0.0.185`, o ID deve ser `nexus` e o Foundry deve estar pronto. Em `services`, estados `registered` são normais para serviços lazy ainda não utilizados; investigue qualquer estado `failed`.

**Interrompa o teste** se a versão carregada não corresponder ao pacote, se o mundo não estiver em NEXUS, se houver falha de inicialização ou se os dados de teste não estiverem isolados.

## 2. Inicialização e documentos

| ID | Ação | Resultado esperado |
|---|---|---|
| INIT-01 | Iniciar o mundo após instalar o ZIP. | NEXUS carrega sem erro fatal; a ficha e os menus principais podem ser abertos. |
| INIT-02 | Consultar `game.nexus.getDiagnostics()` antes de abrir módulos opcionais. | Snapshot retorna versão, Foundry, prontidão e estados dos serviços sem inicializar serviços lazy. |
| INIT-03 | Criar Actors dos tipos `player-character`, `npc` e `character`. | Todos são criados pelo Foundry e podem abrir a ficha correspondente. |
| INIT-04 | Criar Items dos tipos `feature`, `equipment`, `weapon` e `armor`. | Os tipos registrados são aceitos e permanecem no diretório de documentos. |
| INIT-05 | Abrir e fechar fichas repetidamente. | Não há janela duplicada, tela vazia, overlay preso ou erro novo no console. |
| INIT-06 | Fechar e reabrir o mundo. | Actors, Items e dados salvos continuam disponíveis. |

## 3. Ficha, propriedades e persistência

| ID | Ação | Resultado esperado |
|---|---|---|
| SHEET-01 | Abrir a ficha de um Actor de teste e percorrer suas áreas principais. | Template, Canvas, controles e painéis são renderizados sem sobreposição impeditiva. |
| SHEET-02 | Alterar nome e campos editáveis; aguardar a gravação e fechar/reabrir a ficha. | Valores permanecem após reabrir. |
| PROP-01 | Editar um valor físico/editável apresentado pela ficha. | O valor é gravado no caminho de dados correspondente e permanece após reabrir. |
| PROP-02 | Editar uma propriedade por seu alias, quando disponível. | O valor é atualizado no destino físico correto, sem criar uma chave paralela indevida. |
| PROP-03 | Consultar uma propriedade derivada ou virtual. | O valor é apresentado sem permitir gravação direta quando a definição for somente leitura. |
| PROP-04 | Alterar uma propriedade que utiliza fórmula/expressão e depois substituir seu valor, se o fluxo estiver disponível. | A fórmula e o valor seguem a regra do campo; a substituição não deixa uma fórmula antiga sobrescrevendo o novo valor. |
| PROP-05 | Testar campos numéricos com valor positivo, zero, negativo (se permitido) e vazio. | Normalização coerente, sem gravar `NaN` ou texto inválido. |
| PROP-06 | Abrir duas fichas do mesmo mundo e alterar campos distintos em sequência rápida. | Gravações não se sobrescrevem indevidamente; ambas as fichas refletem os dados persistidos após atualização. |
| PROP-07 | Consultar novamente `game.nexus.getDiagnostics()` após usar propriedades. | Nenhum serviço utilizado aparece em estado `failed`; falhas têm mensagem identificável. |

## 4. Canvas, componentes e grupos

| ID | Ação | Resultado esperado |
|---|---|---|
| CANVAS-01 | Abrir a ficha e alternar entre os modos disponíveis. | Cada modo apresenta os controles previstos e não mantém estado visual do modo anterior. |
| CANVAS-02 | Inserir um componente disponível, movê-lo e redimensioná-lo. | O componente responde ao ponteiro e mantém posição/dimensão após salvar e reabrir. |
| CANVAS-03 | Selecionar vários componentes e mover a seleção. | Todos os elementos elegíveis acompanham o gesto; elementos bloqueados não se movem. |
| CANVAS-04 | Mover componente por teclado e cancelar a operação. | Movimento segue os incrementos previstos; cancelamento restaura a posição inicial. |
| CANVAS-05 | Criar grupo, nomeá-lo e adicionar/remover membros pelo Inspector. | A lista de membros acompanha as operações; seleção e remoção atuam no membro correto. |
| CANVAS-06 | Criar subgrupo e mover grupos entre níveis. | A hierarquia permanece consistente e não permite ciclos. |
| CANVAS-07 | Testar layouts Livre, Horizontal, Vertical e Grade, se disponíveis. | Elementos são organizados sem perder dimensões indevidamente; reaplicar o layout não desloca os itens novamente. |
| CANVAS-08 | Recolher e expandir uma Seção. | Descendentes ficam ocultos visualmente e retornam ao expandir; nenhum dado ou componente é removido. |
| CANVAS-09 | Duplicar um grupo com subgrupos e componentes. | A cópia recebe novas identidades e mantém apenas as referências internas da cópia. |
| CANVAS-10 | Copiar e colar uma composição, se disponível. | A composição é inserida sem sobrescrever o layout existente e sem referências cruzadas à origem. |
| CANVAS-11 | Salvar, fechar e reabrir a ficha após as operações anteriores. | Coordenadas, dimensões, hierarquia, layout e estado de recolhimento permanecem coerentes. |

## 5. Painéis e janelas

| ID | Ação | Resultado esperado |
|---|---|---|
| WINDOW-01 | Abrir o Inspector e alternar suas seções. | O painel abre, atualiza o conteúdo e fecha sem deixar elementos órfãos. |
| WINDOW-02 | Abrir o painel de componentes e selecionar, remover e reordenar membros. | Os comandos continuam funcionando dentro do painel, mesmo quando ele estiver em janela flutuante. |
| WINDOW-03 | Abrir duas fichas e alternar entre elas. | Cada ficha mantém seu próprio estado e seus próprios painéis. |
| WINDOW-04 | Fechar e reabrir painéis rapidamente. | Não surgem instâncias duplicadas ou eventos executados mais de uma vez. |
| WINDOW-05 | Redimensionar a janela do Foundry e as janelas NEXUS. | Conteúdo permanece acessível, sem cortes que impeçam os controles principais. |

## 6. Biblioteca

| ID | Ação | Resultado esperado |
|---|---|---|
| LIB-01 | Abrir, fechar e abrir novamente a Biblioteca. | Uma única instância visível, sem overlay ou listener duplicado. |
| LIB-02 | Pesquisar recursos por texto e pelos filtros disponíveis. | Resultados correspondem aos termos e filtros selecionados. |
| LIB-03 | Alternar Grade/Lista, pastas e abas do Inspector. | Seleção, foco, contadores e conteúdo permanecem coerentes. |
| LIB-04 | Favoritar um recurso e reabrir a Biblioteca. | Preferência persiste. |
| LIB-05 | Salvar um componente ou composição de teste na Biblioteca. | Recurso aparece na localização escolhida e pode ser reaberto. |
| LIB-06 | Inserir um componente salvo no Canvas. | Nova instância é criada sem alterar a definição armazenada na Biblioteca. |
| LIB-07 | Exportar e importar um pacote de teste, se disponível. | Validação ocorre antes da gravação; IDs e referências internas são remapeados. |
| LIB-08 | Fechar e reabrir o mundo. | Favoritos, recursos e preferências persistentes continuam disponíveis. |

## 7. Recursos complementares e inspeção

| ID | Ação | Resultado esperado |
|---|---|---|
| EXTRA-01 | Abrir os módulos de Lógica e testar apenas um fluxo de teste simples e reversível. | Editor abre e salva sem erro; não executa ações inesperadas. |
| EXTRA-02 | Abrir a área de Mídia e visualizar recursos já suportados. | Recursos disponíveis são apresentados; falhas de formato são informadas sem travar a ficha. |
| EXTRA-03 | Alternar tema/aparência, se disponível. | A apresentação muda sem alterar valores ou dados do Actor. |
| EXTRA-04 | Repetir os fluxos principais em uma janela menor e em tema claro/escuro. | Controles essenciais continuam legíveis e acessíveis. |
| EXTRA-05 | Verificar console e `game.nexus.getDiagnostics()` após o roteiro. | Nenhum erro novo atribuível ao NEXUS; serviços usados não ficam em estado `failed`. |

## 8. Atualização e compatibilidade de dados

Executar somente em uma **cópia descartável** de um mundo que contenha dados criados pela versão estável anterior. Nunca usar o mundo original como experimento.

1. Fazer backup do mundo e da pasta do sistema.
2. Instalar a candidata 1.0.0.185 na cópia de teste.
3. Abrir o mundo e observar avisos de migração e o console.
4. Abrir Actors e layouts antigos, conferir valores, aliases, componentes e grupos.
5. Editar e salvar um Actor de teste; fechar e reabrir.
6. Reiniciar o mundo e repetir a inspeção.
7. Confirmar que não houve perda, duplicação ou alteração silenciosa dos dados antigos.

Se a migração alterar dados inesperadamente, interrompa o teste e preserve a cópia e os logs para diagnóstico.

## 9. Registro de resultados

Para cada ID, registrar um dos estados:

- **APROVADO:** comportamento observado conforme esperado.
- **FALHOU:** comportamento divergente, com passos para reproduzir.
- **NÃO TESTADO:** não executado; nunca contar como aprovado.
- **N/A:** recurso indisponível no escopo da instalação; justificar.

Modelo de registro:

| Campo | Valor |
|---|---|
| Foundry (versão/build) | |
| NEXUS (`game.system.version`) | |
| Navegador/ambiente | |
| Mundo descartável | |
| ID do teste | |
| Resultado | |
| Passos para reproduzir | |
| Erro do console | |
| Evidência/captura | |

## 10. Critério de homologação

A candidata só pode ser considerada **pronta para uso após teste** quando:

- todos os casos críticos de inicialização, ficha, gravação, Canvas, grupos e janelas estiverem aprovados;
- Biblioteca e demais módulos utilizados no escopo estiverem aprovados;
- a atualização em cópia descartável preservar os dados antigos;
- não houver erros novos atribuíveis ao NEXUS;
- todos os casos não executados estiverem explicitamente marcados como não testados;
- os resultados e evidências estiverem registrados.

A aprovação deste roteiro não publica a candidata nem altera o manifesto estável. A decisão de integração/publicação é uma etapa separada.

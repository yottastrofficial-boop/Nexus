# Registro de estabilização — 2026-11-21

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


## Escopo desta rodada

Correções críticas e de alta prioridade realizadas na branch `fix/critical-high-priority-2026-11-21`, sem alterar a `main`, publicar release ou modificar regras do NEXUS.

## Correções implementadas

1. **Inicialização dos listeners do Inspector**
   - `inspectorNamespace` é inicializado antes do primeiro listener delegado.
   - A limpeza do namespace anterior ocorre antes do novo registro.
   - Foi adicionada uma regressão automatizada para a ordem de inicialização.

2. **Migração por Actor**
   - Migrações simultâneas para a mesma instância de Actor compartilham uma única Promise por cliente.
   - A entrada é removida da WeakMap após a conclusão ou falha, permitindo novas tentativas.
   - A migração continua idempotente e preserva a proteção contra esquemas futuros.

3. **Atualizações e renderização**
   - Atualizações de sistema feitas pela migração e pela inicialização de atributos/perícias usam `{ render: false }`.
   - A ficha solicita uma atualização visual explícita após a migração.
   - Solicitações de atualização visual são coalescidas por instância.
   - A inicialização de atributos/perícias compartilha a operação em andamento por instância da ficha.

4. **Ciclo de vida dos painéis flutuantes**
   - Operações assíncronas de abertura de painéis verificam a geração da interface antes de continuar.
   - Uma renderização antiga não pode abrir uma janela depois que o Floating UI foi substituído ou fechado.
   - O timer de troca de página é cancelado durante a limpeza.

5. **Hierarquias e snapshots de grupos**
   - Detecção de ciclos, coleta de descendentes, achatamento de linhas e construção de snapshots foram convertidos para percursos iterativos.
   - A profundidade dos grupos é calculada uma vez e reutilizada na composição visual.
   - Foram adicionados testes com 2.500 níveis, além de um teste de ciclo corrompido.

6. **Inicialização de atributos/perícias entre múltiplas fichas**
   - A Promise de inicialização agora é compartilhada por Actor, não apenas por instância de ficha.
   - Duas fichas abertas para o mesmo Actor aguardam a mesma operação e não iniciam gravações duplicadas.
   - Falhas continuam permitindo nova tentativa; somente uma inicialização concluída marca a ficha como pronta.

7. **Renderização de grupos do Canvas**
   - A renderização usa o índice de profundidade pré-calculado pela hierarquia, eliminando percursos repetidos pelos ancestrais.
   - O cálculo da profundidade máxima usa redução, evitando o limite de argumentos de `Math.max(...array)` em layouts grandes.
   - Foi adicionado teste de regressão executado no CI.

8. **Geometria de contato entre superfícies do Canvas**
   - Substitui a comparação incondicional de todos os pares por uma varredura espacial ordenada pelo eixo horizontal.
   - Descarta pares cujas caixas não podem se tocar, preservando candidatos de contato lateral, vertical e de canto.
   - Mantém o pior caso quadrático quando muitas superfícies realmente se sobrepõem, mas evita comparar todas as superfícies distantes em layouts dispersos.
   - Adiciona testes de contato e de 2.000 superfícies dispersas.

9. **Rejeições de persistência na interface**
   - Os listeners de edição de propriedades e de valores de recursos capturam a rejeição após o helper registrar o erro e notificar o usuário.
   - A fila continua recuperando-se de operações anteriores rejeitadas.
   - A causa raiz de falhas de gravação específicas ainda depende de reprodução no Foundry com os dados reais do Actor.
   - Falhas ao atualizar prévias visuais agora são registradas separadamente e não devem ser confundidas com falhas de persistência.

## Preservação

- Nenhuma migração foi executada contra dados de usuários durante esta alteração.
- Nenhum campo persistido foi removido ou renomeado.
- Nenhuma fórmula ou regra de jogo foi alterada.
- Manifesto e versão distribuída permanecem em 1.0.0.74.
- Nenhuma release desta revisão foi publicada nesta etapa do registro.

## Validação

- A primeira execução de CI da PR #42 passou na validação de regressões, sintaxe, manifesto, templates, estilos e geração do pacote.
- A execução posterior à última alteração precisa confirmar o estado integral desta branch.
- Testes automatizados também cobrem a preservação de atributos aninhados, a separação entre persistência e atualização visual e hierarquias de grupos profundas.
- As regressões de renderização de grupos e inicialização compartilhada passaram no CI do commit `d7393bd`.
- A regressão da varredura espacial foi adicionada depois e aguarda a execução do CI mais recente.
- Em 2026-11-21, os workflows `Validate NEXUS` e `Validate and Release` passaram no commit `d7393bd`; o pacote foi construído como artefato de validação, mas a publicação da release foi ignorada.
- Teste manual no Foundry VTT 14 build 360 continua pendente: abertura/fechamento de fichas, edição de propriedades, migração de Actors antigos, múltiplas fichas do mesmo Actor, tokens e layouts grandes.

## Próximas verificações de prioridade alta

- Reproduzir a falha de salvamento do Inspector com um Actor real e registrar a exceção original.
- Verificar o comportamento de `setFlag` durante a migração e o número efetivo de renderizações.
- Testar ciclos de fórmulas, aliases e interações com limites de profundidade.
- Testar ciclos de vida dos listeners, timers, observers e janelas flutuantes.
- Testar layouts com grande número de componentes e medir a performance no Foundry em execução.
- Comparar APIs efetivamente utilizadas com o Foundry VTT 14.360.

Este registro descreve somente mudanças já realizadas e verificações ainda pendentes; não declara a release pronta.

---

## Preparação de distribuição — candidata 1.0.0.145

- A release v1.0.0.143 já existe e contém o asset nexus.zip confirmado; sua tag e pacote não serão reutilizados.
- system.json foi atualizado para 1.0.0.145 e aponta para o futuro pacote da mesma versão.
- manifest.json permanece em 1.0.0.143, que é a última versão distribuída pelo canal estável.
- A sincronização do manifesto para 1.0.0.145 permanece sob responsabilidade do workflow oficial, depois da publicação e verificação do asset.
- A integração foi autorizada pelo usuário antes da validação funcional manual; a publicação de distribuição continua condicionada ao workflow oficial, e a validação no Foundry VTT 14 build 360 permanece pendente.

# Registro de estabilização — 2026-11-28

## Base e escopo

- Base de origem: NEXUS `1.0.0.143`, já publicada; versão candidata desta estabilização: `1.0.0.145`.
- Branch: `stabilization/v1.0.0.143-20261128`.
- PR de trabalho: #125, integrada à main no commit `c8b2ddd434043c0f6426d51ecd29a13575e74639`.
- Escopo: Biblioteca, preferências, serviços, cache de mídia, acessibilidade e documentação.

## Correções implementadas nesta rodada

1. **Pesquisa estruturada unificada**
   - O provedor NEXUS reutiliza o parser compartilhado.
   - O Foundry disponibiliza origem e classificações derivadas ao parser.
   - Consultas em referências salvas também respeitam os qualificadores; documentos referenciados não ignoram mais a pesquisa.
   - Busca por texto livre continua indexando etiquetas.

2. **Persistência atômica de preferências**
   - Adiciona atualização funcional serializada por usuário.
   - Cada gravação lê o snapshot mais recente antes de aplicar a mutação.
   - Explorer e Application migrados para atualizadores funcionais.
   - Testes cobrem gravações concorrentes e recuperação após falha.

3. **Paginação e totais das visões inteligentes**
   - Totais são calculados após filtros, em lotes limitados de referências.
   - Páginas percorrem referências até preencher a página com resultados correspondentes.
   - A ordem armazenada de favoritos/Recentes é preservada na resolução.
   - Erros dos provedores são propagados para estados vazios acionáveis e também sinalizados no contador quando há resultados parciais.

4. **Recentes**
   - A ordenação padrão mantém a ordem cronológica persistida, do mais recente para o mais antigo.

5. **Inspector e seleção**
   - Requisições antigas são invalidadas ao selecionar pastas, alterar seleção múltipla, trocar resultados ou desmontar o Explorer.
   - Falha ao registrar o histórico não impede a abertura do recurso.
   - Seleções obsoletas são removidas quando uma nova página substitui o catálogo; a seleção é mantida durante paginação incremental.

6. **Registro de serviços e diagnósticos**
   - Falhas de inicialização permanecem consultáveis após a instância falha ser removida.
   - O diagnóstico informa estado e mensagem de erro.
   - Uma nova inicialização bem-sucedida limpa a falha anterior.

7. **Cache de mídia**
   - Blobs maiores que o limite não são armazenados.
   - O total retornado representa bytes reais, sem mascarar ultrapassagens.
   - Leituras atualizam o último acesso; a remoção por pressão de espaço aplica LRU.
   - Uma substituição rejeitada por exceder o limite invalida o valor antigo sob a mesma chave, evitando cache obsoleto.
   - Testes cobrem rejeição de arquivos excessivos, descarte de entradas antigas, preservação dos itens recentemente acessados e invalidação de substituições excessivas.

8. **Ciclo de vida e acessibilidade**
   - Explorer possui descarte explícito dos listeners delegados.
   - A Application descarta o Explorer e listeners de raiz em remount/close.
   - Abas do Inspector suportam setas, Home e End.
   - Menus contextuais suportam navegação por teclado e restauração de foco.
   - A substituição de um menu existente descarta os listeners globais anteriores, evitando acúmulo de handlers e restauração de foco obsoleta.

9. **Documentação e regressões**
   - Corrigidas referências a um adaptador de ficha e a uma folha CSS que não existem na árvore atual.
   - Ampliados testes de pesquisa, preferências, smart views, seleção, listeners, teclado, serviços e cache.

## Preservação

- Nenhuma regra, fórmula ou mecânica do RPG foi alterada.
- Nenhum identificador persistente ou formato de dados foi migrado.
- Nenhuma gravação foi executada em dados reais de usuários.
- A release estável `1.0.0.143` permanece preservada; a main recebeu a integração da PR #125.
- Nenhuma release foi publicada.

## Validação automatizada

- `Validate NEXUS`: aprovado no HEAD `04f411d8b379f1c5dec6938dc178e4ca6558ac63` (workflow `46203584571`).
- `Validate and Release`: aprovado no mesmo HEAD (workflow `46203584548`); pacote candidato 1.0.0.145 construído, ZIP verificado e artefato enviado. A etapa de publicação foi ignorada corretamente por se tratar de PR.
- Verificação de sintaxe: 73/73 arquivos.
- Suíte automatizada: 55/55 arquivos de teste aprovados.
- Nenhum teste Playwright foi adicionado ou executado; o roteiro funcional do Foundry permanece manual.
- O runner registrou aviso não bloqueante de depreciação do runtime Node 20 nas actions v4; os workflows concluíram com sucesso. Atualização dessas dependências fica como manutenção de CI separada.
- O roteiro manual LIB-M01 a LIB-M12 foi registrado em `docs/TESTING.md`, com critérios de bloqueio para integração.

## Pendências deliberadamente não executadas

1. **Integração do cache ao processamento de mídia:** o cache está disponível como serviço lazy, mas o pipeline atual não define um contrato uniforme de saída Blob para todas as operações. Integrar sem esse contrato poderia alterar tipos de retorno e compatibilidade. Reavaliar quando houver um fluxo de mídia derivada que possa ser cacheado com segurança.
2. **Modularização do Catalog Explorer e Library Application:** adiada até a validação funcional da versão. A extração de controladores/renderers é melhoria estrutural, não correção necessária para o conjunto de bugs atual.
3. **Consolidação CSS:** adiada. As folhas atuais foram mapeadas; remover cascatas antes de capturas de referência e testes visuais teria risco desnecessário.
4. **Validação manual no Foundry VTT 14 build 360:** ainda pendente. CI não substitui testes de abertura/fechamento, persistência, busca, seleção, Inspector, compêndios e interação com outros módulos em uma instância real.

Este registro não declara a versão estável enquanto a validação manual no Foundry permanecer pendente.



## Colisão de tag e renumeração — 2026-11-29

- A integração da PR #125 foi realizada na main em `c8b2ddd434043c0f6426d51ecd29a13575e74639`, após autorização explícita do usuário.
- Os workflows no commit de integração passaram na validação automatizada. A etapa de release detectou que a tag `v1.0.0.144` já apontava para `891b344dc0662b76caa76fd0763512a58fda73b7`, referente à candidata anterior de Biblioteca de temas curada e tipografia, sem release GitHub correspondente.
- A tag existente foi preservada, sem exclusão ou movimentação. A versão da revisão integrada foi avançada para `1.0.0.145` para evitar reutilização de uma versão já reservada.
- O manifesto estável permanece em `1.0.0.143` até a publicação e verificação do asset `nexus.zip` da `1.0.0.145`.
- A validação funcional manual LIB-M01 a LIB-M12 no Foundry VTT 14 build 360 continua pendente e deve ser registrada após a instalação.


## Validação consolidada da candidata 1.0.0.145 — 2026-11-29

- Os arquivos de metadados e documentação foram consolidados na main com a versão candidata `1.0.0.145` e manifesto estável `1.0.0.143`.
- No HEAD consolidado `86f0918aa5a12e794485e32057b6a0a2ab105af2`, `Validate NEXUS` (workflow `46205690667`) e `Validate and Release` (workflow `46205690676`) concluíram com sucesso na etapa de validação e empacotamento; a etapa de release foi ignorada porque este commit era documental.
- As execuções anteriores durante a atualização sequencial de documentação encontraram estados intermediários inconsistentes e falharam; esses estados foram corrigidos e a validação do HEAD consolidado passou.
- A publicação estável será disparada por um commit dedicado com o marcador `[release]`, após esta consolidação.


## Versão final da revisão integrada — 1.0.0.150 — 2026-11-29

- A tag `v1.0.0.145` também já estava reservada por um commit anterior (`bfb33b978b1dcec60724496e5d22fcf308f81cc7`), sem release GitHub correspondente. A verificação das refs mostrou ainda as tags `v1.0.0.146`, `v1.0.0.147` e `v1.0.0.149` ocupadas por outros commits.
- Nenhuma tag anterior foi apagada, movida ou reutilizada. A revisão integrada da Biblioteca/infraestrutura passa a ser distribuída como `1.0.0.150`, próxima versão acima da maior tag já reservada.
- `system.json` declara `1.0.0.150` e aponta para `v1.0.0.150/nexus.zip`; `manifest.json` permanece na última release estável confirmada, `1.0.0.143`, até o workflow publicar e verificar o novo asset.
- A validação consolidada da versão candidata anterior passou em `Validate NEXUS` e `Validate and Release`; esta atualização final executará novamente CI e empacotamento antes da publicação.
- A validação funcional manual LIB-M01 a LIB-M12 no Foundry VTT 14 build 360 continua pendente e deve ser realizada após a instalação.

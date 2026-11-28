# Estabilização da versão 1.0.0.143

## Referência e segurança

- Base: branch `main`, versão `1.0.0.143`.
- Commit-base: `1734f479cbec60b30c9c9f3c7c54920263704a1c`.
- Branch de trabalho: `stabilization/v1.0.0.143`.
- A branch `main`, o manifesto estável e as releases publicadas não devem ser alterados durante esta rodada.
- Nenhuma regra do NEXUS RPG, identificador persistente ou estrutura de dados deve ser alterada sem justificativa, migração e teste explícitos.

## Método

Cada item só pode ser encerrado após: causa reproduzida ou confirmada por inspeção; correção mínima; teste de regressão; execução da suíte; revisão do diff; e, quando afetar UI, persistência, permissões, ciclo de vida ou APIs Foundry, validação no Foundry VTT 14 build 360.

CI e empacotamento não substituem validação funcional real. A versão não deve ser declarada funcionalmente estável enquanto a rodada manual no Foundry permanecer pendente.

## Controle de execução

| ID | Item | Estado |
|---|---|---|
| S-01 | Unificar pesquisa estruturada nos provedores nativos da Biblioteca | CI e pacote aprovados; validação no Foundry pendente |
| S-02 | Serializar gravações de preferências sem sobrescrever snapshots recentes | CI e pacote aprovados; validação no Foundry pendente |
| S-03 | Corrigir contadores e paginação das visualizações inteligentes | CI e pacote aprovados; validação no Foundry pendente |
| S-04 | Corrigir ordenação cronológica de Recentes | CI e pacote aprovados; validação no Foundry pendente |
| S-05 | Invalidar carregamentos assíncronos obsoletos do Inspector | Pendente |
| S-06 | Eliminar seleção múltipla obsoleta | Pendente |
| S-07 | Preservar falhas no diagnóstico do Service Registry | Pendente |
| S-08 | Fazer o cache respeitar limites e política de eviction | Pendente |
| S-09 | Avaliar e integrar cache ao pipeline somente com critério de validade | Pendente |
| S-10 | Garantir cleanup de listeners e ciclo de vida do Explorer | Pendente |
| S-11 | Validar foco e navegação por teclado | Pendente |
| S-12 | Padronizar estados de carregamento, erro e cancelamento | Pendente |
| S-13 | Modularizar o Catalog Explorer incrementalmente, se os contratos justificarem | Pendente |
| S-14 | Reduzir concentração de responsabilidades no Library Application | Pendente |
| S-15 | Organizar CSS por domínio sem alterar a cascata de forma ampla | Pendente |
| S-16 | Corrigir referências documentais desatualizadas | Pendente |
| S-17 | Ampliar testes comportamentais e de regressão | Pendente |
| S-18 | Validar fluxos no Foundry VTT 14 build 360 | Pendente |

## Registro de alterações

### S-01 — Pesquisa estruturada

- O parser compartilhado já era utilizado pelo Foundry Document Bridge, mas o provedor NEXUS usava comparação textual simples.
- A pesquisa do provedor NEXUS passa a usar o parser comum antes da paginação, preservando AND, frases, qualificadores, exclusões e normalização de acentos.
- A busca textual passa a considerar metadados relevantes do recurso, incluindo tipo, categoria, origem, provedor e etiquetas.
- O filtro defensivo do registro aplica o mesmo contrato aos provedores que não sejam o bridge Foundry.
- Testes cobrem parser, provedor NEXUS, filtro defensivo do registro e consulta estruturada em provedor adicional. A primeira rodada de CI aprovou o parser/provedor; a nova cobertura aguarda execução. Validação funcional no Foundry VTT 14 build 360 continua pendente.

### S-02 — Persistência transacional das preferências

- A gravação de snapshots completos foi substituída por operações de leitura-modificação-gravação executadas sobre o estado persistido mais recente.
- As operações são serializadas por usuário, com recuperação da fila após falha de gravação.
- As ações da Application e do Catalog Explorer foram migradas para atualizadores; não devem mais gravar snapshots obtidos antes da entrada na fila.
- Foram adicionados testes de concorrência, recuperação após falha e isolamento entre usuários. CI passou com 56/56 arquivos de teste e 74/74 verificações de sintaxe; validação funcional no Foundry ainda pendente.

### S-03 — Contagem e paginação de visualizações inteligentes

- O total agora é calculado com as mesmas consultas, filtros e referências usadas pela visualização, em lotes de até 500 IDs.
- A paginação mantém a ordem das referências salvas e só oferece próxima página enquanto ainda houver resultados filtrados não exibidos.
- Testes cobrem coleções acima de um lote, filtros e páginas vazias causadas por filtros. CI passou com 56/56 arquivos de teste e 74/74 verificações de sintaxe; validação no Foundry pendente.

### S-04 — Ordem cronológica de Recentes

- A ordem salva em `preferences.recent` agora é preservada pelo catálogo, sem ser substituída pela ordenação alfabética geral.
- O seletor exibe `Acesso: mais recente`; na visualização Recentes, os controles de ordenação ficam desabilitados e identificam explicitamente a ordem cronológica. Em outras visualizações, a ordenação recente pode ser selecionada normalmente.
- Teste de regressão valida a ordem por referência e garante que o array original não seja mutado. CI passou com 56/56 arquivos de teste e 74/74 verificações de sintaxe; validação no Foundry pendente.

## Limitações conhecidas

- Nenhum teste funcional em cliente Foundry VTT real foi executado por esta rodada automatizada.
- A pesquisa de provedores de terceiros deve ser validada conforme o contrato que cada adaptador implementa; a filtragem defensiva após a paginação não substitui a obrigação do provedor de filtrar antes de paginar.

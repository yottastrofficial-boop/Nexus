## 1.0.0.187 — Remaster estrutural da ficha: lifecycle e renderização

- Remove a ativação duplicada do Canvas durante a renderização; `NexusActorSheet._onRender` passa a ser o único responsável por ativá-lo após a atualização de mídia e componentes vinculados.
- Adiciona controle de geração por instância para continuações assíncronas de renderização.
- Invalida renderizações obsoletas quando uma nova renderização começa e durante o fechamento, impedindo a instalação tardia de listeners, Hooks, inscrições e controles.
- Preserva os fluxos de migração e gravação já iniciados; não altera schemas, IDs, flags, destinos de persistência, API pública, layout ou dados existentes.
- Corrige a documentação do tratamento de erros de gravação e evita notificações/logs duplicados.
- Acrescenta testes de regressão para renderizações sobrepostas, fechamento, reabertura e associação do tratamento de rejeições ao fluxo serializado.
- CI e empacotamento aprovados antes da publicação pelo workflow oficial.
- A validação funcional no Foundry VTT 14.360 permanece pendente; o último checkpoint funcional confirmado continua em 1.0.0.70. A publicação não equivale à aprovação manual.

## 1.0.0.186 — Modernização arquitetural da ficha e API pública de propriedades

- Integra a fachada pública lazy `game.nexus.properties` para leitura, catálogo, descrição, resolução, gravação serializada, invalidação e assinatura de atualizações.
- Centraliza a leitura de propriedades no Actor Property Read Model e no resolver contextual, preservando os destinos físicos e os formatos legados.
- Encaminha gravações físicas por `Actor.update`, aliases personalizados por `nexus.customData` e fórmulas pelo fluxo serializado existente.
- Integra o seletor de propriedades e o Inspector à API pública, mantendo validações de tipo, fórmulas, mídia e cores.
- Conecta a reatividade da ficha às inscrições da API e remove inscrições no teardown.
- Adiciona testes de regressão para aliases, propriedades virtuais, percentuais derivados, gravações, expressões, notificações e lifecycle.
- Atualiza os contratos arquiteturais, a auditoria e o roadmap.
- CI, testes automatizados e empacotamento aprovados após a integração na `main`.
- A validação visual/funcional em sessão real do Foundry VTT 14.360 não foi executada nesta atualização; o último checkpoint funcional confirmado permanece em 1.0.0.70.

> Esta versão foi integrada e publicada por autorização explícita do responsável pelo projeto. A aprovação automatizada não deve ser interpretada como validação funcional no cliente Foundry.


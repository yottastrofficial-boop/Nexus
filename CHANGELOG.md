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


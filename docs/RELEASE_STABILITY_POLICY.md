## Preparação de publicação — 1.0.0.197

A versão corrige a estabilidade do Canvas e as operações de agrupamento. O pacote só deve ser publicado após a aprovação do workflow oficial de validação.

- Grupos usam quadro geométrico independente, preservado sem migração destrutiva dos dados antigos.
- Mover e redimensionar o quadro não escala os componentes.
- Operações de exclusão, duplicação, cópia e colagem preservam relações hierárquicas.
- A limpeza do estado de interação é aplicada aos caminhos bloqueados e sem gesto.
- Validação visual/funcional manual em Foundry VTT 14.360 continua obrigatória.

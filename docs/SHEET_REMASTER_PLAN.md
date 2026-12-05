# Remaster estrutural da ficha — NEXUS

**Início:** 2026-12-05  
**Base:** `main` após a publicação 1.0.0.186  
**Branch de trabalho:** `refactor/sheet-remaster-phase-1-2026-12-05`  
**Escopo:** modernização interna da ficha existente, sem redesenho ou mudança deliberada de comportamento.

## Objetivo

Preservar a ficha NEXUS como produto — identidade, organização, Canvas, painéis, ferramentas, componentes e fluxos — enquanto seu código é progressivamente limpo, reorganizado e atualizado. Corrigir defeitos comprovados e melhorar funções antigas sem introduzir uma segunda implementação ou alterar dados persistidos sem migração explícita.

O remaster não é uma reconstrução visual. Mudanças de interface só serão feitas quando necessárias para corrigir um problema funcional, de acessibilidade ou de compatibilidade já identificado.

## Princípios obrigatórios

- A `main` é a fonte de verdade; cada etapa começa confirmando seu HEAD.
- Trabalhar em branch isolada e integrar por PR após validação.
- Preservar IDs, schemas, flags, caminhos de propriedades, formatos de layout e APIs públicas.
- Reutilizar Service Registry, API pública de propriedades, Biblioteca, Canvas, hierarquia de grupos, Runtime de Lógica e Design System existentes.
- Não criar serviços ou motores paralelos para capacidades já existentes.
- Separar responsabilidades por domínio e manter fachadas de compatibilidade durante migrações.
- Preferir extrações pequenas e funções puras antes de alterar controladores ou a UI.
- Não executar gravações durante preparação/renderização.
- Cada listener, observer, subscription e controlador deve possuir cleanup idempotente.
- Corrigir falhas silenciosas: erros de persistência devem ser registrados e comunicados sem mascarar a falha.
- Não atualizar o manifesto estável manualmente. A sincronização é responsabilidade do workflow oficial após integração, empacotamento e publicação confirmados.

## Linha de base conhecida

A auditoria arquitetural identificou concentração na classe principal da ficha (`scripts/sheets/actor-sheet-v1.0.0.js`, cerca de 4.041 linhas e 260 KB), no arquivo geral de listeners (`scripts/sheets/actor-sheet-listeners.js`, cerca de 1.294 linhas e 95 KB) e em controladores de interação do Canvas. Há módulos especializados para propriedades, renderização, mídia, foco, viewport, interações, grupos e janelas que devem ser tratados como fronteiras existentes, não substituídos automaticamente.

A modernização de propriedades da 1.0.0.186 fornece a fachada `game.nexus.properties`, o Read Model e gravações serializadas. O remaster deve migrar consumidores remanescentes para esses contratos quando a inspeção confirmar que isso é seguro.

## Fases propostas

| Fase | Domínio | Resultado esperado |
|---|---|---|
| 0 | Baseline e contratos | Mapa atualizado de ciclo de vida, dependências, leitores/escritores e testes |
| 1 | Persistência e listeners de propriedades | Erros visíveis, fluxo único de gravação e regressões cobertas |
| 2 | Bootstrap e ciclo de vida da ficha | Inicialização, renderização, atualização e fechamento previsíveis |
| 3 | Renderização e preparação de dados | Renderers especializados, sem efeitos persistentes durante render |
| 4 | Canvas e grupos | Controladores menores, preservando seleção, geometria, hierarquia e layouts |
| 5 | Painéis, ferramentas e janelas | Lifecycle/cleanup consistente e compatibilidade com Workspace |
| 6 | Inspector e ferramentas de edição | Ownership e comandos claros, sem duplicar estado ou persistência |
| 7 | NPC e tipos de Actor | Comportamento compatível entre fichas e dados existentes |
| 8 | CSS e templates | Consolidação localizada, sem redesign global |
| 9 | Compatibilidade e release | Migração/atualização, CI, pacote e validação manual no Foundry V14 |

A ordem pode ser ajustada quando a auditoria encontrar uma dependência real ou um defeito prioritário. Não se deve avançar por mera contagem de arquivos extraídos.

## Primeira correção — fase 1

O listener de edição de propriedades executava a fila serializada e terminava com `.catch(() => {})`, descartando completamente falhas de persistência. A primeira alteração substitui esse descarte por um tratador que registra o erro no console e apresenta uma notificação ao usuário. Testes cobrem o tratador, sua segurança quando a UI não está disponível e o vínculo do tratador ao fluxo do listener.

Essa correção não altera os valores, fórmulas, destinos de gravação ou regras de serialização.

## Gates de conclusão de cada etapa

1. Contrato e comportamento anterior documentados.
2. Testes de regressão para o caso alterado.
3. Suíte completa e verificação de sintaxe aprovadas na CI.
4. Build/ZIP validado quando a etapa afetar o pacote.
5. Teste no Foundry VTT 14.360 quando envolver UI, persistência, permissões, janelas ou lifecycle.
6. Documentação atualizada sem declarar validação que não ocorreu.

## Estado atual

- [x] Branch isolada criada a partir da publicação 1.0.0.186.
- [x] Primeira falha silenciosa de persistência identificada e corrigida na branch.
- [x] Testes de regressão adicionados.
- [ ] CI da branch/PR.
- [ ] Validação funcional no Foundry VTT 14.360.
- [ ] Integração na `main`.
- [ ] Publicação e sincronização oficial do manifesto.

A versão 1.0.0.186 e o manifesto estável permanecem inalterados até os gates de publicação serem cumpridos.

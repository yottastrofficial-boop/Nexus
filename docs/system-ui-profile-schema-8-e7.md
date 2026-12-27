# E7 — Auditoria de compatibilidade e plano de migração

Estado: auditoria concluída e plano executado na PR #335. Base: cadeia E2–E6 até Slider, PRs #330–#334. A validação automatizada da E7 passou; homologação manual no Foundry V14.360 permanece pendente. Esta etapa não altera a ficha, o manifest, a versão estável ou a publicação.

## Objetivo

Retirar a duplicação de propriedades visuais entre `systemUI` e `systemComponentOptions`, eliminando a reconciliação temporária em que o legado vence, sem perder comportamentos, CSS, perfis antigos, dados desconhecidos ou personalizações da ficha.

## Inventário de responsabilidades

| Área | Situação observada na base E6 | Direção E7 |
|---|---|---|
| `systemUI` | Fonte nova das propriedades visuais em família, componente e variante | Continua como única fonte da cascata visual |
| `systemComponentOptions` | Ainda contém valores completos de estilo e comportamento | Mantém somente propriedades `role: behavior` enquanto consumidores existentes precisarem do campo |
| `projectSystemUIToLegacyOptions` | Projeta valores visuais de volta ao formato antigo | Remover após atualizar todos os escritores e consumidores |
| `normalizeSystemUI` | Para schema 7, diferenças no legado podem criar/substituir overrides visuais | Não reconciliar schema 8; schema 7 deve ser migrado com precedência explícita |
| `design-profile.js` | Defaults e normalização ainda materializam opções completas | Materializar apenas comportamento no formato novo |
| Estúdio | Edita propriedades visuais via `systemUI`; alguns caminhos ainda projetam para o legado; comportamento e seletor de variante permanecem em opções | Escrita visual somente em `systemUI`; comportamento continua separado |
| Adaptador | Resolve estilo em `systemUI` e combina com opções legadas | Combinar resolvedor visual com comportamento preservado, sem ler estilos do legado |
| Settings e Library | Snapshots e compatibilidade foram introduzidos para schema 7 | Expandir o limite de migração para schema 8 e preservar recuperação bruta |
| Ficha | Usa `componentOptions`, `componentStyles` e estrutura própria | Fora do escopo; invariância obrigatória |

## Migração proposta: schema 7 → schema 8

1. Interpretar o perfil de origem sem mutá-lo.
2. Preservar integralmente o namespace `systemUI` válido já existente. Para schema 7, ele é a fonte visual primária porque a edição E1b–E6 o mantém sincronizado com o campo antigo.
3. Remover de `systemComponentOptions` todas as propriedades catalogadas com `role: style`; não projetar nem comparar valores visuais antigos contra `systemUI`.
4. Manter propriedades `role: behavior` (incluindo o seletor `variant`, estados, conteúdo e capacidades) com normalização pelo schema do catálogo.
5. Dados de componentes/propriedades desconhecidos ou removidos devem permanecer em `systemUI.orphans` ou em uma área de compatibilidade explicitamente preservada; não devem ser aplicados.
6. Para schema ≤6, executar a conversão histórica para `systemUI` antes da limpeza. O valor legado válido diferente do padrão continua sendo convertido em override, conforme o contrato v7.
7. Preservar `systemComponentStyles`, CSS, paleta, tipografia, layout, acessibilidade, campos desconhecidos e todos os dados de ficha.
8. A migração deve ser pura, idempotente, limitada em tamanho e gerar diagnósticos para valores inválidos ou dados que não podem ser aplicados.

### Precedência por versão

- **Schema ≤6:** legado é a origem histórica; converter estilos para `systemUI`, depois separar comportamento.
- **Schema 7:** `systemUI` vence para estilo. Valores legados de estilo são duplicatas de compatibilidade, não edições novas; descartá-los do campo operacional após preservar eventuais chaves desconhecidas.
- **Schema 8:** somente `systemUI` fornece estilo; não existe reconciliação entre os namespaces.
- **Schema futuro:** recusar importação/sobrescrita, mantendo o comportamento de proteção já existente.

## Escritores e leitores que precisam ser atualizados

- `scripts/core/system-ui-profile.js`: normalização, migração e remoção da projeção visual.
- `scripts/core/design-profile.js`: versão do schema/formato, defaults, normalização, importação/exportação e relatório de migração.
- `scripts/apps/design-studio.js`: remover chamadas de projeção após edição visual; manter escrita de comportamento e seletor de variante.
- `scripts/core/system-ui-adapter.js`: combinar comportamento persistido com valores visuais resolvidos; nunca obter estilo do campo de comportamento.
- `scripts/core/design-system.js` e integrações da Library: ampliar critérios de snapshot/compatibilidade para schema 8, mantendo cópias brutas recuperáveis.
- Testes de migração, contrato do Estúdio, adaptador, Library, snapshots, round-trip e integridade da ficha.

## Riscos e critérios de bloqueio

- Não remover `systemComponentOptions` por inteiro: isso apagaria comportamentos ainda usados pelo Estúdio e pelo adaptador.
- Não inferir comportamento a partir de nomes de propriedades; usar exclusivamente `schema.role`.
- Não permitir que normalizar um perfil schema 8 recrie opções visuais no campo comportamental.
- Não permitir que uma edição comportamental altere `systemUI`, ou que uma edição visual altere comportamentos.
- Não apagar snapshots brutos existentes nem sobrescrevê-los com perfis já migrados.
- Não alterar `componentOptions`, `componentStyles`, `components` nem a geometria/estrutura das fichas.

## Matriz mínima de testes E7

1. schema 6 com estilos diferentes do padrão: conversão histórica e limpeza correta.
2. schema 7 com divergência artificial entre `systemUI` e legado: prevalece `systemUI`.
3. schema 7 com comportamentos e seletor de variante: todos preservados e normalizados.
4. schema 8 repetidamente normalizado: resultado idêntico, sem campos visuais no legado.
5. propriedades desconhecidas, inválidas e componentes removidos: preservados sem aplicação e diagnosticados.
6. exportar/importar perfil e tema: round-trip sem perda.
7. salvar/recuperar snapshots de campanha e usuário: cópia bruta preservada.
8. perfis da Library antigos: listados e migrados em memória; futuros protegidos.
9. integridade da ficha: `componentOptions`, `componentStyles` e `components` inalterados.
10. adaptador: estilo vem somente do resolvedor; comportamento vem somente do namespace de comportamento.

## Limites de validação

CI e testes DOM/Node não substituem homologação visual, teclado e acessibilidade no Foundry V14.360. Nenhuma conclusão de homologação manual será declarada sem execução real no Foundry.

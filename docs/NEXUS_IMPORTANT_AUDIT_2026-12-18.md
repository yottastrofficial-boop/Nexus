# NEXUS — Auditoria de `!important` (2026-12-18)

Branch `ui/slop-cleanup-1.0.0.260`. Sem alteração de `main`, versão, manifestos, release ou PR. `nexus-library-final-overrides.css` intacto (diff vs `main` = 0). **Validação visual no Foundry 14.360: não realizada.**

## 1. Contagem
| Folha | Início | Fim |
|---|---|---|
| nexus-v1.0.0.css | 2540 | 2087 |
| nexus-universal-library.css | 1255 | 766 |
| nexus-design-system.css | 525 | 509 |
| nexus-floating-panels.css | 117 | 111 |
| nexus-library-final-overrides.css (fora de escopo) | 307 | 307 |
| nexus-actor-sheet-quality.css | 2 | 2 |
| **Total** | **4746** | **3782** |

(964 declarações removidas; a contagem é consequência, não meta. A diferença de 965→964 é a declaração restaurada, ver C-1.)

## 2. Método
Uma declaração só foi removida se **provadamente anulada**: existe outra `!important`, mesma propriedade, **mesmo seletor textual** (por alternativa), mesmo contexto de `@media`/`@container` (ou a vencedora é incondicional) e posterior na ordem de carregamento. Com seletor idêntico a especificidade é igual e a posterior sempre vence em todo elemento que a primeira atinge, então a primeira nunca é aplicada. Não se removeu nada por "parecer semelhante". Declarações em `final-overrides` não foram editadas. 66 declarações têm só *algumas* alternativas de seletor anuladas; ficaram intactas (editar listas de seletor é mais arriscado).

## 3. Classificação das 3782 restantes (heurística por seletor/propriedade)
| Classe | Qtde | Observação |
|---|---|---|
| Em disputa de especificidade / a verificar | 3127 (v1 1849, universal 752, DS 424, floating 102) | precisam de DOM real para provar |
| Compatibilidade com Foundry | 205 (v1 110, DS 84, univ 6, floating 5) | `#chat-log`, `.window-*`, sidebar etc.; mantidas |
| Exceção de tema | 39 (v1) | Steam/Linux/Medieval; identidade preservada |
| Elemento personalizado (`nexus-color-picker`) | 35 (v1) | host estilizado de fora do Shadow DOM |
| Sobrescrita parcial (alternativas mortas) | 67 | próxima fase |
| `final-overrides` | 307 | fora de escopo |
Das 2.966 não-final restantes, **602 não têm nenhum concorrente no CSS do NEXUS** (v1 375, universal 124, DS 99, floating 4) para a mesma propriedade/elemento-alvo. Elas só podem existir para vencer o CSS do Foundry, estilos inline ou um Shadow DOM — **candidatas, não provadas**, para a fase de validação no Foundry.

## 4. Conflitos encontrados (contratos que protegiam valores mortos)
Cinco testes afirmavam valores que **nunca eram aplicados**; a remoção os expôs. Foram reescritos para o valor efetivo (nada foi relaxado):
1. Largura da Biblioteca: testes afirmavam `900px`; o efetivo é `min(1120px, …)` (v1 ~3037). A frase "Comportamento e Biblioteca compartilham largura" era falsa (Comportamento = 900px em floating-panels).
2. `.nexus-canvas-scroll` (DS): teste afirmava `padding:8px`; efetivo é `padding:0` + `overflow:auto`.
3. Seleção `.is-group-inspecting`: teste afirmava mistura 88%/accent; efetivo é 82%/18% com `--nexus-highlight-color`, borda sólida.
4. Prévia de composição salva: teste afirmava `104px`; efetivo na Biblioteca é `height:100%`.
5. Teste do chat (ver C-1).

### C-1 — conflito aberto, decisão do dono
`html.nexus-design-system #chat-log .message-content`: v1 declara `background: transparent !important` (contrato "histórico plano, sem cartões aninhados"), mas `nexus-design-system.css` (linhas ~869 e ~990, carregada depois) aplica `var(--nexus-ui-surface-raised) !important`, e o cabeçalho usa `--nexus-ui-surface`. **O efeito real é cartão aninhado**, contra a intenção declarada. Não alterei o visual: a declaração de v1 foi mantida (morta) e o teste de cascata a lista como exceção explícita. Decidir: (a) achatar removendo as regras da DS, ou (b) aceitar o cartão e corrigir comentário/teste.

## 5. Problemas arquiteturais
- **v1 × DS:** a DS redeclara os mesmos seletores de v1 com `!important`; o resultado eram ~960 declarações mortas. A origem é sobreposição de camadas (v1 legado + DS + universal-library + final-overrides), não a necessidade de `!important`. A direção correta é consolidar a regra vencedora em um único arquivo, não somar outro override.
- **Biblioteca:** blocos "1.0.0.19", "responsivo" e regras antigas de largura/altura coexistiam com a versão atual (largura 900 → 1120).
- **`nexus-color-picker`:** ~35 `!important` em v1 sobre o host vencem as regras não-importantes de floating-panels (altura 30px × 34px, borda 0 × 1px, padding 0 × 2px) e o inspetor força 42px. Consolidar numa única regra por contexto é a próxima ação; precisa de verificação visual.
- **Steam glass / gradiente do body Steam:** mantidos como identidade, sem prova de sobrescrita.
- Contratos que testam texto de CSS sem checar a cascata efetiva foram a causa de cinco valores mortos "protegidos".

## 6. Testes
- Novo `tests/important-cascade-contract.test.mjs`: bloqueia nova `!important` anulada por outra de mesmo seletor/propriedade/contexto (permite fallbacks na mesma regra, como `display:block; display:-webkit-box`, e a exceção C-1).
- Ajustados: `sheet-layout-fit`, `sheet-theme-scope`, `validate-package` (3 asserções) para valores efetivos.
- `node tests/run-all.mjs`: 154/154; `node tests/validate-package.mjs`: rc=0; chaves CSS balanceadas.
- Estes são testes sintéticos de texto CSS; **não validam o visual no Foundry**.

## 7. Arquivos modificados
`styles/nexus-v1.0.0.css`, `nexus-universal-library.css`, `nexus-design-system.css`, `nexus-floating-panels.css`; testes `sheet-layout-fit`, `sheet-theme-scope`, `validate-package`, novo `important-cascade-contract`; este documento.

## 8. Pendências e riscos
- Seleção/foco/desabilitado: não alterei regras de estados; as declarações removidas eram anuladas por outras de mesmo seletor, mas só o Foundry confirma o resultado visual.
- 67 alternativas parciais, 602 candidatas sem concorrente, 3127 "a verificar": precisam de inspeção no DOM real.
- Consolidação do `nexus-color-picker` e decisão C-1.
- Comparar capturas antes/depois no Foundry 14.360: Biblioteca (lista/grade/composições), ficha (canvas e seleção de grupo), chat, painéis flutuantes, temas Steam/Linux/Medieval.

## 9. Diagnóstico para a revisão funcional das interfaces
Ordem sugerida: (1) Biblioteca (lista, grade, inspetor, composições salvas) — maior densidade de regras legadas e um painel com largura efetiva diferente da documentada; (2) editor (inspetor de componentes, color-picker); (3) ficha em modo jogo/edição (canvas-scroll, seleção de grupos); (4) painéis flutuantes (Comportamento 900px × Biblioteca 1120px); (5) chat (C-1). Para cada uma: capturas no Foundry em 3 temas, estados hover/foco/selecionado/desabilitado, larguras estreita/padrão/larga.

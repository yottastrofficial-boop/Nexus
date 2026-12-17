# Reconstrução visual dos painéis do Editor — estado e planejamento (base 1.0.0.259)

Branch: `ui/editor-panels-rebuild`. `main` permanece em 1.0.0.259; manifesto, versão e releases **não** foram alterados.
Nada foi validado no Foundry VTT 14.360. Testes automáticos não substituem a validação visual. Critério de qualidade: a interface melhorar, perder o aspecto genérico (cartões, bordas e componentes repetidos) e preservar a funcionalidade — quantidade de CSS removido não é medida de qualidade.

## 1. O que foi feito e o que realmente está provado

| Item | Resultado | Confiança |
|---|---|---|
| README alinhado à versão publicada 1.0.0.259 | Concluído; `validate-package` volta a passar | Verificado por teste |
| Tokens `--nexus-type-*` e `--nexus-radius-*` | Definidos e aplicados às famílias de painel (declarações `font-size` e `border-radius` longhand) | Verificado por teste; **sem validação visual** |
| Lacuna da fundação | Declarações `font:` abreviadas abaixo de 11px não foram tratadas (ex.: rótulo "ORIGEM DO NEXUS" 8px e `code` 10px em Estrutura de Dados; 8 ocorrências) | Pendente |
| Organização — definição única da árvore | Consolidada em `nexus-floating-panels.css`; contrato `tests/layers-panel-tree-contract.test.mjs` impede múltiplas definições | Estrutura verificada; **efeito visual NÃO garantido (ver 2.1)** |

### Correção ao registro anterior
O status "Organização reconstruída" estava otimista. A auditoria desta etapa mostrou que a definição consolidada **provavelmente não surte o efeito visual pretendido**, porque é sobrescrita pelo bloco compartilhado da 1.0.0.259 (seção 2.1). O contrato de teste só prova *quem define* a árvore, não *como ela renderiza*. Estado correto: **definição consolidada, efeito visual não comprovado e provavelmente anulado**.

## 2. Problemas reais encontrados

### 2.1 Causa transversal: bloco "1.0.0.259 — final shared editor-menu presentation" (`nexus-floating-panels.css`, ~929–1083, e salvaguardas 1.0.0.255 ~874–927)
Esse bloco usa `!important` e especificidade alta (`html.nexus-design-system .nexus-panel-window .nexus-menu-panel …`) e, por isso, vence qualquer regra específica de painel, inclusive as anteriores e as minhas. O que ele impõe a **todos** os painéis:
- toda seção (`.nexus-inspector-section`, `.nexus-settings-section`, `.nexus-group-inspector-block`, `.nexus-alias-existing`, `.nexus-alias-create`, `.nexus-alias-formula`) vira cartão com borda, raio 8px, fundo translúcido e padding 12px → **cartão dentro de cartão**;
- todo `button` sem `aria-label` e sem ícone único vira caixa de 32px com borda e fundo sólido, com `box-shadow: none`. Isso atinge as linhas da árvore da Organização (os `button.nexus-layer-row` não têm `aria-label`): seriam caixas de 32px, e a barra de seleção e os indicadores de arrastar/soltar (`box-shadow`) são anulados;
- todo `label` vira coluna; todo campo ganha 34px; grades `*-grid` forçadas a 2 colunas (`repeat(2, …) !important`), sendo reduzidas a 1 coluna só por uma regra `!important` em janelas estreitas.
Consequência de projeto: **nenhuma reconstrução de painel é confiável enquanto esse bloco existir como está.** Ele é a primeira etapa (Etapa 0), não um detalhe.

### 2.2 Configurações
Template: `nav.nexus-settings-rail` com **um único botão** + `.nexus-settings-drawer` com **uma única seção** (4 controles: exibir grade, encaixar na grade, tamanho da grade, alinhamento inteligente).
- Estrutura: a navegação por categorias não tem função com uma categoria; hoje é escondida por um remendo de CSS (`.nexus-settings-rail:has(> button:only-child) { display: none }`), não resolvida no template.
- Rótulo: a seção chama-se "Organização", o mesmo nome do painel de camadas (Organização) → ambiguidade. Os controles são de grade e alinhamento.
- Proporção: a janela abre em 400×600 (`panelSizes`, igual para todos) para 4 controles → conteúdo vazio.
- CSS: três camadas definem o painel (v1, Design System, floating) + o bloco 259; cartão da seção vem do bloco 259.
- Contrato com o JS (preservar): `data-settings-section`, `data-settings-panel`, `data-layout-setting`, classes `active`/`hidden`.

### 2.3 Estrutura de Dados
DOM real (custom/numérico): `section.alias-create` > …; `section.alias-existing` > `article.alias-card` > `section.alias-formula` → até **três níveis de contêineres**. No modo "Dados do sistema": `section.alias-existing` > `article.alias-card`.
- Definições concorrentes: v1 define `.nexus-alias-card` como cartão, depois como plano (`border:0 !important`), o Design System e o floating definem de novo, e o bloco 259 devolve o cartão a `create`/`existing`/`formula`. O resultado efetivo é incoerente: container externo com cartão, registro interno plano, fórmula de novo em cartão.
- Densidade: em 400px, após padding do painel + seção + registro, cada campo de grade de 2 colunas fica com ~140–160px; rótulos como "Bônus de rolagem" ficam apertados.
- Tipografia: rótulos e `code` do bloco "origem" abaixo de 11px (declarados com `font:` abreviado).
- Funcional (preservar): `data-alias-*`, `data-native-property-*`, `data-alias-mode` (abas Campos próprios / Dados do sistema); estado em `nexus.aliasEditorMode`, `selectedAlias`, `selectedNativeProperty`; a troca de modo re-renderiza a ficha.

### 2.4 Efeitos colaterais da reconstrução da Organização (item 5)
- **Sobrescrita pelo bloco 259**: ver 2.1 (principal).
- A exclusão `button.active:not(.nexus-layer-row)` na regra temática global é segura: só retira as linhas da árvore da regra "botão ativo = azul sólido"; demais botões ativos e `[aria-selected]` seguem iguais.
- Regras `.nexus-layer-list button…` removidas: dentro da lista só existem `row` e `state`; sem outros consumidores encontrados no template e nos scripts.
- A barra criada por JS `nexus-layer-commands` ("Mover seleção para…", `actor-sheet-listeners.js`) e `nexus-layer-rename-input` mantêm suas regras; a barra ainda é um cartão próprio (v1 ~6083). A Organização tem hoje **três faixas de controle antes da árvore** (Adicionar/ordem, busca e "Mover seleção"): candidata a simplificação.
- Suíte completa passou; o contrato novo não cobre a renderização.

## 3. Padrões: compartilhados × específicos

**Compartilhar (uma definição, sem `!important`, opt-in por classe do componente):**
- tokens (tipografia, raios, espaçamento, altura de controle) e escala mínima 11px;
- janela: cabeçalho, título, área de rolagem, margens;
- campo (rótulo acima, controle 32px), checkbox em linha, botão (padrão / primário / perigo / ícone), abas sublinhadas, foco visível;
- título de seção = título + separador fino (**sem caixa**), estado vazio, mensagens.

**Manter específico (identidade funcional):**
- Organização: lista densa de 28px com recuo, guia e indicadores de arrastar/soltar;
- Estrutura de Dados: editor do registro selecionado (única superfície legítima de cartão) com cabeçalho de nome/identificador/ações;
- Comportamento: fluxo gatilho → condição → ação, expansível;
- Aparência Global: grade de tokens com amostra de cor;
- Propriedades: abas contextuais do inspetor;
- Configurações: formulário curto agrupado por assunto;
- Biblioteca: explorador (navegação | recursos | inspetor), já com camada própria.

## 4. Ordem proposta e escopo

| Etapa | Escopo | Depende de | Risco |
|---|---|---|---|
| 0 | Reescrever o bloco 259/255 sem `!important`: seção sem cartão por padrão; botão/campo por componente (classes opt-in) com exceções explícitas (abas, árvore, ícones); tratar `font:` abreviado; manter funcionalidade | capturas do Foundry para calibrar | **Alto** (afeta 6 painéis) — fazer primeiro e com captura antes/depois |
| 1 | Configurações: renderizar a navegação de categorias só quando houver mais de uma; renomear a seção (ex.: "Grade e alinhamento"); agrupar controles; ajustar proporção da janela; sem novas opções | Etapa 0 | Baixo |
| 2 | Estrutura de Dados: um só contêiner (registro editado), seções por título + separador, fórmula como subseção, grade de campos que cai para 1 coluna por largura do painel, estado vazio integrado, tipografia ≥11px | Etapa 0 | Médio (re-render e listeners por `data-*`) |
| 3 | Organização: reverificar a árvore depois da Etapa 0; unificar as faixas de controle; conferir arrastar/soltar | Etapa 0 | Médio |
| 4 | Propriedades e Aparência Global | Etapa 0, captura | Médio/Alto |
| 5 | Comportamento (maior) | Etapas 0–4 | Alto (risco de corte e do fluxo) |
| 6 | Biblioteca: avaliar a camada de overrides da 1.0.0.259 com capturas; não remover sem alternativa demonstrada | capturas | Alto |

Regra de teste para cada etapa: contrato de estrutura **e** checagem da cascata efetiva (inclusive regras genéricas com `!important`, que minha verificação anterior ignorou), mais captura do Foundry antes de dar a etapa como concluída. Testes que verificam texto de CSS serão atualizados deliberadamente, não apenas ajustados para passar: `tests/actor-sheet-editor-regressions.mjs`, `tests/library-ui-contract.test.mjs`, `tests/validate-package.mjs` citam classes de Configurações/Estrutura de Dados.

## 5. Critérios de aceitação (1–14)
Todos pendentes de validação visual. O critério 13 (testes automáticos) está cumprido; 3 (tipografia) e 8 (Biblioteca) estão parciais; 7 (nada cortado) é risco aberto.

## 6. Versão
Sem alteração. Recomendação mantida: **1.0.0.260** somente após a reconstrução dos sete painéis e a validação no Foundry, atualizando `manifest.json` e `system.json` juntos, com release pelo fluxo oficial e autorização expressa.

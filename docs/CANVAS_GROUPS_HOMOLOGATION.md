# Homologação do Canvas — grupos e quadros

Este roteiro valida no Foundry VTT 14.360 os comportamentos que os testes automatizados não conseguem comprovar integralmente. A aprovação do CI não substitui esta homologação.

## Preparação

1. Use um Actor de teste, não um Actor de campanha em uso.
2. Faça uma cópia/exportação dos dados antes de iniciar.
3. Abra a ficha em modo de edição.
4. Crie cards identificáveis com posições e dimensões distintas.
5. Registre o estado inicial para comparar após salvar e reabrir.

## Geometria e renderização

| Caso | Ação | Resultado esperado |
|---|---|---|
| G-01 | Criar grupo `content` com dois cards separados | A superfície acompanha a união dos limites dos descendentes visíveis. |
| G-02 | Criar grupo `content` vazio | Não surge uma superfície com dimensões inventadas. |
| G-03 | Criar grupo `fixed` vazio com quadro definido | A superfície aparece com posição e dimensões próprias. |
| G-04 | Inserir um grupo `fixed` dentro de um grupo `content` | O grupo externo inclui o quadro do grupo interno nos seus limites. |
| G-05 | Ocultar um grupo interno | O conteúdo oculto não deve ampliar visualmente o quadro `content` externo. |
| G-06 | Reabrir a ficha | Quadros fixos mantêm posição e dimensões persistidas. |

## Bordas e contatos parciais

| Caso | Ação | Resultado esperado |
|---|---|---|
| B-01 | Colocar dois componentes lado a lado com bordas coincidentes | O trecho compartilhado não apresenta linha dupla; as bordas externas permanecem visíveis. |
| B-02 | Encostar um componente menor no meio da borda de outro (junção em T) | Somente o intervalo de contato é mascarado; os demais trechos da borda longa permanecem intactos. |
| B-03 | Encostar componentes por um único canto | Nenhum segmento de borda é removido; somente o raio do canto é ajustado. |
| B-04 | Criar contatos parciais com pequenos desvios subpixel e depois afastar os componentes | A tolerância aceita apenas os contatos próximos; as máscaras são removidas assim que o contato deixa de existir. |
| B-05 | Selecionar um membro de grupo durante um contato | O destaque de seleção individual permanece perceptível e não é coberto pela máscara. |
| B-06 | Encostar um membro na moldura do grupo | A borda do membro é mascarada somente no trecho de contato; a moldura externa do grupo continua íntegra. |
| B-07 | Alternar entre Padrão e Edição | A geometria e a continuidade das bordas permanecem iguais; apenas os destaques e controles de edição mudam. |

## Movimentação

| Caso | Ação | Resultado esperado |
|---|---|---|
| M-01 | Arrastar um grupo com vários cards | Todos os membros elegíveis mantêm seus deslocamentos relativos. |
| M-02 | Arrastar um grupo com subgrupos fixos | Os quadros fixos descendentes acompanham o mesmo deslocamento. |
| M-03 | Arrastar um grupo que contém subgrupo bloqueado | O subgrupo bloqueado e sua subárvore permanecem no lugar. |
| M-04 | Tentar arrastar grupo bloqueado ou oculto | Nenhum movimento é aplicado. |
| M-05 | Mover grupo fixo vazio | O quadro se desloca sem exigir cards. |
| M-06 | Usar alinhamento inteligente | O grupo alinha com elementos externos, nunca com seus próprios descendentes. |
| M-07 | Mover grupo até os limites do Canvas | O quadro e os cards não se separam nem ultrapassam os limites. |

## Redimensionamento

1. Selecione estruturalmente um grupo fixo.
2. Confirme a exibição das oito alças: norte, nordeste, leste, sudeste, sul, sudoeste, oeste e noroeste.
3. Redimensione por cada alça e confirme que o lado oposto permanece estável.
4. Confirme que os cards internos não mudam de tamanho nem de posição.
5. Repita com encaixe em grade ligado e desligado.
6. Repita com alinhamento inteligente ligado.
7. Redimensione um grupo `content` e confirme que ele passa a possuir geometria `fixed`.
8. Repita por teclado, usando as setas em uma alça focada.
9. Confirme que grupos bloqueados/ocultos e grupos sob ancestrais bloqueados/ocultos não podem ser redimensionados.

## Cópia, duplicação e colagem

| Caso | Ação | Resultado esperado |
|---|---|---|
| C-01 | Duplicar grupo com subgrupos | A cópia mantém toda a hierarquia e os vínculos internos. |
| C-02 | Copiar e colar grupo aninhado | IDs novos, `parentGroupId`, `componentIds` e `childOrder` apontam somente para as cópias. |
| C-03 | Copiar grupo fixo vazio | Ctrl+C e Ctrl+V reproduzem o quadro vazio. |
| C-04 | Copiar somente subgrupo | A cópia não adquire um ancestral que não foi selecionado. |
| C-05 | Copiar todos os descendentes de um grupo | A hierarquia completa correspondente é preservada. |
| C-06 | Copiar próximo às bordas do Canvas | Cards e quadros usam o mesmo deslocamento limitado e permanecem alinhados. |
| C-07 | Colar clipboard legado de componentes | Continua funcionando sem exigir dados de grupos. |

## Histórico e persistência

1. Mover um grupo, desfazer e refazer.
2. Redimensionar um grupo, desfazer e refazer.
3. Duplicar e colar uma hierarquia, desfazer e refazer.
4. Confirmar que a seleção estrutural residual é limpa após undo/redo.
5. Salvar, fechar e reabrir a ficha.
6. Confirmar que grupos, cards, quadros fixos e ordem mista permanecem consistentes.

## Critérios de aprovação

- Nenhum card muda de tamanho durante o redimensionamento do quadro.
- Nenhum grupo bloqueado/oculto é deslocado indiretamente por um ancestral.
- Nenhum quadro fixo perde sua geometria ao salvar.
- Nenhuma cópia mantém referências para IDs da estrutura original.
- Grupos vazios podem ser copiados/duplicados/colados quando explicitamente selecionados.
- Undo/redo não deixa seleção estrutural residual.
- Nenhum erro de console, exceção ou aviso inesperado ocorre durante os fluxos.
- Todos os casos aplicáveis foram repetidos após fechar e reabrir a ficha.

**Status atual:** roteiro preparado; execução manual no Foundry VTT 14.360 ainda pendente.

# Protótipo isolado — grupos do Canvas

Este diretório contém um experimento independente para validar a interação de cards, grupos e subgrupos antes de qualquer integração com a ficha do NEXUS.

## Abrir

Abra `index.html` diretamente em um navegador moderno. Não exige dependências, servidor, Foundry ou instalação. O estado salvo fica no `localStorage` do navegador.

## Interações incluídas

- Criar cards e grupos vazios.
- Criar subgrupos dentro de um grupo selecionado.
- Selecionar cards e grupos individualmente.
- Seleção múltipla com Shift + clique.
- Seleção por área arrastando o fundo do Canvas.
- Agrupar a seleção sem achatar grupos já existentes.
- Desagrupar mantendo os filhos.
- Mover cards, grupos e composições aninhadas.
- Redimensionar cards e ampliar o quadro mínimo de grupos sem escalar os filhos.
- Recolher e expandir grupos sem excluir ou alterar os elementos internos.
- Duplicar e excluir seleções.
- Editar nome, conteúdo e apresentação pelo Inspector.
- Visualizar a hierarquia no painel lateral.
- Salvar e restaurar o estado local.

## Limites intencionais

Este é um protótipo de interação, não uma implementação pronta para produção. Não usa dados de Actors, não integra a API do Foundry, não altera a ficha atual e não implementa ainda layouts automáticos (Pilha/Grade), biblioteca, histórico Undo/Redo, sincronização ou persistência no NEXUS.

O modelo usa relações explícitas de pai/filho e mantém coordenadas dos cards independentes. Grupos são containers estruturais: mover um grupo desloca seus descendentes; redimensionar o grupo não escala os filhos.

## Roteiro de validação manual

1. Crie três cards e selecione dois com Shift.
2. Agrupe-os e mova o grupo: os dois cards devem acompanhar o movimento.
3. Crie um subgrupo dentro desse grupo e mova apenas um card para dentro dele.
4. Selecione o grupo pai e mova-o: toda a composição deve acompanhar, sem perder a hierarquia.
5. Desagrupe o grupo pai: os cards e subgrupos devem permanecer no Canvas.
6. Recolha e expanda um grupo: os filhos devem continuar existindo e manter suas posições.
7. Duplique um grupo com subgrupos: a cópia deve manter a estrutura, sem compartilhar IDs.
8. Salve, atualize a página e confirme que a composição foi restaurada.

## Critério desta etapa

A prioridade é validar o modelo mental e os gestos de composição. Não integrar este código diretamente ao Canvas de produção antes de revisar os resultados, definir os contratos de dados e criar testes automatizados para a hierarquia.

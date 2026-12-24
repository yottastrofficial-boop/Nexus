# NEXUS — Ambiente Desktop inspirado em Linux

## Objetivo

Evoluir os painéis do Editor para um ambiente de trabalho com comportamento e linguagem visual de desktop Linux. A referência deixa de ser um conjunto de cartões web e passa a ser um conjunto de janelas e ferramentas independentes, mantendo o Foundry VTT como host.

## Limites desta primeira etapa

- Não redesenhar a ficha, o Canvas ou a Biblioteca.
- Não substituir ApplicationV2 nem criar um gerenciador paralelo de janelas.
- Não alterar dados de personagens ou formatos de layout.
- Não publicar uma release nem atualizar a branch main nesta etapa.
- Manter os perfis visuais opt-in até existir um seletor de ambiente validado.

## Perfis visuais previstos

| Perfil | Referência | Característica |
|---|---|---|
| Plasma | KDE Plasma | Janelas independentes, controles convencionais e alta configurabilidade. |
| GNOME | GNOME Shell | Cromagem discreta, foco na tarefa e navegação contextual. |
| Cinnamon | Cinnamon | Desktop clássico, controles explícitos e organização familiar. |
| XFCE | XFCE | Interface leve, compacta e modular. |
| Tiling | Gerenciadores tiling | Janelas distribuídas em zonas, com pouco espaço desperdiçado. |

## Implementação inicial

O arquivo `styles/nexus-desktop-environment.css` cria uma camada de cromagem de janela restrita às aplicações NEXUS `.nexus-panel-window` e `.nexus-design-studio`. Os cinco perfis são selecionados pelo atributo `data-nexus-desktop-profile` no elemento raiz.

A camada define altura de barra de título, raio, sombra, fundo, controles de janela e comportamento visual da barra de janelas minimizadas. O perfil é aplicado pela preferência nativa do Foundry. Os perfis agora também diferenciam a apresentação dos controles: Plasma convencional, GNOME arredondado e discreto, Cinnamon clássico, XFCE compacto e Tiling sem sombras com destaque de foco.

## Infraestrutura existente a reutilizar

O repositório já possui:
- `scripts/core/workspace-manager.js`: modelo DOM-free para janelas e abas, transferência, agrupamento e serialização.
- `scripts/core/workspace-session-manager.js`: persistência de sessão por flags do usuário Foundry.
- `scripts/core/workspace-window-coordinator.js`: coordenação entre janelas lógicas e aplicações host.

Esses módulos devem ser avaliados e reutilizados. Não criar outro gerenciador de janelas antes de mapear os contratos existentes.

## Próximas etapas

1. Criar um adaptador de preferências de ambiente com escopo de usuário, validação estrita dos cinco perfis e restauração segura do padrão.
2. Aplicar a preferência ao documento raiz sem interferir em janelas nativas do Foundry.
3. Implementar controles de desktop reais: minimizar/restaurar, foco, empilhamento, lembrar posição e tamanho e restaurar disposição.
4. Explorar layouts encaixáveis e tiling usando o Workspace existente; não simular tiling apenas com CSS.
5. Separar navegação e conteúdo de cada ferramenta: Camadas como árvore hierárquica; Propriedades como inspetor; Aparência como editor de tema; Comportamento como construtor de regras.
6. Testar responsividade, teclado, persistência, foco e integração no Foundry V14.360 antes de qualquer release.

## Critério de aceite

A etapa visual inicial estará concluída quando os cinco perfis e as preferências independentes estiverem cobertos por testes e forem homologados no Foundry V14.360. A etapa de ambiente desktop funcional continua pendente até que o usuário consiga minimizar/restaurar janelas, controlar foco e empilhamento, lembrar posição e tamanho, encaixar painéis e restaurar o layout padrão. Testes automatizados não substituem homologação visual e funcional no Foundry.

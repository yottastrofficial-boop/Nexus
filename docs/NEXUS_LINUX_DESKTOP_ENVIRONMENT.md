# NEXUS — Ambiente Desktop inspirado em Linux

## Objetivo

Evoluir os painéis do Editor para um ambiente de trabalho com comportamento e linguagem visual de desktop Linux. A referência deixa de ser um conjunto de cartões web e passa a ser um conjunto de janelas e ferramentas independentes, mantendo o Foundry VTT como host.

## Limites

- Não redesenhar a ficha, o Canvas ou a Biblioteca.
- Não substituir ApplicationV2 nem criar um gerenciador paralelo de janelas.
- Não alterar dados de personagens ou formatos de layout.
- Manter a preferência do ambiente no escopo do usuário.
- Não publicar release até concluir CI e homologação no Foundry V14.360.

## Perfis visuais

| Perfil | Referência | Direção visual |
|---|---|---|
| Plasma | KDE Plasma | Desktop convencional, controles explícitos e alta configurabilidade. |
| GNOME | GNOME Shell | Cromagem discreta, títulos centralizados e controles arredondados. |
| Cinnamon | Cinnamon | Desktop clássico, barra de título tradicional e controles retangulares. |
| XFCE | XFCE | Interface compacta, plana e de baixa ornamentação. |
| Tiling | Gerenciadores tiling | Janelas sem sombras, bordas discretas e destaque de foco. |

Os perfis são selecionados em Configurações do Foundry, na opção **Ambiente do Editor**.

## Personalização independente

Além do perfil, as configurações nativas permitem ajustar:

- Densidade das janelas: compacta, equilibrada ou espaçosa.
- Alinhamento dos títulos: à esquerda ou centralizado.
- Posição dos controles personalizados: à esquerda ou à direita.
- Formato dos cantos: reto, discreto ou arredondado.
- Intensidade da sombra: desligada, suave ou marcada.
- Cor de destaque: cor do perfil, azul, violeta, verde ou âmbar.

As opções são preferências locais do usuário e são aplicadas imediatamente. A API pública fica em `game.nexus.desktopEnvironment`, com `getProfile()`, `setProfile()`, `getPreferences()`, `setPreferences()` e `apply()`.

## Funcionalidades implementadas

A camada visual `styles/nexus-desktop-environment.css` é restrita às janelas NEXUS `.nexus-panel-window` e `.nexus-design-studio`. Não aplica estilos globais às janelas nativas do Foundry.

O adaptador `scripts/core/desktop-window-controller.js` conecta os painéis ApplicationV2 ao Workspace existente e oferece:

- Minimizar e restaurar sem destruir a instância ApplicationV2.
- Barra de tarefas inferior com uma ação para restaurar cada janela minimizada.
- Maximizar e retornar à geometria anterior.
- Redimensionar pelas quatro laterais e quatro cantos, com limites mínimos.
- Foco e empilhamento usando a aplicação Foundry existente.
- Persistência de posição, tamanho, estado maximizado e estado minimizado na sessão do usuário, separada por ficha.
- No perfil Tiling, encaixe por proximidade das bordas da tela: metade esquerda/direita, tela superior e quadrantes.

O modelo de janelas e a persistência reutilizam `workspace-manager.js` e `workspace-session-manager.js`. O adaptador não cria um segundo modelo de identidade de janelas.

## Limitações conhecidas e próxima etapa

- O perfil Tiling oferece encaixe por borda; ainda não é um gerenciador tiling completo com redistribuição automática de todas as janelas.
- Ainda não há encaixe por arrastar entre janelas, agrupamento em abas ou zonas personalizadas pelo usuário.
- A posição da barra de tarefas ainda é fixa na parte inferior.
- A personalização atual usa opções predefinidas; controles numéricos livres e temas de janela personalizados ficam para uma etapa posterior.
- A integração visual e funcional ainda precisa ser homologada no Foundry V14.360. Os testes automatizados não substituem esse teste real.

## Validação

Os workflows automatizados devem validar pacote, regressões, preferências, controles de janela, redimensionamento e persistência antes de qualquer release. A homologação no Foundry deve conferir os cinco perfis, janelas simultâneas, minimizar/restaurar, maximizar, redimensionar, persistência após recarregar e encaixe Tiling.


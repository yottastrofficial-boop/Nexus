## Objetivo
Modernizar o Estúdio de Aparência em três painéis e consolidar temas, componentes, CSS e compatibilidade com renderizadores legados, sem alterar a versão estável.

## Implementado
- Três painéis (componentes, prévia/edição, categorias), sem abas horizontais; a seleção de componente só muda à esquerda.
- CSS global por categoria, por tipo e por instância, com o mesmo validador; CSS inválido não substitui o último válido.
- 64 definições semânticas, 62 componentes com runtime independente; texto e tabela mantêm os renderizadores da ficha.
- Cascata inalterada; migração dos padrões antigos para herança.
- Inspetor: "Herdar do perfil" mostra o valor herdado, ex. "Herdar do perfil (Contornado)".
- Estados de edição do Estúdio: a prévia é aplicada a cada edição (sem botão Aplicar). O rodapé mostra ao vivo *Salvo*, *Prévia aplicada · não salvo* ou *Rascunho · CSS inválido não aplicado*. Salvar e Descartar ficam desabilitados quando salvo. Salvar é bloqueado com CSS inválido pendente. Fechar com alterações pede confirmação.
- Revisão estática dos menus: raios, alturas e cor de aviso alinhados aos tokens compartilhados, sem novo `!important`. Regras antigas com `!important` fixavam campos (34px), botões (32px) e checkbox (30px), anulando a densidade configurada; agora seguem `--nexus-menu-*` (commit `e4475fc`).
- Estúdio: o layout agora responde à largura da **janela** (`@container`, 850px e 600px) e não mais à largura da tela.
- Inspetor: os rótulos "Herdar do perfil (valor)" são atualizados quando o perfil é salvo ou pré-visualizado, sem reselecionar o componente.
- Documentação: Lotes 5, 5b e 5c do padrão visual e seção 8 de `docs/design-studio-redesign-plan.md`.

## Verificação
- Suíte completa 189/189; `validate-package` exit 0; sem testes de navegador.
- CI do head `e4475fc`: "Validate package" e "Package and regression validation" com sucesso; release ignorada (branch de feature). O CI do commit mais recente deve ser conferido.
- `main`, `manifest.json` e `system.json` em `1.0.0.265`. Sem release.

## Pendências
- Homologação visual e funcional no Foundry V14.360 (janela larga, média e estreita); nada foi renderizado.
- Painéis flutuantes de 400px ainda têm responsividade por `@media` da tela (não convertidos; precisam de decisão com renderização).
- PR permanece **Draft**; sem merge nem release antes da homologação.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KxgdUryu43rFJDpkLcqQpL

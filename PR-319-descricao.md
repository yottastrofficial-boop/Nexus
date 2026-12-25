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
- Comportamento/Organização (Lote 6): botões compactos do cabeçalho de grupo e botões de ícone voltaram a ter efeito (antes a regra genérica de botão os forçava a 32px/12px, e os ícones saíam 27×32px); itens do popup "Adicionar" usam os tokens de popup (34px), como o menu de contexto e a Biblioteca.
- Responsividade dos painéis flutuantes: mantida por `@media` da tela. Os painéis são não redimensionáveis (largura fixa de 400px), então a largura da tela é o único fator real; sem conversão para `@container`.
- Documentação: Lotes 5, 5b e 5c do padrão visual e seção 8 de `docs/design-studio-redesign-plan.md`.

## Verificação
- Suíte completa 189/189 (testes novos em `tests/menu-metrics-tokens.test.mjs`); `validate-package` exit 0; sem testes de navegador.
- CI do head `eb96db4`: "Validate package" e "Package and regression validation" com sucesso; release ignorada (branch de feature). O CI do commit mais recente deve ser conferido.
- `main`, `manifest.json` e `system.json` em `1.0.0.265`. Sem release.

## Pendências
- Homologação visual e funcional no Foundry V14.360 (janela larga, média e estreita); nada foi renderizado.
- Painéis flutuantes (400px, não redimensionáveis): responsividade por `@media` da tela mantida de propósito; verificar em tela estreita.
- Propriedades, Estrutura de Dados e Biblioteca foram revisados só por análise de CSS e não receberam ajuste de composição.
- PR permanece **Draft**; sem merge nem release antes da homologação.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KxgdUryu43rFJDpkLcqQpL

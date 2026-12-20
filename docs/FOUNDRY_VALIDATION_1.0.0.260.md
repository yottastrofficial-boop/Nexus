# Homologação manual — NEXUS 1.0.0.260

## Objetivo e estado

Validar a build 1.0.0.260 no Foundry VTT 14, build 360, antes de qualquer publicação estável. A CI aprovou os testes automatizados e construiu o pacote; isso não comprova o comportamento dentro do cliente Foundry.

- Código integrado na main: `0a3ec0ae45df5ac4d62f2102c04dc3ce232c2d0c`.
- Artefato CI: `nexus-1.0.0.260`.
- SHA-256: `39470d0d20617e60759f9a4eeba57eef446df11d1a85c01dea60a894c85b469c`.
- Workflow: [Validate and Release — execução 9219](https://github.com/yottastrofficial-boop/Nexus/actions/runs/50067628286).
- Manifesto público: 1.0.0.260 (publicada em 2026-12-17 por autorização explícita; homologação manual ainda pendente). Não o altere para apontar para builds em preparação.
- Release 1.0.0.260: publicada. Builds posteriores usam números novos (1.0.0.261 em preparação).

## Preparação segura

1. Baixe o artefato `nexus-1.0.0.260` na seção Artifacts da execução do workflow acima e confira o SHA-256 antes de extrair.
2. Use uma instalação isolada do Foundry VTT 14 build 360, com diretório de dados separado. Não substitua a instalação estável usada em campanhas.
3. Crie um mundo descartável com sistema NEXUS e registre a versão carregada. Não use o mundo de produção.
4. Para migração, duplique os Actors e Items que serão usados, exporte/registre seus dados antes do teste e mantenha os originais intactos.
5. Registre navegador/console, logs do Foundry, resolução da janela e evidências visuais. Marque cada cenário como aprovado, reprovado ou não executado; não transforme ausência de erro aparente em aprovação.

## Matriz de homologação

| ID | Área | Procedimento | Critério de aprovação |
|---|---|---|---|
| ENV-01 | Instalação | Instalar o ZIP em ambiente isolado, iniciar Foundry e abrir o mundo de teste. | Sistema carrega como 1.0.0.260; sem erro fatal, import ausente ou asset 404. |
| ENV-02 | Compatibilidade | Abrir Setup, mundo, configurações e interface principal em V14.360. | Sem incompatibilidade de API ou aviso bloqueante; nenhuma dependência externa obrigatória ausente. |
| ACT-01 | Ficha | Abrir e fechar repetidamente fichas de personagem e NPC; abrir mais de uma ficha. | Sem duplicação de janelas, renderização quebrada, listener duplicado ou perda de estado. |
| ACT-02 | Edição | Alterar propriedades, atributos, perícias, recursos e campos customizados; salvar, fechar e reabrir. | Valores persistem; gravações não relacionadas permanecem intactas; valores inválidos são tratados sem corromper dados. |
| ACT-03 | Aliases | Editar, copiar e renomear um alias usado por componente/layout; reabrir ficha. | Referências válidas são atualizadas; dados personalizados e referências não relacionadas permanecem preservados. |
| ACT-04 | Concorrência | Editar duas fichas e alternar rapidamente entre elas; fechar uma durante atualização visual. | Nenhuma gravação cruza Actors; fechamento limpa listeners; sem exceções no console. |
| CAN-01 | Canvas | Entrar no editor e no modo de jogo; selecionar, mover e desmarcar componentes. | Seleção e movimento correspondem ao estado persistido; modo de jogo não expõe controles de edição. |
| CAN-02 | Grupos | Criar, aninhar, recolher, mover e reordenar grupos; mover componentes entre grupos. | Hierarquia e propriedade permanecem consistentes; grupos não exibem alças manuais de redimensionamento. |
| CAN-03 | Histórico | Executar alterações estruturais e visuais, desfazer/refazer e limpar seleção. | Histórico restaura o estado correto sem duplicar, perder ou ressuscitar elementos. |
| CAN-04 | Clipboard | Copiar, duplicar, colar e excluir componentes/grupos em cenários com e sem seleção múltipla. | IDs novos são únicos; vínculos internos permanecem corretos; referências externas não são alteradas indevidamente. |
| WIN-01 | Painéis | Abrir, destacar, transferir e reunir guias entre janelas; fechar janelas em ordens diferentes. | Cada janela mantém proprietário único; guias não desaparecem nem duplicam; última janela não perde conteúdo. |
| WIN-02 | Viewport | Repetir uso em janela estreita, zoom diferente e rolagem interna. | Conteúdo essencial continua acessível; menus não são cortados; scroll interno não move o fundo incorretamente. |
| LIB-01 | Biblioteca | Abrir, navegar, buscar, filtrar, alternar grade/lista, favoritos e recentes. | Estado e navegação coerentes; sem itens duplicados ou resultados inacessíveis. |
| LIB-02 | Recursos | Criar/editar recursos e layouts, aplicar definições a Actor e alterar overrides da instância. | Definições reutilizáveis não são modificadas pela instância; overrides persistem no Actor correto. |
| LIB-03 | Backup | Exportar backup, importar em biblioteca descartável e exercitar conflitos sem sobrescrever dados originais. | Relatório de importação correto; coleções preservadas; conflito respeita o modo escolhido. |
| LIB-04 | Documentos | Testar transferência de documentos/recursos Foundry com referência válida, inválida e sem permissão. | A operação valida referência e permissão, falha com mensagem controlada e não grava estado parcial. |
| MIG-01 | Migração de perícias | Em cópias descartáveis, usar registro legado completo e registro canônico parcial com campos diferentes. Executar o fluxo normal de migração e comparar os dados antes/depois. | Campos canônicos prevalecem quando existem; campos ausentes são recuperados do legado; valores escalares são normalizados; chaves antigas são removidas apenas após migração bem-sucedida. |
| MIG-02 | Não regressão | Comparar atributos, recursos, aliases, layouts e propriedades não relacionadas antes/depois da migração. | Nenhum campo fora do escopo é perdido ou alterado; falha de migração não deixa gravação parcial. |
| CHAT-01 | Chat e expressões | Enviar mensagens, executar expressões suportadas e testar áudio quando disponível. | Sem erro de integração; expressão inválida falha de forma controlada; áudio respeita configurações e disponibilidade. |

## Regras de bloqueio

- Qualquer erro fatal, corrupção de dados, gravação no Actor errado ou perda de dados interrompe a homologação.
- Se a migração falhar, preservar as cópias e logs; não tentar “corrigir” os dados manualmente antes de registrar o estado.
- Problemas visuais isolados podem ser classificados por severidade, mas não devem ser ignorados se bloquearem leitura, interação, navegação ou acessibilidade.
- Reprovação em uma área exige issue/PR específica e nova execução dos cenários afetados, além da suíte automatizada.

## Registro de resultados

Preencher durante a execução:

| ID | Resultado (aprovado/reprovado/não executado) | Evidência / observação | Issue |
|---|---|---|---|
| ENV-01 a CHAT-01 | Não executado | Aguardando ambiente Foundry V14.360 | — |

## Gate de publicação

A publicação só pode ser considerada quando todos os cenários críticos de instalação, ficha, Canvas, painéis, Biblioteca e migração estiverem aprovados; defeitos restantes estiverem avaliados e aceitos explicitamente; CI e build final passarem no mesmo commit; e o asset `nexus.zip` estiver confirmado na release. Só então atualizar `manifest.json` para 1.0.0.260 e sincronizar os metadados de `system.json` pelo workflow oficial.

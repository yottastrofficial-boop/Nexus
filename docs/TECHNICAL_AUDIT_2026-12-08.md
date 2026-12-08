# Auditoria técnica integrada — NEXUS

**Data:** 2026-12-08  
**Base de referência:** `main` em `dad48b2762a8b57128f174ff22f060b4196a3d40`  
**Versão-base do pacote:** 1.0.0.211  
**Branch de atualização:** `fix/canvas-group-integrity-185-compat`  
**Pull Request:** #210

## 1. Objetivo e limites

Esta vistoria parte dos documentos de arquitetura, dos contratos do Canvas e da Biblioteca, dos registros de estabilidade da ficha e da árvore atual do repositório.

O objetivo é identificar problemas que atravessam subsistemas e implementar uma atualização incremental de porte relevante, sem substituir o design consolidado na linha legada 1.0.0.185.

A vistoria é estática e apoiada por testes automatizados. Ela não equivale a uma sessão funcional dentro do Foundry VTT, nem declara aprovados os fluxos visuais que dependem do cliente real.

## 2. Princípios preservados

- A ficha coordena a experiência do Actor; não deve se tornar dona dos serviços universais.
- O Canvas manipula instâncias, grupos e layouts, sem definir regras mecânicas.
- Componentes continuam sendo instâncias independentes e filhos diretos do Canvas.
- Grupos continuam sendo superfícies e estruturas de composição independentes; não reparentam nem deformam os componentes.
- A Biblioteca transfere definições e composições por payloads explícitos, sem depender da estrutura interna da ficha.
- Dados antigos, IDs, flags e caminhos persistidos devem continuar legíveis.
- A aparência consolidada da versão 1.0.0.185 não deve ser substituída por uma reconstrução tabular ou por painéis permanentes.

## 3. Problemas confirmados e tratados nesta atualização

### Canvas, grupos e geometria

- Movimento coletivo de grupos não estava conectado ao gesto da superfície em todos os caminhos.
- O tratamento de exclusão podia remover grupos válidos com apenas um componente ou contêineres que continham subgrupos.
- Cópia e duplicação precisavam preservar subárvores completas, IDs e referências de pais.
- O redimensionamento precisava alterar somente a superfície do grupo, mantendo intacta a geometria dos componentes.
- Grupos pais precisavam considerar a área expandida de subgrupos nos modos horizontal, vertical e grade.
- O deslocamento de um grupo precisava considerar também o quadro manual, para não deixar a superfície fora do Canvas enquanto os componentes permanecessem dentro.

**Tratamento implementado:** geometria compartilhada, quadro manual opcional, oito alças de redimensionamento, movimento coletivo, limites de Canvas, preservação de hierarquia e limpeza do quadro manual quando o conteúdo estrutural é alterado.

### Layouts automáticos e Biblioteca

- Preservar apenas `manualBounds` não era suficiente: layouts automáticos também dependem de `layoutOrigin`.
- Duplicação, copiar/colar e transferência pela Biblioteca precisavam aplicar o mesmo deslocamento a componentes, quadros manuais e origens dos layouts.
- Deslocamentos independentes por componente podiam deformar a composição perto das bordas do Canvas.

**Tratamento implementado:** tradução de geometria completa do grupo, coordenadas relativas à composição na Biblioteca, escolha de um único deslocamento limitado para cópias e controle de prévias no registry de transferências. O registry agora reserva capacidade antes de aguardar adaptadores concorrentes e remove prévias abandonadas após o prazo configurado.

### Persistência e propriedades

- Gravações concorrentes de expressões podiam sobrescrever snapshots mais recentes.
- Reentrar na mesma fila de gravação a partir de uma operação já enfileirada podia causar espera circular.
- Caminhos de expressão precisavam rejeitar segmentos perigosos.
- O registro de propriedades precisava manter consistência entre índices por ID e por caminho quando fontes diferentes redefiniam a mesma propriedade.

**Tratamento implementado:** fila única por Actor, API separada para operações já dentro da transação, validação de caminhos e correção da identidade do PropertyRegistry.

### Integridade da ficha

- A exclusão e duplicação de componentes precisavam manter a relação entre membros, grupos pais e subgrupos.
- A normalização dos layouts precisava preservar campos legados e aceitar a nova geometria como dado opcional.

**Tratamento implementado:** preservação de grupos de um membro, poda apenas de subárvores vazias, cópia de hierarquias completas e campo `manualBounds` aditivo, sem migração destrutiva.

## 4. Áreas mapeadas que não foram reescritas nesta etapa

Estas áreas fazem parte da arquitetura e foram consideradas na definição do escopo. Não foram submetidas a reescritas amplas porque exigem contratos e validação próprios.

| Área | Situação identificada | Próximo trabalho recomendado |
|---|---|---|
| Coordenação da ficha | A classe principal ainda concentra muitos métodos e responsabilidades. | Extrair operações puras e controladores por domínio, mantendo a classe como fachada durante a migração. |
| CSS e Design System | Há grande volume de regras históricas e overrides; a ficha e o Design System ainda exigem uma fronteira de precedência clara. | Auditoria visual por domínio e remoção de duplicações em lotes pequenos, sem reordenar a cascata inteira. |
| Biblioteca Universal | Registry, providers, Explorer, Inspector e integração com a ficha precisam manter contratos independentes. | Testar cada provider e fluxo de importação/transferência no Foundry; evoluir adaptadores sem acoplar o catálogo à ficha. |
| Lógica e automações | Schemas, validação e runtime existem, mas a execução depende de executores, permissões e contratos explícitos. | Completar executores seguros e testes de autorização antes de ampliar automações. |
| Mídia | Registro de formatos, pipeline, cache e storage são domínios distintos; suporte de formato não deve ser presumido apenas pela extensão. | Validar capacidades reais dos adapters e codecs no ambiente-alvo. |
| Documentos e compêndios Foundry | O projeto deve usar documentos e APIs nativas, com UUID e permissões revalidadas. | Validar cópia, referência, importação e permissões por tipo de documento. |
| Lifecycle e janelas | O ownership de listeners, observers e janelas precisa continuar idempotente. | Executar o roteiro de abertura, fechamento, destaque e restauração de janelas no cliente real. |

## 5. Compatibilidade e preservação

- A versão-base continua sendo o código legado 1.0.0.185 com metadados de pacote 1.0.0.211.
- `manualBounds` é opcional; layouts antigos continuam calculando limites a partir do conteúdo.
- `layoutOrigin` continua sendo parte da composição automática e agora acompanha os deslocamentos relativos.
- Não há alteração no modelo persistido de atributos, perícias, recursos ou demais dados mecânicos do Actor.
- A ficha mantém sua composição visual e o Canvas mantém componentes como filhos diretos.
- A atualização permanece em branch separada; `main` não é alterada por esta PR.

## 6. Validação necessária

### Automatizada

A suíte do repositório validou sintaxe em 98/98 arquivos e passou em 90/90 arquivos de teste após a atualização do registry de transferências. O workflow também concluiu o empacotamento Foundry e o teste do ZIP sem erros (run 48084542329, commit 830a5949e207a0a2c8153d1fd1e8acc4f1f86f76).

### Manual no Foundry VTT

Antes de integrar, ainda é necessário executar no Foundry VTT 14.360, em mundo descartável:

- Mover e redimensionar grupos livres, aninhados e com layouts automáticos.
- Confirmar que redimensionar o grupo não altera tamanho ou posição dos componentes.
- Mover grupos próximos às bordas e confirmar que o quadro e o conteúdo permanecem juntos.
- Duplicar, copiar e colar grupos com quadros manuais e layouts horizontal, vertical e grade.
- Salvar grupos na Biblioteca, inseri-los em outra posição e conferir a composição completa.
- Excluir membros, subgrupos e grupos de um único componente; fechar e reabrir a ficha para conferir persistência.
- Alterar propriedades e expressões rapidamente em campos diferentes e confirmar que nenhuma gravação se perde.
- Repetir os gates de Biblioteca, janelas, Inspector, Design System e foco descritos nos documentos de estabilidade do projeto.

**Regra:** CI aprovado não substitui validação no Foundry real. Nenhuma aprovação visual ou funcional deve ser declarada sem executar esses testes.

# Identidade, cópias e referências da Biblioteca NEXUS

## Decisão de domínio

A Biblioteca não deve tratar copiar, referenciar e abrir como a mesma operação. Cada recurso tem uma identidade de origem e pode possuir representações distintas.

### 1. Original da Biblioteca

É o exemplar-base que a Biblioteca preserva. Para documentos Foundry, o destino planejado é um compêndio gerenciado pelo NEXUS, separado dos compêndios do sistema e dos módulos.
- A origem nunca é modificada pela importação.
- O original gerenciado deve ser protegido contra edição casual; atualizações devem passar por ação explícita e versionada.
- A identidade é estável e independente do UUID de origem.
- Metadados de proveniência guardam UUID de origem, tipo, data de importação e versão do esquema NEXUS.
- Remover um atalho não apaga o original gerenciado.

### 2. Cópia independente

Uma cópia é um novo documento ou definição. Depois de criada, alterações locais não propagam para a origem nem para outras cópias.
- Cópia Foundry: novo documento em compêndio gerenciado.
- Cópia de definição NEXUS: novo ID, conteúdo clonado e identidade própria.
- Assets binários externos não são duplicados implicitamente; seus caminhos continuam sendo dependências externas.
- Referências cruzadas dentro de Actor/Item importado precisam ser auditadas. UUIDs externos não devem ser reescritos sem mapa confiável.

### 3. Referência

Uma referência aponta para um documento existente por UUID e nunca cria documento.
- A referência respeita permissões do Foundry em cada resolução.
- Se o documento for removido ou deixar de resolver, a Biblioteca mostra estado indisponível; não cria cópia silenciosa.
- A referência acompanha mudanças porque lê o mesmo documento, não porque sincroniza snapshots.

### 4. Instância viva vinculada a um modelo

Para Actors, separar o modelo da ficha jogável:
- O Actor-modelo original na Biblioteca é preservado.
- Criar personagem a partir dele gera um Actor novo no mundo.
- O novo Actor recebe metadados de vínculo (definitionId, definitionVersion, originUuid) e mantém seus próprios atributos, inventário, recursos e histórico.
- Alterações na ficha jogável não alteram o modelo da Biblioteca.
- Atualizações futuras do modelo são propostas explicitamente. O usuário escolhe quais campos podem ser atualizados; valores locais não são sobrescritos por padrão.
- Campos derivados ou de identidade nunca são sincronizados sem política específica.
- O vínculo pode ser quebrado sem apagar o Actor ou o modelo.

O vínculo é uma relação de proveniência e atualização, não uma referência ao mesmo documento vivo.

## Semântica de operações

| Operação | Novo documento? | Acompanha mudanças da origem? | Edição local |
|---|---:|---:|---|
| Adicionar referência | Não | Sim, resolve o mesmo UUID | Não altera a origem |
| Criar cópia original | Sim | Não | Protegida como modelo |
| Duplicar cópia | Sim | Não | Independente |
| Criar Actor a partir de modelo | Sim | Não automaticamente | Totalmente independente |
| Atualizar Actor vinculado | Não | Atualiza apenas campos selecionados | Preserva overrides |

## Política de importação Foundry

- reference: registra UUID e metadados mínimos.
- copy: cria documento novo em compêndio gerenciado do NEXUS; requer permissão de Mestre e deve falhar claramente quando a API pública necessária não estiver disponível.
- Operações parciais informam cada falha e nunca apresentam sucesso total.
- A prévia mostra origem, tipo, destino, modo, duplicatas e dependências externas.
- Detecção de duplicatas usa proveniência (UUID de origem + pacote/tipo), sem confundir cópias independentes.
- O modo padrão recomendado ao arrastar documentos é criar cópia original quando permitido; adicionar referência continua explícito.

## Abas e janelas

- Arrastar uma aba para fora da janela da Biblioteca cria uma nova janela interna do Foundry, sem chamar o Pop-Out nativo.
- Pop-Out é ação explícita no menu de três pontos da aba.
- Abrir outra janela não duplica o recurso nem altera sua identidade; apenas cria outra instância de apresentação.

## Breadcrumbs

- O caminho completo permanece acessível em qualquer profundidade.
- A barra usa rolagem horizontal quando não há espaço; não substitui automaticamente ancestrais por reticências.
- Cada segmento é navegável e mantém seu nome completo em tooltip/acessibilidade.

## Estado de implementação

A implementação inicial de cópia Foundry usa compêndios gerenciados e é restrita ao Mestre. A proteção de imutabilidade, a proveniência completa, a criação de Actors jogáveis vinculados e a atualização seletiva de campos ainda exigem etapas próprias e testes no Foundry V14. Não tratar a cópia atual como garantia de sincronização ou versionamento completo.
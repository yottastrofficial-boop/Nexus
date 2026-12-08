# NEXUS — Foundry Testing Bridge

Harness local de testes funcionais com Playwright. Controla um Chromium no computador em que o Foundry está sendo executado e gera relatório HTML, screenshots, traces e vídeos quando um teste falha.

Este é um executor de testes local, não um agente remoto conectado ao computador. O Foundry precisa estar acessível no mesmo computador.

## Requisitos

- Node.js 20 ou superior.
- Foundry VTT 14 em execução.
- Sistema NEXUS instalado.
- Um mundo descartável de teste usando NEXUS.
- Acesso de GM nesse mundo.
- O ID interno do mundo de teste.

## Preparação

A partir desta pasta:

```bash
npm install
npx playwright install chromium
```

Configure o endereço local do Foundry e o ID exato do mundo descartável.

PowerShell:

```powershell
$env:FOUNDRY_URL = "http://127.0.0.1:30000"
$env:FOUNDRY_TEST_WORLD_ID = "nexus-test"
npm run auth
```

O Chromium abrirá o Foundry. Entre manualmente como GM e abra o mundo cujo ID foi informado. O script só salva o estado da sessão se confirmar o sistema `nexus`, a permissão GM e a correspondência exata do ID do mundo.

A senha não é gravada. O arquivo `.auth/storage-state.json` contém cookies e dados de sessão reutilizáveis; trate-o como credencial, não o compartilhe e nunca o adicione ao Git.

## Executar

No mesmo terminal em que as variáveis de ambiente foram definidas:

```powershell
npm test
```

Para visualizar o navegador:

```powershell
npm run test:headed
```

Para abrir o relatório HTML:

```powershell
npm run report
```

Os relatórios ficam em `playwright-report/`; traces, screenshots e vídeos de falhas ficam em `test-results/`.

## Segurança da sessão

O harness usa credenciais locais para abrir o Foundry. **Não compartilhe** o diretório `.auth`, cookies, tokens, arquivos de estado do navegador, screenshots ou traces que possam conter dados da sessão. Use apenas um mundo descartável e uma conta GM dedicada aos testes.

## Cobertura atual

1. Confirma que o Foundry está pronto, que o sistema carregado é `nexus`, que a sessão é GM e que o mundo corresponde ao ID configurado.
2. Cria um Actor temporário e ativa o modo de Aparência, que habilita a edição do Canvas na ficha recuperada pela API da ficha.
3. Simula o arraste de um componente da paleta e verifica a inserção no grid sem sobrepor a prévia da Biblioteca.
4. Cria dois componentes reais, agrupa-os e verifica que a ficha continua responsiva.
5. Redimensiona a moldura do grupo sem alterar os componentes, move um membro da seleção agrupada e verifica que a moldura manual e os membros acompanham o mesmo deslocamento.
6. Cria um subgrupo com moldura manual e um grupo superior; verifica que ambos acompanham arraste, teclado e reabertura.
7. Duplica o grupo, confirma a criação de novos IDs e desagrupa apenas o grupo original.
8. Redimensiona um componente pelos controles de borda e verifica que a geometria persiste após fechar e reabrir a ficha.
9. Verifica herança de ocultação e bloqueio, além de impedir movimentos indiretos de membros bloqueados por arraste, teclado ou seleção múltipla.
10. Abre duas fichas ao mesmo tempo, verifica que cada Canvas é independente e fecha uma sem afetar a outra.
11. Remove os Actors temporários em blocos `finally`, inclusive quando uma asserção falha.
12. Abre os seis painéis independentes, confirma dimensões de 400 × 600, evita janelas duplicadas e verifica a Biblioteca como aplicação separada.
13. Exercita o ciclo de vida do editor de Comportamento: cria fluxo, gatilhos, condições e ações; renomeia, duplica, remove, salva e confirma persistência após reabrir a ficha.
14. Abre fichas de dois Actors simultaneamente e verifica que os painéis pertencem à ficha correta e fecham de forma independente.

Esses testes exigem uma sessão real do Foundry VTT 14.360 e um mundo descartável. Eles não são executados pela CI de pacote. A cobertura do harness deve ser executada localmente antes de declarar a interação visual validada.


## Pacote candidato do Canvas

A CI da branch `refactor/**` gera um artefato `nexus.zip` com o conteúdo instalável do sistema. Baixe o artefato na execução do workflow **Validate NEXUS** correspondente ao commit candidato. O artefato fica disponível por 14 dias e não é uma Release estável.

Para testar, faça backup da pasta atual `Data/systems/nexus`, feche o Foundry, extraia o conteúdo do ZIP diretamente em uma pasta chamada `nexus` dentro de `Data/systems` e reabra o Foundry. Use exclusivamente um mundo descartável e Actors temporários. Não atualize a instalação principal pelo manifesto estável para testar esse candidato.

A cobertura Playwright local também inclui o histórico de edição: duplicação e exclusão com vínculos internos, preservação de molduras manuais e `layoutOrigin`, reordenação de camadas e ciclos de undo/redo. Esses testes precisam ser executados localmente com o Testing Bridge; a CI verifica sintaxe e contratos, não executa a sessão Foundry.

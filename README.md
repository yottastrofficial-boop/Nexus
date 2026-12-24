# NEXUS RPG

**Um sistema de RPG de mesa modular para Foundry Virtual Tabletop.**

O NEXUS reúne regras de jogo, fichas personalizáveis e ferramentas de criação em um ambiente integrado ao Foundry VTT. Seu desenvolvimento prioriza uma arquitetura extensível: regras, propriedades, componentes, aparência e mídia trabalham de forma independente, mas conectada.

## O que é o NEXUS

- **Fichas modulares:** organização de informações por componentes e layouts personalizáveis.
- **Canvas de edição:** ambiente visual para organizar componentes e estruturar fichas.
- **Biblioteca integrada:** gerenciamento e inserção de recursos utilizados na personalização.
- **Ferramentas e painéis:** editores e inspetores para configurar os elementos da experiência.
- **Arquitetura extensível:** base preparada para evolução incremental sem acoplar regras à apresentação visual.

O NEXUS não pretende substituir o Foundry VTT: ele utiliza o Foundry como plataforma e busca respeitar suas APIs públicas, seus documentos e seu ciclo de aplicações.

## Estado do projeto

- **Versão 1.0.0.262:** última versão estável publicada e disponível para instalação.
- **Build candidata 1.0.0.263:** inclui a padronização e reconstrução dos menus do Editor e do Estúdio de Aparência; aguarda a validação automatizada e a publicação do pacote.
- **Compatibilidade:** Foundry VTT 14, build 360.
- **Plataforma-alvo:** Foundry Virtual Tabletop 14, build 360.
- **Idioma da interface:** português (Brasil).

A build candidata 1.0.0.263 consolida tokens, campos, abas, popups e a composição estrutural dos painéis Organização, Configurações, Estrutura de Dados, Propriedades, Comportamento e Aparência Global. A homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Instalação

Para instalar a última versão estável, use o manifesto:

https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

O manifesto permanece vinculado à última release publicada. A versão em preparação não deve ser tratada como disponível para instalação até que o pacote correspondente seja publicado e confirmado.

## Desenvolvimento e contribuições

O projeto evolui por etapas. Correções devem preservar a compatibilidade com dados existentes, manter os subsistemas independentes e incluir testes de regressão sempre que aplicável. A validação automatizada não substitui os testes visuais e funcionais dentro do Foundry VTT.

- **Código-fonte:** https://github.com/yottastrofficial-boop/Nexus
- **Problemas e sugestões:** https://github.com/yottastrofficial-boop/Nexus/issues
- **Manifesto de instalação:** https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

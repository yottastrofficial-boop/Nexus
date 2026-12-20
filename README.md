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

- **Versão 1.0.0.260:** última versão publicada (release de 17/12/2026, por autorização explícita); a homologação manual no Foundry VTT 14.360 continua pendente.
- **Versão 1.0.0.261:** build em preparação na `main` (limpeza de CSS, revisão funcional da Biblioteca e correções de integração), ainda não publicada.
- **Compatibilidade:** Foundry VTT 14, build 360.
- **Plataforma-alvo:** Foundry Virtual Tabletop 14, build 360.
- **Idioma da interface:** português (Brasil).

A versão 1.0.0.260 reúne as correções da Biblioteca e dos menus da linha 1.0.0.259 e a correção de migração de perícias legadas integrada pela PR #311. A validação automatizada e a construção do pacote foram aprovadas no commit de integração; esta nova numeração evita reutilizar a referência v1.0.0.259. A homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Instalação

Para instalar a última versão estável, use o manifesto:

https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

O manifesto permanece vinculado à última release publicada. A versão em preparação não deve ser tratada como disponível para instalação até que o pacote correspondente seja publicado e confirmado.

## Desenvolvimento e contribuições

O projeto evolui por etapas. Correções devem preservar a compatibilidade com dados existentes, manter os subsistemas independentes e incluir testes de regressão sempre que aplicável. A validação automatizada não substitui os testes visuais e funcionais dentro do Foundry VTT.

- **Código-fonte:** https://github.com/yottastrofficial-boop/Nexus
- **Problemas e sugestões:** https://github.com/yottastrofficial-boop/Nexus/issues
- **Manifesto de instalação:** https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

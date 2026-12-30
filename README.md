# NEXUS RPG

**Um sistema de RPG de mesa modular para Foundry Virtual Tabletop.**

O NEXUS reúne regras de jogo, fichas personalizáveis e ferramentas de criação em um ambiente integrado ao Foundry VTT. Seu desenvolvimento prioriza uma arquitetura extensível: regras, propriedades, componentes, aparência e mídia trabalham de forma independente, mas conectada.

## O que é o NEXUS

- **Fichas modulares:** organização de informações por componentes e layouts personalizáveis.
- **Canvas de edição:** ambiente visual para organizar componentes e estruturar fichas.
- **Biblioteca integrada:** gerenciamento e inserção de recursos utilizados na personalização.
- **Biblioteca de componentes:** controles funcionais com apresentação e temas desacoplados.
- **Ferramentas e painéis:** editores e inspetores para configurar os elementos da experiência.
- **Arquitetura extensível:** base preparada para evolução incremental sem acoplar regras à apresentação visual.

O NEXUS utiliza o Foundry VTT como plataforma e busca respeitar suas APIs públicas, seus documentos e seu ciclo de aplicações.

## Estado do projeto

- **Versão estável publicada:** Versão 1.0.0.270 (release `v1.0.0.270` com o asset `nexus.zip`); a homologação manual no Foundry 14.360 ainda está pendente.
- **Versão 1.0.0.270:** integra E1–E7 e a bancada central do Estúdio, amplia o catálogo System UI para 26 componentes e consolida o schema 8 e a separação entre aparência e comportamento.
- **Personalização separada:** estilos e opções da interface global não se misturam às propriedades dos componentes de ficha.
- **Editor seguro:** HTML validado, CSS escopado, prévia isolada e eventos declarativos sem execução de JavaScript arbitrário.
- **Validação automatizada:** 213/213 arquivos de teste aprovados; validação do pacote e build Foundry concluídos. Homologação manual no Foundry VTT 14.360 ainda pendente.
- **Compatibilidade:** Foundry VTT 14, build 360.
- **Idioma da interface:** português (Brasil).

A homologação visual e funcional em instalação real do Foundry VTT 14.360 continua necessária e não é substituída pelos testes automatizados.

## Instalação

Para instalar a última versão estável, use o manifesto:

https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

O manifesto aponta para a release estável confirmada do projeto.

## Desenvolvimento e contribuições

Correções devem preservar a compatibilidade com dados existentes, manter os subsistemas independentes e incluir testes de regressão sempre que aplicável. A validação automatizada não substitui os testes visuais e funcionais dentro do Foundry VTT.

- **Código-fonte:** https://github.com/yottastrofficial-boop/Nexus
- **Problemas e sugestões:** https://github.com/yottastrofficial-boop/Nexus/issues
- **Manifesto de instalação:** https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

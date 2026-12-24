# NEXUS RPG

**Um sistema de RPG de mesa modular para Foundry Virtual Tabletop.**

O NEXUS reúne regras de jogo, fichas personalizáveis e ferramentas de criação em um ambiente integrado ao Foundry VTT. Seu desenvolvimento prioriza uma arquitetura extensível: regras, propriedades, componentes, aparência e mídia trabalham de forma independente, mas conectada.

## O que é o NEXUS

- **Fichas modulares:** organização de informações por componentes e layouts personalizáveis.
- **Canvas de edição:** ambiente visual para organizar componentes e estruturar fichas.
- **Biblioteca integrada:** gerenciamento e inserção de recursos utilizados na personalização.
- **Ferramentas e painéis:** editores e inspetores para configurar os elementos da experiência.
- **Arquitetura extensível:** base preparada para evolução incremental sem acoplar regras à apresentação visual.

O NEXUS utiliza o Foundry VTT como plataforma e busca respeitar suas APIs públicas, seus documentos e seu ciclo de aplicações.

## Estado do projeto

- **Versão 1.0.0.265:** restauração da base estável anterior ao experimento de ambiente desktop da 1.0.0.264.
- **Próxima etapa:** biblioteca de componentes funcionais e sistema de personalização visual independente da lógica dos componentes.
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

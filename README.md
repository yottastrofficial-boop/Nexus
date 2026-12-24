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

- **Versão 1.0.0.264:** última versão estável publicada e disponível para instalação.
- **Homologação:** testes automatizados aprovados; validação visual e funcional em instalação real do Foundry VTT 14.360 continua pendente.
- **Compatibilidade:** Foundry VTT 14, build 360.
- **Plataforma-alvo:** Foundry Virtual Tabletop 14, build 360.
- **Idioma da interface:** português (Brasil).

A versão anterior, Versão 1.0.0.263, permanece disponível no histórico de releases. A versão 1.0.0.264 acrescenta os ambientes Plasma, GNOME, Cinnamon, XFCE e Tiling às janelas flutuantes do Editor. Inclui preferências independentes, minimizar/restaurar, maximizar, redimensionamento, persistência de geometria e encaixe básico de janelas. A homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Instalação

Para instalar a última versão estável, use o manifesto:

https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

O manifesto permanece vinculado à última release publicada. A versão 1.0.0.264 só fica disponível para instalação depois que seu pacote é publicado e confirmado pelo fluxo automatizado.
A publicação estável é concluída pelo fluxo automatizado após a validação do pacote e a confirmação do arquivo `nexus.zip`; o manifesto é sincronizado somente depois dessa confirmação.


## Desenvolvimento e contribuições

O projeto evolui por etapas. Correções devem preservar a compatibilidade com dados existentes, manter os subsistemas independentes e incluir testes de regressão sempre que aplicável. A validação automatizada não substitui os testes visuais e funcionais dentro do Foundry VTT.

- **Código-fonte:** https://github.com/yottastrofficial-boop/Nexus
- **Problemas e sugestões:** https://github.com/yottastrofficial-boop/Nexus/issues
- **Manifesto de instalação:** https://raw.githubusercontent.com/yottastrofficial-boop/Nexus/main/manifest.json

# Revisão de design — Nós 2 (versão 31, 02/12/2026)

Método: prints em 390×844 (tamanho de iPhone, emulação no Chromium) das telas Início, Nós Dois (início, Responder › Posições, Jogar), Espero Você, Conversa e Rituais, mais leitura das cores de cada página. Perfis fictícios. Não testado em iPhone real.

## O que está bom
- Títulos com serifa (Georgia) e texto sem serifa em todas as páginas: dá um tom íntimo e é legível.
- Cabeçalho igual em todas as telas: "‹ Nós 2" à esquerda e "Trancar" à direita.
- Nós Dois e Jogar: preto com dourado, ilustrações próprias e cartões bem acabados. É o ponto mais forte do app.
- Contraste e alvos de toque já foram corrigidos na revisão de UX (v30).

## Problemas encontrados

| ID | Gravidade | O que acontece | Proposta |
|---|---|---|---|
| DSG-01 | G2 | **Cinco visuais diferentes.** Início é cinza-escuro neutro; Nós Dois preto e dourado; Espero Você rosa-claro e vinho; Conversa bege e verde-petróleo; Rituais grafite e rosé. Parecem cinco apps. | Uma base única (fundo escuro, mesmos cartões, botões e espaçamentos) e **uma cor de destaque por módulo**: Espero = vinho, Nós Dois = dourado, Conversa = verde, Rituais = rosé. |
| DSG-02 | G2 | **Espero Você e Conversa ficam claros** quando o iPhone está no modo claro; as outras telas são sempre escuras. À noite, no escuro, abrir Espero Você é uma tela rosa-clara acesa. | Deixar as cinco sempre no escuro (o uso é principalmente à noite). |
| DSG-03 | G2 | **Deslizar posições:** dicas, aviso de fotos e duas fileiras de filtros empurram a carta para baixo. No iPhone a foto fica quase toda escondida atrás dos botões. | A carta vira o centro da tela: filtros recolhidos num botão "Filtrar", aviso de fotos só uma vez e mais compacto, e a carta ocupando a altura disponível. |
| DSG-04 | G3 | **Ícones da barra inferior do Nós Dois** são símbolos de texto (◖ ✎ ⇄ ◉ ♢): o de Início parece meia lua e mudam de aparência conforme o aparelho. O Espero Você já usa ícones desenhados. | Usar ícones desenhados no mesmo estilo do Espero Você. |
| DSG-05 | G3 | **Início sem identidade:** cinco cartões iguais, só texto, metade da tela vazia. Não dá para reconhecer cada módulo de relance. | Cada cartão com um pequeno ícone e um filete na cor do módulo (a mesma da DSG-01). |
| DSG-06 | G4 | Botões com estilos diferentes: "Trancar" é botão com caixa no Início e texto dourado nas outras telas; a barra da Conversa é só "Início / Leituras". | Mesmo estilo de "Trancar" em todas. Conversa ganha a barra igual aos outros módulos quando houver mais de duas seções. |

Gravidade: G1 impede o uso · G2 atrapalha muito · G3 incomoda · G4 detalhe.

## Ordem sugerida
1. DSG-02 + DSG-01 (base escura comum com cor por módulo). Muda a aparência de tudo, então vale aprovar antes de ver.
2. DSG-03 (carta das posições), que é a tela mais usada no encontro.
3. DSG-04, DSG-05, DSG-06.

Situação:
- **DSG-01, DSG-02 e DSG-03 aplicados na versão 32** ("pode atualizar", 02/12/2026). Base escura comum (fundo #0f0c0e, cartão #1a1518) em todas as páginas. Destaques por módulo: Espero = vinho/rosa, Nós Dois = dourado, Conversa = verde, Rituais = rosé. Espero Você e Conversa não ficam mais claros no modo claro do iPhone. Posições: filtros recolhidos em "Filtrar", aviso de fotos numa linha, contagem repetida removida e espaço vazio menor quando não há foto.
- **DSG-06 aplicado na versão 33** ("pode atualizar", 02/12/2026). Trancar com o mesmo formato em todas as telas: texto à direita do topo, letra 15px peso 600, cadeado pequeno antes da palavra, cor do módulo (dourado na tela inicial) e área de toque com 44px de altura.
- **DSG-04 aplicado na versão 34** ("pode atualizar", 02/12/2026). A barra do Nós Dois usa ícones desenhados no lugar dos símbolos de texto: casa (Início), lápis (Responder), setas trocando (Trocar), dois círculos sobrepostos (Encontro, o mesmo desenho da tela inicial do Nós Dois) e dado (Jogar).
- **DSG-05 aplicado na versão 35** ("pode atualizar", 02/12/2026). Cada cartão do Início ganhou uma faixa à esquerda e um ícone na cor do seu módulo: envelope no Espero Você (vinho e rosa), dois círculos no Nós Dois (dourado), dado no Jogar agora (dourado), balões de fala na Conversa (verde) e vela nos Rituais (rosé e âmbar).
- Revisão de design concluída: DSG-01 a DSG-06 aplicados.

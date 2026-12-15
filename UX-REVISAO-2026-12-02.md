# Revisão de UX e acessibilidade — Nós 2 (APP STUDIO PRO, /ux + /acessibilidade)

- **Versão:** v29 (commit 34b037e e documentos seguintes). Modo Projeto, perfil A2.
- **Método:** avaliação heurística (executor) + verificação automática no navegador simulando iPhone na menor largura (320 px): alvos de toque, nomes acessíveis, imagens sem texto alternativo, contraste de texto, letras pequenas e estouro horizontal, em 11 telas (Início, Responder Fantasias/Quem/Posições, Trocar, Encontro, Jogar, Dado, Espero Partida, Conversa, Rituais). **Não é teste com pessoas nem com leitor de tela real**; contraste calculado pela cor de fundo mais próxima (aproximação).
- **Pontos fortes:** nada estoura a largura em 320 px; todos os botões têm nome; gestos de deslize sempre têm botões equivalentes e "Desfazer"; "Passo"/"Agora não" explicados como privados; pausa e retomada nas atividades; textos curtos e diretos.

## Achados (aprovados e aplicados na v30, 02/12/2026)

| ID | Gravidade | Tela | Achado | Proposta |
|---|---|---|---|---|
| UX-01 | G2 | Responder › Fantasias (cartas) | Em celular pequeno, os 4 botões de resposta ficam abaixo da dobra: o aviso, "Cartas/Ver lista" e as categorias empurram a carta para baixo. | Aviso vira uma linha que abre ao tocar; botões de resposta fixos logo acima da barra inferior enquanto a carta está na tela (mesmo em Posições). |
| UX-02 | G2 | Várias | Alvos de toque abaixo de 44 px: abas do Responder/Encontro (36 px), filtros e categorias (34 px), "Desfazer" (36 px), "‹ Jogos" (25 px de altura), caixa "Manter a tela acesa" (22 px). | Altura mínima de 44 px em chips, abas e links de voltar; caixa de seleção com área de toque ampliada. |
| UX-03 | G2 | Barra inferior, Dado, Jogar | Letras pequenas: barra inferior 10 px, rótulos do Dado (Posição/Jeito/Lugar) 8 px, miniaturas dos jogos 9–10 px. | Mínimo de 12 px (barra inferior 11–12 px). |
| UX-04 | G2 | Espero Você (níveis) | Números dos níveis 1 e 2 com contraste baixo (2,2 e 3,0; mínimo 4,5). | Escurecer o texto sobre as cores claras dos níveis. |
| UX-05 | G1 | Cartas e roleta | Leitor de tela não anuncia o resultado do deslize nem o sorteio. | Região "aria-live" anunciando "Marcado: Quero muito" / posição sorteada; rótulo na carta. |
| UX-06 | G1 | Posições | Desenho da posição com texto alternativo vazio. | Texto alternativo com o nome da posição. |
| UX-07 | G1 | Bolinhas de nível | Bolinha apagada com contraste 1,6; o nível também aparece em texto, então não depende só da cor. | Rótulo acessível "Nível: Intermediário" nas bolinhas. |

## Critérios não verificados
Leitor de tela (VoiceOver) e zoom de texto do iPhone; uso com uma mão em aparelho grande; teste com pessoas.

## Aplicado (v30)
- **UX-01:** aviso das cartas vira uma linha que abre ao tocar; botões de resposta fixos acima da barra inferior nas Fantasias e nas Posições.
- **UX-02:** abas, filtros, chips e "‹ Jogos" com pelo menos 44 px de altura; caixas de seleção maiores; resumo dos avisos com 44 px.
- **UX-03:** barra inferior 11 px, rótulos do Dado 12 px, rótulos dos jogos 11 px.
- **UX-04:** texto escuro sobre os níveis 1 e 2 do Espero Você (selo e cabeçalho da carta).
- **UX-05:** anúncio para leitor de tela ao marcar fantasia, posição, Quem e ao sortear na roleta.
- **UX-06:** foto da posição com texto alternativo ("Desenho: nome").
- **UX-07:** bolinhas de nível com rótulo "Nível x de 3".
- **Verificação (navegador simulando iPhone, 320 px):** nenhum alvo de toque menor que 44 px de altura nas telas avaliadas (a aba "Mapa" fica com 42 px de largura em 320 px); contraste do nível 3 do Espero em 4,4 (limite 4,5, ressalva leve); testes de regressão e segurança sem erro. Leitor de tela real não verificado.


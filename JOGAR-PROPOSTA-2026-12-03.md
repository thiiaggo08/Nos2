# Proposta — Noite guiada e limpeza do layout (03/12/2026)

Decisões do usuário (03/12/2026): direção **Noite guiada**; tirar **jogos pouco usados** (lista a definir pelo usuário) e o **atalho duplicado** "Jogar agora" do Início.

## Hoje
- Aba Jogar do Nós Dois: 4 roteiros por tempo (Rapidinho, Nós 2, Temos tempo, Sorte de hoje) e 8 jogos soltos com ilustração e numeração confusa ("Jogo 1", "Jogo 2", "Baralho", "Extra"). A tela tem cerca de 2 telas de altura.
- Os roteiros já encadeiam jogos (ex.: Nós 2 = Preliminares → Dado → Roleta), mas cada um é fixo e não deixa escolher o nível.
- Início do app: o cartão "Jogar agora" leva ao mesmo lugar que Nós Dois › Jogar.

## Proposta

### 1. Um botão: "Começar a noite"
No alto da aba Jogar, um cartão com duas escolhas e um botão:
- **Quanto tempo:** Curta (cerca de 15 min) · Média (cerca de 30 min) · Sem pressa.
- **Até onde hoje:** Leve · Quente · Ousada. Os dois combinam antes de começar.

O app conduz em etapas, uma de cada vez:

| Etapa | O que acontece | Curta | Média | Sem pressa |
|---|---|---|---|---|
| 1. Entrada | Ritual de entrada (respirar, olhar, desligar da rotina) | — | ✓ | ✓ |
| 2. Esquentar | Algumas cartas de Verdade ou Desafio, ou de Cartas, no nível escolhido | ✓ (3 cartas) | ✓ (5) | ✓ (8) |
| 3. Preliminares | Preliminares guiadas, com quem conduz primeiro | 6 min | 10 min | 15 min ou massagem |
| 4. Posições | Dado ou Roleta, só com posições e fantasias que os dois marcaram | 1 sorteio | 2 | à vontade |
| 5. Depois | Ritual de depois | — | ✓ | ✓ |

Em toda etapa:
- **Pular etapa** e **Encerrar a noite**, sempre visíveis, sem pergunta e sem castigo.
- **Baixar o nível:** qualquer um, a qualquer momento. **Subir:** só se os dois tocarem em "topa", como no Verdade ou Desafio.
- Uma barra mostra as etapas (feitas, atual e próximas).
- Se a atividade for interrompida, ela pausa e retoma (já funciona assim desde a v31).

"Sorte de hoje" vira um botão pequeno, **"Escolham por nós"**, que sorteia o tempo, nunca o nível.

### 2. Jogos avulsos, em lista curta
Abaixo do cartão, "Jogar um jogo só": uma linha por jogo, com ícone, nome e uma frase. Sem ilustração grande e sem "Jogo 1/2/3". **Saem os jogos que vocês indicarem como pouco usados.** Eles continuam podendo aparecer dentro da Noite guiada, se fizer sentido.

### 3. Início do app
Sai o cartão "Jogar agora". Ficam Espero Você, Nós Dois, Conversa e Rituais.

## O que não muda
Conteúdo das cartas, troca de códigos, privacidade (só aparecem coincidências), dados salvos e as regras de consentimento.

Situação: **aplicado na versão 38** ("pode atualizar", 03/12/2026). Ajustes na implementação:
- **Verdade ou Desafio** saiu da lista de jogos e do Plano da noite, a pedido do usuário. A etapa Esquentar usa **Cartas quentes**, no nível de hoje.
- A etapa Posições usa o **Dado da Noite**, que só sorteia posições que os dois marcaram. Na Sem pressa, entra também a **Roleta dos matches**, pulada sozinha se ainda não houver matches.
- Na Sem pressa, a massagem segue o nível: Leve = relaxante, Quente = sensual, Ousada = erótica.
- O nível de hoje limita as Cartas quentes e as Preliminares (não sobem além dele). Baixar: qualquer um. Subir: os dois tocam em "topa".
- No Plano da noite, o atalho "Roteiro Nós 2" virou "Noite guiada".

# Revisão de comportamento — Nós 2 (versão 35, 02/12/2026)

**Método:** avaliação heurística da equipe (APP STUDIO PRO, [COMPORTAMENTO]): leitura do código e dos textos de Espero Você, Nós Dois, Jogar, Conversa e Rituais, mais simulação de cenários. **Não é teste com pessoas.** Critérios de carga cognitiva C01–C12 avaliados só em parte (a revisão de UX da v30 já cobriu a maioria), por isso não há pontuação geral.

## O que o app já faz bem
- **Recusa protegida no Nós Dois:** "Agora não" nunca é revelado; o par só vê o que os dois marcaram. "Não repetiria" também fica só com quem marcou.
- **Consentimento lembrado:** "Match mostra desejo em comum. O consentimento continua sendo combinado na hora." aparece nos resultados. Palavra de segurança no catálogo e nas regras do nível 5.
- **Jogos sem castigo:** em Verdade ou Desafio, passar encerra a rodada sem punição, e subir de nível exige que os dois toquem em "topa". Qualquer um pode pausar ou encerrar.
- **Sem pressão para voltar:** sem notificações, sem sequência de dias, sem perda de conquistas por ficar sem usar.
- **Saída fácil:** "Apagar tudo" remove os dados do aparelho; não há conta.
- **Interrupção preservada:** pausa, retomada e salvamento antes de atualizar (v31).

## Padrões manipulativos (PM01–PM19)
| Padrão | Resultado | Observação |
|---|---|---|
| PM01 Urgência artificial | Conforme | Prazos do Espero Você são reais e escolhidos pelo casal |
| PM02 Culpa, PM13 recusa constrangedora | Conforme | Textos neutros; aviso de backup é informativo |
| PM05 Escolha enganosa | **Atenção** | Ver CMP-01 (pontos e recusa do par) |
| PM07 Recompensa compulsiva | Conforme | Roleta e "Sorte de hoje" não servem para fazer voltar ao app |
| PM08 Perda artificial, PM10 notificações, PM11 continuidade | Conforme | Jogos têm fim claro; nada é apagado para pressionar |
| PM09 Comparação prejudicial | Atenção leve | Ver CMP-03 (ranking acumulado entre os dois) |
| PM14 Privacidade enganosa, PM19 vigilância | Conforme | Troca por código, voluntária; só interseções; Quem avisa que as respostas aparecem lado a lado |
| PM18 Dificuldade de saída | Conforme | Apagar tudo |
| Demais (PM03, PM04, PM06, PM12, PM15, PM16, PM17) | Não aplicável ou conforme | Sem custos, permissões, anúncios, prova social ou IA |

## Achados
| ID | Gravidade | O que acontece | Proposta |
|---|---|---|---|
| CMP-01 | G2 | **No Espero Você, quando o par não quer a missão, quem tentou perde os pontos.** "Cumpri" vale os pontos do nível (até 5); "Não fiz" vale 0. Num jogo com placar e prêmio, isso cria um incentivo para insistir e para o outro "deixar", justamente nas missões +18. | Novo resultado **"O par preferiu não"**: ninguém perde por um não. Quem tentou ganha os pontos da carta, e a revelação mostra a frase "Dizer não nunca faz ninguém perder". |
| CMP-02 | G3 | A palavra de segurança só aparece na aba Regras. Quem cria uma partida até o nível 5 pode não ler. | Ao escolher o nível 5 na criação, e nas cartas +18: "Combinem uma palavra de segurança. Ela para tudo, sem explicação." |
| CMP-03 | G4 | O ranking soma vitórias de todas as partidas, um contra o outro. Hoje é leve e divertido, mas um placar muito desigual pode virar cobrança. | Manter como está. Opcional: deixar escolher "mostrar só a última partida". |
| CMP-04 | G4 | Algumas perguntas de Verdade pedem para nomear pessoas reais fora do casal ("Já pensou em ménage? Com quem…"). Mesmo podendo passar, a resposta pode gerar ciúme. | Trocar "Com quem" por "Homem ou mulher? Sem dizer nomes." |

Gravidade: G1 impede o uso · G2 atrapalha muito · G3 incomoda · G4 detalhe.

## Cenários simulados
- **Cansado:** "Sorte de hoje" e "Rapidinho" decidem pelo casal. Conforme.
- **Interrompido:** pausa e retomada em todas as atividades. Conforme.
- **Deixou de usar:** volta sem cobrança; só o lembrete de backup, que é útil. Conforme.
- **Um dos dois não quer:** protegido no Nós Dois e nos jogos; **no Espero Você, não** (CMP-01).

Situação: **em stand by por decisão do usuário (02/12/2026).** Retomar quando ele pedir. Nada foi alterado no app. CMP-02 e CMP-04 mudam textos já aprovados, por isso também dependem de aprovação.

# Auditoria multidisciplinar — Nós 2 (APP STUDIO PRO, /auditar)

- **Versão auditada:** commit 756c853 (service worker nos2-v27), branch claude/relaxed-curie-tx5gf5. Perfil A2, modo Projeto. Data: 02/12/2026.
- **Executor:** Claude (implementou o app). **Revisor:** agente revisor interno do APP STUDIO PRO, com contexto novo, sem participação na implementação. Não é revisão humana nem certificação.
- **Método:** só leitura de código e documentos (nada executado, nenhum teste em iPhone). Cobertura parcial: core.js, sw.js, index.html e manifest inteiros; nosdois.html ~1.250 de ~2.130 linhas; espero.html 95–520; conversa.html e rituais.html por busca.
- **Conferência pelo executor:** AUD-001 confirmado por leitura (ids de ideias do par sem validação em nosdois.html:1030/1105; `esc` local em nosdois.html:711 não escapa aspas simples).

## Achados

| ID | Gravidade | Área | Achado | Estado |
|---|---|---|---|---|
| AUD-001 | **G4** | Segurança | XSS persistente: dados vindos do par pelos códigos (id e texto das ideias próprias, nome do par) e do placar do Espero entram em HTML/onclick sem escape completo; quem tem a senha pode montar um código que roda script no aparelho do outro e lê os dados privados. Sem CSP. | Aberto |
| AUD-002 | **G3** | Privacidade | "Apagar tudo" e "Esqueci o PIN" não apagam as fotos (IndexedDB "nos2-fotos"). | Aberto |
| AUD-003 | G2 | Dados | Backup não leva as fotos, mas a tela e o PROJETO.md dizem "todos os dados". | Aberto |
| AUD-004 | G2 | Segurança | PIN de 4 dígitos com espera fixa de 30 s a cada 5 erros, sem escalada. | Aberto |
| AUD-005 | G2 | Segurança | Pacote de fotos importado validado só pelo prefixo `data:image/`; um arquivo forjado pode injetar HTML. | Aberto |
| AUD-006 | G2 | Segurança | Senha do casal com mínimo de 6 caracteres; códigos circulam por mensageiro (ataque offline). Recomendação: 10+ ou frase-senha. | Aberto |
| AUD-007 | G1 | Documentação/UX | Passo a passo ainda fala em 3 códigos "ND3"; Como jogar do Dado fala em "2 passes" (já é ilimitado). | Aberto |
| AUD-008 | G1 | Engenharia | Código morto (espero.html parseCode/refreshMine; index.html `if(false…)`). | Aberto |
| AUD-009 | G1 | Exposição | Protótipos espero-voce.html e nos-dois.html publicados sem PIN (carregam Google Fonts e busca do Google). | Aberto |
| AUD-010 | G1 | Privacidade da troca | Tamanho aproximado vaza acima de 192 itens; quem começou vê as coincidências antes do outro; importador de backup não confere versão. Documentar/validar. | Aberto |

## Não verificado
Funções da v21 à v27 no iPhone (posições/fotos, modo cartas, catálogo 116, Espero 24/48/7 dias, Semana sem janelas, Dado com filtro), atualização do service worker no app instalado, exploit do AUD-001 em execução, integridade da biblioteca noble-psi, originalidade de todos os textos de posições, contraste e leitor de tela, trechos de código não lidos.

## Bloqueadores e parecer
- **Bloqueadores:** AUD-001 (G4) e AUD-002 (G3).
- **Parecer: Desfavorável** para a v27. Pontos fortes confirmados: criptografia AES-GCM/PBKDF2, a troca privada (para participantes honestos), migrações, compatibilidade com códigos antigos e o service worker. Com AUD-001 a AUD-003 corrigidos e retestados e a validação das funções novas no iPhone, a expectativa é "Favorável com ressalvas".
- Correções só com autorização do usuário.

## Correções (02/12/2026, v28) — autorizadas pelo usuário (itens AUD-001 a AUD-005, AUD-007 a AUD-009; AUD-006 mantido por decisão do usuário)
- **AUD-001:** dados decifrados do par validados (nome, ideias com id `c…`, recados, data, Quem, posições feitas, graus) em nosdois.html (`limparEnvio`, `limparGraus`, `limparParSalvo` na abertura); `esc` com aspas simples e crase; nomes sem caracteres de HTML; placar do Espero validado (`limparPlacar`) e histórico salvo saneado; CSP em todas as páginas (sem conexão externa).
- **AUD-002:** `store.wipe()` apaga também o IndexedDB das fotos.
- **AUD-003:** texto do backup declara que não leva o PIN nem as fotos; texto de "Apagar tudo" cita as fotos.
- **AUD-004:** espera do PIN cresce: 30 s, 1 min, 5 min, 15 min, 30 min, 1 h.
- **AUD-005:** imagens aceitas só como `data:image/(jpeg|png|webp);base64,…` (importação, carregamento e exibição).
- **AUD-007:** Passo a passo (4 códigos, NDP) e Como jogar do Dado (passes sem limite) corrigidos.
- **AUD-008:** código morto removido (parseCode, refreshMine, aviso de janela).
- **AUD-009:** protótipos removidos da branch publicada (continuam no histórico do Git, commit 756c853).
- **AUD-010:** pendente de documentação (não autorizado ainda).
- **Testes do executor (navegador simulando iPhone, não aparelho real):** códigos com HTML e JS maliciosos no nome, ideias, recados e placar não executaram nada e foram saneados; dados maliciosos já salvos foram limpos na abertura; pacote de fotos forjado recusado; banco de fotos apagado por "Apagar tudo"; esperas do PIN 30/60/300/900 s; regressão das posições, troca de 4 códigos, Fizemos, catálogo, Espero (24/48/7 dias, vetos) sem erros; páginas sem violação de CSP.

## Reavaliação (02/12/2026, commit 8510de9, revisor interno)
| ID | Novo resultado |
|---|---|
| AUD-001 | Conforme no código (CSP é segunda camada parcial: `unsafe-inline` e navegação para fora não bloqueadas) |
| AUD-002 | Conforme no código; apagamento assíncrono não verificado no iPhone |
| AUD-003 | Conforme na tela; PROJETO.md ainda diz "restaura tudo" (G1) |
| AUD-004, AUD-005, AUD-007, AUD-008 | Conforme |
| AUD-009 | Conforme no site; PROJETO.md e PASSO-A-PASSO.md ainda citam os arquivos (G1) |
| AUD-006 | Risco aceito pelo usuário |
| AUD-010 | Não tratado |

**Novos:** AUD-011 (G2, hipótese) histórico do Espero descarta entradas com código fora do padrão atual; AUD-012 (G1) limpeza de nome remove apóstrofo e recados longos chegam cortados sem aviso; AUD-013 (G2, hipótese) "Apagar tudo" não remove restos dos protótipos (`nd2`, `nd_img_*`) se foram usados no mesmo endereço.

**Parecer: Favorável com ressalvas.** Ressalvas: tratar AUD-011 e AUD-013, atualizar PROJETO.md e PASSO-A-PASSO.md, e testar no iPhone (códigos maliciosos de exemplo, "Esqueci o PIN" com fotos, funcionamento com a CSP).

## Correções das ressalvas (02/12/2026, v29) — autorizadas pelo usuário
- **AUD-011:** histórico do Espero mantém partidas com código antigo ou fora do padrão (código só higienizado).
- **AUD-012:** apóstrofo e aspas do nome viram versões tipográficas (’ ”) em vez de sumir; “&” vira “e”; campos de recado limitados a 2000 caracteres na digitação.
- **AUD-013:** “Apagar tudo” e “Esqueci o PIN” removem também os restos dos protótipos (`nd2`, `nd_img_*`, `missao-a-dois-v1`).
- **AUD-010:** limites explicados em “O que vai em cada código?” (tamanho aproximado acima de ~190 marcações, quem começa vê antes, senha protege a parte legível).
- **Documentos:** PROJETO.md (backup sem PIN e fotos; protótipos fora do site) e PASSO-A-PASSO.md atualizados.
- **Testes do executor (navegador, não iPhone):** histórico antigo mantido; nome “D'Ávila” exibido como “D’Ávila”; limite do recado; restos dos protótipos apagados; testes de segurança e regressão repetidos sem erro.
- **Pendente para fechar as ressalvas:** teste no iPhone real.

## Validação no iPhone e encerramento (usuário, v29)
O usuário confirmou no iPhone real: uso normal com a CSP (responder, trocar códigos, jogar, rituais), “Esqueci o PIN” apagando as fotos e espera do PIN crescendo — “funcionou”.

**Situação final:** AUD-001 a AUD-005 e AUD-007 a AUD-013 corrigidos; AUD-006 (senha de 6 caracteres) com risco aceito pelo usuário; AUD-010 tratado com explicação no app. **Parecer final: Favorável com ressalvas** — ressalvas remanescentes: AUD-006 aceito, CSP com `unsafe-inline` (segunda camada parcial) e as demais funções novas (v21–v27) que dependem do uso do dia a dia para validação completa. Auditoria encerrada em 02/12/2026.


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

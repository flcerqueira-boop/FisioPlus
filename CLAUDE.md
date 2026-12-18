# Fisio+ — memória do projeto

Este arquivo é lido automaticamente pelo Claude Code no início de cada sessão.
Ele guarda as decisões já tomadas, para que nada precise ser explicado de novo.
**Atualize-o sempre que uma decisão nova for tomada.**

## Sobre o produto

- **Fisio+ by OrtoFlix** é um PWA de ferramentas clínicas para fisioterapeutas,
  publicado em https://fisiomais.ortoflix.com.
- O dono é o **Prof. Felipe Cerqueira**: fisioterapeuta ortopédico e esportivo,
  professor universitário e criador da **OrtoFlix**, um streaming de fisioterapia
  ortopédica vendido por assinatura na Hotmart.
- O Fisio+ é um **benefício para estimular a assinatura**. O assinante terá
  acesso à OrtoFlix e ao Fisio+ pelo mesmo valor. Hoje o acesso é **gratuito,
  com aprovação automática**, como atrativo para conhecerem o app.
- Toda a comunicação com o dono é em **português do Brasil**, em linguagem clara,
  sem jargão técnico desnecessário.

## Regras de trabalho (combinadas com o dono)

- **Sem custos.** Nada de serviços pagos. O Firebase fica no plano gratuito
  (Spark): 50 mil leituras, 20 mil gravações e 20 mil exclusões por dia, e
  1 GiB de armazenamento.
- Quando o dono disser **"não faça ainda"**, só discuta e proponha. Não altere
  código.
- **Peça autorização antes de publicar** (enviar para o `main`). O fluxo é:
  1. trabalhar num branch `claude/<assunto>`;
  2. testar;
  3. mostrar o resultado ao dono;
  4. com o "pode", fazer fast-forward do branch para o `main`;
  5. acompanhar o GitHub Pages em
     `gh api repos/flcerqueira-boop/FisioPlus/actions/runs`.
- **Regras do Firestore são publicadas pelo dono**, à mão, no Console do
  Firebase. Ele cola o arquivo `firestore.rules` inteiro.
  - Se uma mudança precisar de regra nova, o código só vai ao ar **depois** que
    o dono confirmar que publicou a regra.
  - O dono nem sempre está no computador para isso.
- Nunca colocar e-mail ou dados pessoais do dono em serviços externos.

## Decisões de produto

### Pacientes (cadastro único — "caminho do meio")

- O Fisio+ é um **conjunto de ferramentas com um cadastro único de pacientes**.
  Não é um prontuário completo.
- A coleção `patients` do Firestore é **a mesma do MQ**. Os pacientes do MQ são
  a base do cadastro: **sem migração, nada apagado**.
- A aba "Pacientes" é **igual em todos os módulos**. Usa o componente
  compartilhado `fp-pacientes.js`.
- **NÃO existe botão "compartilhar com todos os módulos"**: o cadastro já é
  compartilhado por definição.
- **O uso rápido continua**: dá para criar um plano só digitando o nome, sem
  cadastrar o paciente.
- O cadastro tem **filtros** (Ativos / Arquivados / Todos) e **arquivamento**.
  Arquivar só esconde da lista; nada é apagado.
- Existe uma **linha do tempo central** por paciente, em `/pacientes/app.html`.
- Planos antigos ganham o botão **"Vincular paciente"**. A linha do tempo também
  sugere os planos com nome parecido.
- **LGPD:** até 18/12/2026 o link do questionário abria `patients/{id}` sem
  login (`allow get: if true`). Desde a regra de 18/12/2026 (branch
  `claude/mq-privacidade`) **só o dono lê** a ficha. O paciente do link só
  ENVIA: cria `evaluations` (`via:"link"`, campos limitados) e acrescenta um
  item no FIM de `evals` com `arrayUnion` (sem ler; regra `evalLinkOk`, não
  pode alterar os anteriores). O dono lê as respostas do link (regra com
  `get()` do paciente). Mesmo assim o cadastro guarda só identificação
  simples: nome, idade, sexo e condição (telefone fica em `contacts`).

### Contato do paciente (feito em 17/12/2026, branch `claude/telefone-paciente`)

- Decisão do dono: **opção 2**, telefone **opcional**, também no **uso rápido**.
- Coleção `contacts/{id}`, só o profissional dono lê e grava (regra
  `contactOk`). Nunca no `patients/{id}` (abre pelo link do MQ) nem no
  `plans/{id}` (abre pelo link do plano).
  - `<uid>_<pacienteId>`: `{ profId, patientId, phone (só dígitos), email, updatedAt }`
    — campos "WhatsApp / telefone" e "E-mail" no cadastro (`fp-pacientes.js`).
  - `<uid>_plano_<planoId>`: `{ profId, planId, phone, updatedAt }` — campo
    "WhatsApp do paciente (opcional)" no painel do plano, quando o plano não
    está ligado ao cadastro. Plano ligado grava no contato do paciente.
  - Busca: primeiro o contato do paciente, depois o do plano.
  - Excluir plano apaga o contato do plano. Exportar meus dados inclui
    telefone e e-mail.
- Com número, o WhatsApp abre direto (`wa.me/55<número>?text=`); sem
  número, abre para escolher o contato. Botão "E-mail" (`mailto:`) aparece
  só quando há e-mail (painel do plano, lista de planos, linha do tempo).
- `contatosApi` (fp-pacientes.js) lê todos os contatos numa consulta e
  guarda na memória, para o WhatsApp abrir no mesmo toque (sem bloqueio de
  pop-up).
- Teste: `telefone.mjs` (26) e regras em `test.mjs`.

### Meu perfil (identidade do profissional)

- Campos: nome, CREFITO, especialidade, clínica, logo e contatos (endereço,
  WhatsApp, e-mail, Instagram, site). Cada contato tem uma chave para aparecer
  ou não.
- A logo sai nos relatórios. A logo e o botão de WhatsApp aparecem na página do
  plano do paciente.
- **Sem imagem de assinatura**: há apenas uma linha para assinar à mão no
  relatório impresso.
- O perfil público fica em `profiles/{uid}` (só o que foi marcado). O perfil
  completo fica em `users/{uid}.profile`.

### Visual

- Todos os módulos seguem o **tema escuro com laranja** do app principal.
  - Fundo `#0d1117`, superfícies `#161b22` e `#1e2530`, borda `#30363d`.
  - Destaque `#f97316`.
- Os tokens comuns ficam em `fisioplus.css` (variáveis `--fp-*`).

### Critérios clínicos já adotados (módulo Testes Funcionais)

- **Hop tests:**
  - LSI ≥ 90% atende (Grindem 2016).
  - LSI entre 85% e 89% é **"Não atende"**, não "atenção".
  - LSI < 85% é anormal (Noyes 1991).
  - No teste de tempo (6 m cronometrado), o LSI é invertido.
- **Y-Balance:**
  - Melhor de 3 tentativas, normalizado pelo comprimento do membro, com escore
    composto (Plisky 2006).
  - Falha: assimetria anterior ≥ 4 cm ou composto < 94%.
  - Assimetria ≥ 4 cm na posteromedial ou posterolateral gera só "alerta".
- Testes e Marcha Lab usam **só as iniciais** do paciente. Os dados ficam no
  aparelho (localStorage) e só vão para a nuvem quando o profissional toca em
  "Salvar na ficha do paciente" (Testes Funcionais e Marcha Lab). O Marcha
  Lab guarda a avaliação em andamento em `fp_marcha_v1`.

## Roteiro (nesta ordem)

1. ✅ Desempenho: abertura instantânea do hub e dos módulos.
2. ✅ Cadastro único de pacientes, com linha do tempo e vínculo de planos
   (publicado em 17/12/2026).
3. ⏳ **Testes Funcionais (e Marcha Lab) salvos na nuvem, ligados ao paciente.**
   - ✅ Testes Funcionais: publicado em 17/12/2026 (coleção `assessments`,
     regra publicada pelo dono; tabela "Evolução" no relatório, linha do tempo,
     abrir por `?aval=<id>`, exportação).
   - Marcha Lab: pronto no branch `claude/marcha-nuvem` (`tipo: "marcha"`;
     Evolução com velocidade 10 m, % do previsto, cadência, passos na
     esteira, simetria e nº de desvios). Não precisa de regra nova.
4. ⏳ **Módulo de Dinamometria** (feito em 17/12/2026, branch `claude/dinamometria`;
   precisa da regra nova, `tipo in [..., 'dina']`).
   - Decisões do dono: **módulo próprio** (`/dinamometria/app.html`, card no
     hub, clique `DINAMO`); aparelhos **manual, tração/célula de carga e
     preensão** (sem isocinético); **quadril, joelho, tornozelo, ombro e
     preensão**; resultados: **força e simetria, % do peso corporal e razões**
     (sem torque).
   - Movimentos: quadril (flexão, extensão, abdução, adução, RI, RE), joelho
     (extensão, flexão), tornozelo (flexão plantar, dorsiflexão, inversão,
     eversão), ombro (flexão, abdução, RI, RE), preensão.
   - 3 tentativas por lado; "maior" ou "média" (escolha do profissional);
     unidade kgf, N ou lbf (só rótulo; % PC converte para kgf).
   - LSI = acometido ÷ não acometido; lado "Nenhum" → simetria = menor ÷ maior.
     Mesmos cortes do hop: ≥ 90% atende, 85–89% "Não atende", < 85% anormal.
   - Razões por lado: adução/abdução do quadril (alerta < 80%, Tyler 2001),
     RE/RI e extensão/flexão do quadril, I/Q do joelho, inversão/eversão e
     dorsiflexão/flexão plantar, RE/RI do ombro (sem corte; só comparação).
   - Salva na ficha (`assessments`, `tipo: "dina"`, `dados.calc.movs[mov] =
     { lsi, kgf, pc }` do lado acometido ou do mais fraco); Evolução, linha do
     tempo (💪), abrir por `?aval=`. Local: `fp_dina_v1`.
   - Testes: `dina.mjs` (cálculos, 22) e `rt/dinanuvem.mjs` (nuvem, 10).
5. ⏳ **MQ reconstruído dentro do Fisio+** (18/12/2026, branch `claude/mq-novo`;
   não precisa de regra nova). O bundle React minificado (`mq/app.js`, sem
   código-fonte) foi **apagado** e trocado por:
   - `mq/questionarios.js` (`window.MQ`): os 13 questionários (IKDC, Lysholm,
     WOMAC, FAAM, DASH, STarT Back, FFI-R, FHSQ, Oswestry, PCS, TSK-11, CSI,
     FIQR), regiões e guia **copiados sem mudança** do bundle (mesmas
     perguntas, pontos e fórmulas → escores idênticos aos já salvos);
     `resumo()` (texto da ficha), `principal()` (número da evolução),
     `valorDoTexto()` (registros antigos), `maiorMelhor()`.
   - `mq/app.html`: módulo no padrão dos outros (login único, tema, Pacientes).
     Profissional: escolhe o paciente (também por `?pid=`, vindo da ficha),
     aplica no consultório (seção por seção; andamento salvo em `fp_mq_v1`),
     resultado + interpretação + respostas + imprimir, "Salvar na ficha",
     link para o paciente (WhatsApp/e-mail do cadastro, só o 1º nome no link),
     histórico com evolução (barras + seta ▲▼ pela direção "melhor"), guia.
     Paciente: `?q=<id>&pid=<id>&p=<nome>` sem login (links antigos com
     `token=` continuam valendo); carrega só `mq/mq-link.js` (App+Firestore).
   - `mq/mq-nuvem.js` (`window.MQNuvem`): salvar, paciente, avaliacoes, contato.
   - Formato mantido: `evaluations` {profId, patientId, patientName,
     questionnaire, result, scoreStr, date, createdAt} (pelo link: `via:"link"`,
     sem profId) e `patients.evals` [{date, q, score, **v**, **at**}] (v e at
     são novos).
   - **Corrigido:** o MQ antigo gravava "[object Object] pts" no Oswestry,
     PCS, TSK e CSI. O histórico recupera o escore pela avaliação completa
     (mesmo questionário e data) quando foi feita no consultório; pelo link
     não dá (o profissional não lê avaliações sem profId) → "escore não
     registrado". A linha do tempo mostra o nome do questionário (`NOME_Q`).
   - Teste: `rt/mqnovo.mjs` (28). O antigo `mq.mjs` foi apagado.
   - **Fórmulas corrigidas (18/12/2026, pedido do dono, branch
     `claude/mq-formulas`):** IKDC agora é o formulário oficial de 18 itens
     (itens 2, 3 e 10 em escala 0–10; soma ÷ 87 × 100, 1 casa decimal; função
     antes da lesão não entra) e FIQR o oficial de 21 itens 0–10 (função soma ÷ 3,
     impacto soma, sintomas soma ÷ 2; <39 leve, 39–59 moderado, >59 severo).
     `versao: 2` no questionário; `ver` gravado em `evals` e `evaluations`.
     Registros sem `ver` aparecem separados como "(versão antiga)" no
     histórico e na linha do tempo. Escala 0–10: `escala(min, max, inverter)`
     em `questionarios.js` (botões 0…10). Textos em português são tradução da
     estrutura oficial — o dono deve conferir com as versões brasileiras
     validadas.
   - WOMAC fica em Joelho e em Quadril (decisão do dono, 18/12/2026).
6. ⏳ **Documentos** (18/12/2026, branch `claude/documentos`; sem regra nova).
   - `/documentos/app.html`, card no hub (`abrirDocumentos`, clique
     `DOCUMENTOS`), painel e aba Sobre. Declaração de comparecimento e pedido
     de exame (sem atestado, sem CID, sem citar COFFITO no PDF).
   - Decisões do dono: **só a linha para assinar à mão** (sem imagem de
     assinatura); botão **"Escolher do cadastro de pacientes"** só preenche o
     nome. Usuários antigos sem `tipo` são profissionais; admin também.
   - **Estudantes** (Etapa B, 18/12/2026; antes eram bloqueados): usam o
     módulo e geram os 3 documentos como **modelo de estudo**: marca d'água
     diagonal cinza-clara "MODELO DE ESTUDO - SEM VALIDADE" em todas as
     páginas, atrás do texto (desenhada no PDF); cabeçalho e assinatura com
     nome + "Estudante" (sem CREFITO, especialidade, clínica, contatos ou
     logo); rodapé "Documento de treino, sem validade profissional ou
     legal."; arquivo `modelo-estudo-…pdf`; aviso azul na tela "Modo
     estudante…". Nada é gravado (nem CREFITO). Termo: "Nome, estudante de
     Fisioterapia".
   - Perfil: campo **Cidade** (`profile.city`, privado; não vai para
     `profiles/{uid}`) para "Aracaju, 18 de dezembro de 2026.". Link
     `/?perfil=1` abre o Meu perfil. Exige nome e CREFITO. Endereço, WhatsApp
     e e-mail entram no rodapé só se marcados "Mostrar". Logo do perfil
     público no cabeçalho.
   - Texto-base montado pelos campos e **editável** (edição manual não é
     sobrescrita; botão "Refazer"). Pré-visualização em HTML (folha) e PDF
     pelo jsPDF 2.5.2 **guardado no site** (`documentos/jspdf.umd.min.js`,
     MIT, carregado na 1ª geração). A4, corpo 12 pt justificado, quebra de
     página com "Página x de n", local/data e assinatura juntos.
     "Compartilhar" (arquivo via `navigator.share`) ou "Baixar PDF".
   - **Termo de autorização de uso de imagem** (3º documento, Etapa A,
     18/12/2026): paciente + CPF; menor/sem capacidade → responsável legal
     ("autorizo, na qualidade de responsável legal por…"); finalidades
     (redes sociais, site, material educativo, aulas e palestras); material
     (fotos, vídeos, depoimento); identificação (rosto pode aparecer / só sem
     identificação); prazo (N meses/anos ou até a revogação); cidade (vem do
     perfil, editável) e data. Cláusulas: gratuita, voluntária e específica;
     revogável a qualquer momento sem prejuízo ao atendimento; recusa não
     afeta o tratamento; LGPD. **Sem citar lei no PDF.** Duas linhas de
     assinatura (paciente ou responsável + profissional). Aviso na tela:
     "Modelo de apoio… para menores, o responsável legal deve assinar." Base
     legal pesquisada: LGPD art. 8º §5º, 11 I, 14 §1º; COFFITO 424/2013 arts.
     10 V, 15 V, 32 III (Res. 532/2021) — o dono deve conferir os textos.
   - **Nada do paciente é salvo** (nem aparelho, nem nuvem); formulário só
     na memória. Teste: `rt/documentos.mjs` (53, usa pdftotext).
7. ⏳ **Hotmart por último**: liberação automática do acesso para assinantes.
   Só quando todo o sistema estiver "redondo".

Pacote aprovado em 17/12/2026 (fazer nesta ordem, mostrando cada item ao
dono antes de publicar):
1. enviar o plano pelo WhatsApp com um toque (sem guardar telefone);
2. plano do paciente em PDF/impressão com a logo e os contatos;
3. preparar os Testes Funcionais na nuvem (item 3 do roteiro), aguardando o
   dono publicar a regra;
4. página de Privacidade e Termos de uso (LGPD);
5. exportar meus dados (planilha com pacientes e planos);
6. números de uso no painel admin.
Depois: reconstruir o MQ dentro do Fisio+ (projeto maior).

- **Tela do admin = tela do profissional** (pedido do dono, 17/12/2026,
  branch `claude/admin-tela`). Logado como admin, o app mostra exatamente o
  mesmo que para um profissional (sem badge, menu, cards e barra de admin).
  Diferenças só do admin: botão **"➕ Adicionar exercício"** na tela de
  Exercícios, **"✏️ Editar"** na janela de detalhes do exercício e
  **"🗑 Excluir"** dentro da edição. Usuários, números e **Sugestões de
  exercícios** ficam no painel admin (`painel.html`, link "DESENVOLVIDO
  POR…" do hub). As telas antigas de admin (Gerenciar exercícios,
  Usuários, Sugestões, menu e barra de admin, contadores de pendentes) e o
  e-mail de aprovação pelo EmailJS foram **removidos** na limpeza de
  17/12/2026 (a aprovação é automática; o painel aprova sem e-mail).
- O pop-up "ESTAMOS EM MANUTENÇÃO!" (campanha promocional no painel) foi
  ativado de propósito pelo dono.

### Biblioteca de exercícios (velocidade)

- As fotos ficam DENTRO de `exercises/{id}.imageData` (base64, até 400 KB).
  Abrir a biblioteca baixava tudo a cada sessão (~11 MB com 80 exercícios).
- Desde 17/12/2026: a biblioteca fica no cache do Firestore do aparelho e só
  é baixada de novo quando `config/exercicios.versao` muda (o admin troca ao
  salvar/excluir exercício, em `marcarExerciciosMudaram()`). Local:
  `fp_ex_cache_v1` = { versao, total }. Fotos entram sob demanda
  (`observarFotos`, IntersectionObserver).
- A 1ª abertura em cada aparelho (e após cada mudança do admin) ainda baixa
  tudo. Próximo passo possível: separar as fotos em outra coleção e/ou gerar
  miniaturas pequenas para a grade.

## Pendências anotadas pelo dono (NÃO FAZER AINDA)

- **Miniaturas das fotos dos exercícios** (adiado pelo dono em 17/12/2026,
  "deixa isso pra depois"). Vale fazer antes de divulgar mais o Fisio+ / ligar
  a Hotmart, ou se a biblioteca crescer muito. Plano combinado:
  miniatura ~15 KB no `exercises/{id}` (grade) + foto grande em coleção
  separada (detalhe e plano do paciente; precisa de regra nova, `get` público).
  Conversão dos existentes por botão no painel admin, com: download de cópia
  de segurança antes; copiar → conferir → só então tirar do exercício;
  retomável; app lendo dos dois lugares durante a troca; testar planos antigos.

## Arquitetura (resumo técnico)

- Site estático no **GitHub Pages**: repositório `flcerqueira-boop/FisioPlus`,
  branch `main`, domínio no `CNAME`.
- **Firebase**, projeto `fisioplus-cd92b`:
  - Auth só por e-mail e senha;
  - Firestore com regras em `firestore.rules`.
- Os arquivos do Firebase JS SDK **10.12.0** (modular) vêm de www.gstatic.com.
  - O app principal e os módulos usam os mesmos arquivos (cache compartilhado).
  - Use **sempre `initializeAuth` sem `popupRedirectResolver`**. O `getAuth`
    padrão carrega scripts e um iframe do Google a cada página no celular, e
    deixava o app lento.

Arquivos principais:

| Arquivo | O que é |
|---|---|
| `index.html` + `app.js` | Hub, login, módulo Exercícios Domiciliares (planos), Meu perfil, admin, página do plano do paciente (`/?plan=<id>`) |
| `fisioplus-perfil.js` | `FPPerfil` (cabeçalho/rodapé dos relatórios, cartão do profissional) e `FPSessao` (sessão em cache no `localStorage` `fp_sessao_v1`, para abrir o hub e os módulos na hora) |
| `fp-modulo-auth.js` | Login compartilhado dos módulos. Dispara os eventos `fp-auth` e `fp-perfil`, exporta `db` e `usuarioPronto`, e expõe `window.FPPacientes.abrir()` |
| `fp-pacientes.js` | Cadastro único: `pacientesApi(db, uid)`, `abrirPainel()`, `montarPainel()`, `iniciais()`, `nomeCombina()` |
| `pacientes/app.html` | Página central de pacientes com a linha do tempo |
| `testes/app.html` | Testes Funcionais (hop tests e Y-Balance) |
| `marchalab/app.html` | Marcha Lab |
| `dinamometria/app.html` | Dinamometria (manual, tração, preensão) |
| `mq/app.html`, `mq/questionarios.js`, `mq/mq-nuvem.js`, `mq/mq-link.js` | MQ (questionários), reconstruído em 18/12/2026 |
| `documentos/app.html` | Documentos (declaração de comparecimento, pedido de exame, termo de uso de imagem) em PDF |
| `painel.html` | Painel admin (analytics dos cards do hub) |
| `service-worker.js` | Cache do app (`CACHE_VERSION`, **aumente a cada publicação que mude arquivos do app**); SDK do Firebase e fontes em cache permanente (`fisioplus-cdn-v1`) |

Formato do paciente (compatível com o MQ):

```
patients/{id}: { name, age (número), gender "F"|"M", condition, profId,
                 evals: [{date "dd/mm/aaaa", q, score, v?, at?}], createdAt (ISO),
                 archived, updatedAt }
```

O plano liga ao paciente pelo campo opcional `plans/{id}.patientId`.

Avaliações dos módulos (`fp-avaliacoes.js`, `window.FPAvaliacoes`):

```
assessments/{id}: { profId, patientId, tipo "testes"|"marcha"|"dina", data "dd/mm/aaaa",
                    resumo (≤ 500), dados (mapa; inclui calc com os números-chave),
                    createdAt (ISO), updatedAt (ISO) }
```

Só o dono lê (nunca pelo link do paciente): os dados clínicos ficam fora do
documento `patients/{id}`.

## Como testar (no ambiente do Claude Code)

- O www.gstatic.com é bloqueado no sandbox. Nos testes com Playwright, as URLs
  do SDK são redirecionadas para o pacote npm `firebase` local.
- Use os emuladores do Firebase: Firestore na porta 8080 e Auth na 9099.
  - Comando: `npx firebase emulators:exec --only firestore,auth --project
    fisioplus-cd92b "node <teste>.mjs"`.
  - Rode com o `firestore.rules` do repositório.
- O Playwright vem pré-instalado. Carregue com
  `createRequire(...)("/opt/node-tools/node_modules/playwright/index.js")`.
- Antes de publicar, cubra com testes:
  - regras;
  - fluxo completo do app (cadastro, planos, perfil, admin);
  - sessão em cache;
  - Testes Funcionais;
  - cadastro de pacientes.
- **Sempre** inclua uma verificação de "sem erros de JavaScript".

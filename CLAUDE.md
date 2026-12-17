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
- **LGPD:** o link de questionário do MQ abre `patients/{id}` sem login
  (`allow get: if true`). Por isso o cadastro guarda **só identificação
  simples**: nome, idade, sexo e condição. Nada de telefone, endereço ou
  evolução clínica no documento do paciente (o telefone fica em `contacts`,
  ver abaixo).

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
5. ⏳ **MQ (questionários):** conseguir o código-fonte original ou reconstruir.
   - **Banco do MQ (17/12/2026):** o `mq/app.js` original gravava em OUTRO
     projeto Firebase, `fisioq-b2c0a` (login anônimo). O branch
     `claude/mq-banco-unico` liga o MQ ao `fisioplus-cd92b`:
     - `mq/app.js` (bundle, Firebase 12.13 embutido) usa `window.__MQ_FB`
       (definido no `mq/app.html`) e NÃO faz mais login anônimo: lê a sessão
       do Fisio+ salva no aparelho (mesma apiKey e app "[DEFAULT]");
     - o MQ esconde os pacientes arquivados;
     - `fp-migrar-mq.js`: cópia única por aparelho (flag
       `fp_mq_migrado_<uid>`) dos pacientes e avaliações do profissional, do
       banco antigo para o novo, com o MESMO id. Roda no hub, nos módulos, em
       Pacientes e no MQ. O banco antigo fica intacto;
     - um link `?q=…&pid=<id>` de paciente que ainda não existe no banco novo
       abre no banco antigo (e é copiado depois).
   - ✅ **Concluído em 17/12/2026:** o admin trouxe tudo pelo painel (o banco
     antigo tinha 49 pacientes e 37 questionários; todos estão no Fisio+),
     `config/mq.migradoTudo = true`, e o dono **fechou o banco antigo**
     (`allow read, write: if false`). O app não acessa mais o `fisioq-b2c0a`.
   - **Limpeza (17/12/2026, branch `claude/limpeza`):** removidos o
     `fp-migrar-mq.js`, a cópia por aparelho, o desvio de links antigos para o
     banco antigo e o cartão do painel. O app não tem mais nenhuma referência
     ao `fisioq-b2c0a`. A permissão `migradoDoMQ` do admin saiu das regras
     junto com a dinamometria.
   - Teste: `mq.mjs` (precisa do Chromium com as flags de Local Network
     Access desligadas).
   - O `mq/app.js` é um bundle React minificado. O repositório `FisioQ` tem a
     mesma versão minificada, não o código original.
   - Hoje o MQ ainda mostra os pacientes arquivados.
6. ⏳ **Hotmart por último**: liberação automática do acesso para assinantes.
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
| `mq/app.html` + `mq/app.js` | MQ (questionários). Bundle minificado; o portão de login fica no `app.html` |
| `painel.html` | Painel admin (analytics dos cards do hub) |
| `service-worker.js` | Cache do app (`CACHE_VERSION`, **aumente a cada publicação que mude arquivos do app**); SDK do Firebase e fontes em cache permanente (`fisioplus-cdn-v1`) |

Formato do paciente (compatível com o MQ):

```
patients/{id}: { name, age (número), gender "F"|"M", condition, profId,
                 evals: [{date "dd/mm/aaaa", q, score}], createdAt (ISO),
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

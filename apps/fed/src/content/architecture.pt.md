_Este site é o argumento. Esta página é a planta — como ele é construído, e como você construiria o seu._

## Comecei o ano perdido

Um projeto que não estava indo bem, um monte de obrigações de catch-up nas ferramentas de IA, e a coisa foi degradando até o fim do ano. O **Kiro** já estava à mão fazia um tempo, e eu comecei o ano disposto a aprender a usar a ferramenta. E tem um detalhe que eu suspeito que muita gente sênior está vivendo e não diz em voz alta: **eu tinha a ferramenta de desenvolvimento agêntico na mão — e mesmo assim me sentia de fora do hype.**

Porque o problema não era a ferramenta; era onde eu ia usá-la. Naquele começo de ano, todo trabalho com IA de que eu estava perto se dividia em duas metades: a modelagem, que é forte, e o resto — systems integration, legado que não dá pra trocar, as complicações comuns de TI corporativa. É nessa segunda metade que eu passei dezoito anos, e é ela que não tem use case pronto pra você aprender — o caso tem que aparecer sozinho, no trabalho de verdade.

O caso que virou o jogo não foi este site. **No início do ano, em janeiro**, comecei a construir por fora um mecanismo de autenticação e autorização com regras de negócio densas, custom em Spring Boot e Spring Security, integrando sistemas legados. **Eu jamais teria conseguido desenvolver aquilo sem uma agentic development tool** — e não era só o prazo: eu dividia as responsabilidades de tech lead naquele projeto **ao mesmo tempo**. É essa a parte que a ferramenta comprou. Não velocidade de digitação: as duas coisas caberem na mesma semana. E nada me diverte mais que ver uma aplicação funcionando bonito — numa escala que sozinho eu não alcançava. Foi ali que eu vi uma coisa que não via fazia tempo: se o requisito é onde eu fico e o código é trabalhado por AI-DLC, projeto de software engineering pode ser mais audacioso. Não como previsão — como o que eu enxerguei naquele momento, com aquilo rodando na minha frente.

> "Computer programming is an art, because it applies accumulated knowledge to the world,
> because it requires skill and ingenuity, and especially because it produces objects of beauty."
>
> — Donald Knuth, 1974

![Letras serifadas brancas em relevo sobre uma parede clara de museu, vista de ângulo, com o nome de Donald Knuth e o ano de 1974 abaixo, à direita.](/photos/knuth-cv-museum.jpg "Cinquenta anos antes de mim, alguém já tinha nomeado a parte de que eu mais gosto — e a parede fica no museu que existe pra registrar isso.")

**As férias foram em maio, em São Francisco e no Vale, e é dali que sai o resto desta página.** Não teve lugar por onde eu passei sem alguma oferta de IA — no trem, na rua, na vitrine, no crachá de quem estava do lado. Voltei com a ideia do que fazer, e desde então toco isso em duas frentes: uma interna, no trabalho, com **Kiro**, e esta, pública, com **Claude Code**. Dois harness rodando o mesmo tipo de trabalho é o que me deixa separar o que é do modelo do que é do setup em volta dele.

Numa manhã eu peguei o Caltrain para sul — 8h57, próxima parada Palo Alto. O vagão era laptop aberto de ponta a ponta, loop rodando, gente trocando ideia em voz alta a caminho do trabalho. Não era evento, não era comunidade, não era nada combinado. O que eu concluí dali, e não o que eu vi: um monte de gente fazendo o mesmo tipo de trabalho, no mesmo lugar, na mesma hora — perto o suficiente para ouvir sem pedir e para responder sem marcar. Eu estive dentro disso por uma semana, em maio. No resto do ano, não estou.

![Montagem de três fotos da mesma semana: à esquerda, eu e minha companheira numa calçada de pedra ao lado de uma fileira de bicicletas vermelhas, amarelas e verde-água, com árvores e céu limpo atrás; no alto à direita, o painel de bordo de um vagão do Caltrain, com "Southbound · 510 EXPRESS · 8:57a" e, abaixo, "NEXT STOP Palo Alto"; embaixo à direita, uma vitrine de museu com um iPhone de 2007 desmontado atrás de acrílico, suas peças etiquetadas — câmera, sensor de luz, microfone, alto-falante, SIM, vibracall — sob a legenda "iPhone · INTRODUCED IN JUN 2007".](/photos/may-week-montage.jpg "Uma semana, em maio: o visitor center do Google em Mountain View, o Caltrain para sul das 8h57, a vitrine do Computer History Museum. Um trem, uma manhã, nenhuma medição. Não é dado; é o que eu vi.")

Fora daquela semana o vagão não existe, e é ele que a frente pública substitui — tem uma razão para ela existir em vez de um caderno. Há opções de configuração demais — qual harness, quais hooks, que persona, que gate, qual modelo — e ninguém tem sessões suficientes para testar todas sozinho. **Trocar a experiência de cada um usando IA é o que vai acelerar esse aprendizado**, e por isso o que está aqui é o setup inteiro, não só a conclusão a que ele chegou.

## O que o requisito exigia, e a arquitetura que ele justificou

O requisito desta frente pública é curto: **publicar conteúdo, em dois idiomas, com a construção inteira em aberto.** É ele que decide a arquitetura, a conta, e o resto desta página.

E ela **não foi construída enxuta**. Foi construída inteira e depois cortada: havia uma plataforma com backend — BFF em Lambda, DynamoDB, Cognito, SES —, um Lambda@Edge renderizando imagens OG a cada requisição, um serviço de unfurl de links, GitFlow com staging e produção, e um PWA offline-first. Um banco sem nada para guardar. Auth sem ninguém para autenticar. Um staging para um site cujo revert é um merge. Cada uma era defensável quando foi decidida, e nenhuma sobreviveu à pergunta *"para que isso serve, aqui"* — e cada reversão está registrada dentro da decisão que a substituiu: a plataforma com backend e o PWA na [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md#what-this-replaced), o renderizador de OG na borda e o unfurl de links na [seção dela sobre o build](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md#what-this-replaced-the-edge-og-renderer-and-the-link-unfurl), o GitFlow na [ADR-0003](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0003-trunk-based-single-environment.md#what-this-replaced).

**O corte não é o assunto desta página; ele é a consequência.** O que sobrou são três coisas — um site estático, um plugin de dev-loop e um runtime de agente — e elas não são camadas de um mesmo sistema: **cada uma existe sem as outras duas.** O site roda sem o plugin. O plugin instala em qualquer repositório. O runtime não é meu. O plugin é o [phw](https://github.com/tedeuxx/phw), a minha personal harness workstation: uma base versionada que define como os agentes de IA trabalham, o que podem fazer sozinhos e o que os barra. O que fica no meio é a única coisa que nenhuma das três entrega sozinha — e é ali que mora o jeito como eu construo isto, que é o jeito como eu quero ser contratado pra construir: desenvolvimento AI-native com o rigor de SDLC que a maior parte do trabalho com IA dispensa, num loop construído sobre **Context & Harness Engineering**, com AI-DLC rodando dentro dele.

```venn
accTitle: Os três pilares, e o que fica na interseção
accDescr: Três círculos do mesmo tamanho, sobrepostos, com uma interseção comum no centro. O primeiro círculo é a solução, o repositório tadeumendonca-io, e dentro dele estão a SPA em React com Vite e TypeScript, o Terraform que provisiona CloudFront e S3, o pipeline com os gates e o deploy, e o conteúdo em markdown no próprio repositório. O segundo é a customização do harness, o repositório phw, e dentro dele estão as personas no diretório agents, os hooks registrados em hooks.json, a biblioteca de skills no diretório skills, os comandos que uma pessoa digita, que são dez dessas mesmas skills, e os ADRs de metodologia. O terceiro é o runtime do harness, o Claude Code, e dentro dele estão o orquestrador e os subagentes, os eventos de hook que ele dispara, dos quais o phw usa quatro — SessionStart, SubagentStart, UserPromptSubmit e PreToolUse —, a política de permissões e as ferramentas com o MCP. No centro, onde os três se sobrepõem, está escrito Context & Harness Engineering. A afirmação do desenho é essa: nenhum dos três círculos sozinho é a disciplina, ela é o que existe onde os três se encontram.
centre: Context & Harness | Engineering
pillar: A solução | tadeumendonca-io
- SPA React · Vite · TS
- Terraform: CloudFront, S3
- Pipeline: gates, deploy
- Markdown no repositório
pillar: A customização | phw
- Personas em agents/
- Hooks em hooks.json
- A biblioteca de skills
- Comandos que você digita
- ADRs de metodologia
pillar: O runtime | Claude Code
- Orquestrador, subagentes
- Os eventos de hook
- Política de permissões
- Ferramentas e MCP
```

O que fica na interseção é o trabalho de verdade: decidir o que o harness **barra**, o que ele **aconselha** e o que ele só **documenta** — e depois provar que o inventário disso continua verdadeiro.

**O lançamento mostrou o resultado. A vitrine mostra a máquina.**

## Pilar 1 · a solução

Uma SPA totalmente estática — React + Vite + TypeScript — servida a partir de **S3 atrás do CloudFront**, com duas pequenas CloudFront Functions, uma reescrevendo URLs limpas e outra gravando uma dica de idioma. Sem servidor, sem banco, sem auth. O conteúdo é markdown no próprio repositório, e cada rota publicada é **prerenderizada** no build, nos dois idiomas — um artigo pode ficar retido antes de ser publicado, e um retido é compilado no bundle sem nunca ser prerenderizado.

*(→ [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md) totalmente estático / sem backend · [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md) S3 + CloudFront)*

De ponta a ponta, com os bastidores junto — e **o que interessa nesse desenho é o que não está nele**:

```mermaid
flowchart LR
  accTitle: As raias e os tiers — o que o leitor encontra, e o que mantém isso de pé
  accDescr: Uma grade que se lê da esquerda para a direita, com quatro colunas — público, dispositivos, frontend e infra cloud — e três raias empilhadas dentro delas. A raia de cima é a audiência, o que o leitor encontra no site: o público chega por um link, o dispositivo pede uma URL, e o que volta é HTML pré-renderizado nos dois idiomas, com a SPA React assumindo depois e nenhum terceiro carregado antes de o leitor autorizar — GA4 só com consentimento, YouTube só no clique. Essa página vem inteira da coluna de infra cloud: Route 53, ACM, CloudFront com as suas duas funções, a de reescrita da URL e a da dica de idioma, e um bucket S3 privado que só responde àquela distribuição. Entre o frontend e a infra não existe coluna de backend, e essa ausência é a afirmação do desenho: não há tier de aplicação, porque o requisito nunca pediu um, e o que é meu e roda quando chega uma requisição são, no máximo, essas duas funções pequenas na borda, e nenhuma delas renderiza nada. As duas raias de baixo são os bastidores, o que ninguém vê e que mantém a operação de pé. A raia de produção: eu abro a Issue e ratifico o irreversível; o GitHub é o console, de qualquer dispositivo, e uma menção a claude dispara o agente dentro do CI sem nenhuma máquina minha ligada; o repositório e o build carregam os gates de CI que toda merge request roda, e produzem os dois idiomas e o PDF do CV, enquanto as personas e a deny list que recusa os comandos irreversíveis vêm do phw; o Terraform aplica a infraestrutura só pelo pipeline, com estado no Terraform Cloud. A raia de operação é a mais fina, e é fina por constatação e não por desenho: o que eu meço é GA4 depois do consentimento, então quem recusa não entra na conta; nada observa o dispositivo do leitor, sem RUM, sem log de acesso e sem monitor de disponibilidade; depois de cada deploy um smoke roda contra o apex vivo e confere que cada função publicada é a deste repositório; e sobre a conta inteira há um orçamento que avisa por e-mail, que é o único vigia contínuo que existe.
  subgraph T1["PÚBLICO"]
    A1["AUDIÊNCIA<br/>leitores, recrutadores<br/>quem chegou por um link"]
    B1["BASTIDORES · produção<br/>eu — abro a Issue<br/>e ratifico o irreversível"]
    C1["BASTIDORES · operação<br/>o que eu meço:<br/>GA4 só depois do consentimento<br/>quem recusa não é medido"]
  end
  subgraph T2["DISPOSITIVOS"]
    A2["navegador, celular<br/>e os scrapers de LinkedIn e X<br/>pedindo a mesma URL"]
    B2["GitHub, de qualquer dispositivo<br/>Issue, comentário, PR<br/>uma menção a claude roda o agente no CI"]
    C2["nada observa o dispositivo<br/>sem RUM, sem log de acesso<br/>sem monitor de disponibilidade"]
  end
  subgraph T3["FRONTEND"]
    A3["HTML pré-renderizado nos dois idiomas<br/>a SPA React assume depois<br/>terceiro nenhum<br/>antes de o leitor autorizar"]
    B3["o repositório e o build<br/>os gates de CI em toda merge request<br/>a deny list do phw no irreversível<br/>os dois idiomas e o PDF do CV"]
    C3["depois de cada deploy<br/>smoke contra o apex vivo<br/>e as funções no ar conferidas contra este repo"]
  end
  subgraph T4["INFRA CLOUD"]
    A4["Route 53 · ACM<br/>CloudFront com as funções<br/>de reescrita e de dica de idioma<br/>S3 privado, só por OAC"]
    B4["Terraform só pelo pipeline<br/>plan no PR, apply no merge, via OIDC<br/>estado no Terraform Cloud"]
    C4["sobre a conta inteira<br/>um orçamento avisa por e-mail<br/>o único vigia contínuo"]
  end
  A1 -- "abre um link" --> A2
  A2 -- "pede uma URL" --> A3
  A3 -- "vem inteira daqui —<br/>e entre as duas<br/>não há backend nenhum" --> A4
  B1 -- "abre o trabalho" --> B2
  B2 -- "dispara o loop de agentes" --> B3
  B3 -- "publica na origem" --> B4
  C1 ~~~ C2
  C2 ~~~ C3
  C3 ~~~ C4
  linkStyle 2 stroke-dasharray:6 4
```

**A ausência é deliberada, não uma lacuna.** Um desenho desses, para um sistema assim, costuma ter uma coluna de aplicação, um banco e integrações internas entre o frontend e a infra; aqui não há coluna nenhuma ali, e o que o leitor pede vem inteiro de um bucket. São dois os terceiros em tempo de execução: o YouTube, só quando você clica num vídeo, e a analytics, só se você aceitar. O que ela envia, evento a evento, e o que cada evento prova e não prova estão numa página própria: [Analytics: o esquema de eventos](/analytics). E "sem backend" levanta uma pergunta antes das outras — como um crawler enxerga isto —, cuja resposta é que nada precisa ser **renderizado** para ele enxergar: o que ele pede vem como HTML completo, com as tags OG dentro, direto de um arquivo estático. Sem SSR, sem renderização na borda — duas funções pequenas rodam na borda. Uma reescreve, na ida, a URL de cada requisição de página. A outra acrescenta na volta um cookie com uma dica de idioma, que diz se o país de onde a conexão parece vir fala português. Ela só faz isso onde há um arquivo para servir: o domínio puro, as páginas sob `/en` e `/pt`, e o endereço de cada artigo sem idioma, escrito em inglês. Um endereço sem arquivo, como `/me`, volta como a página inicial, sem o cookie. A borda faz só isso: nunca roteia, nunca redireciona e nunca renderiza, e o idioma continua sendo escolhido no navegador; a dica só conta num endereço que não nomeia idioma, a menos que você já tenha escolhido um idioma, e sem escolha nem dica quem decide é o idioma do navegador. Só o carregamento de uma página inteira renova o cookie, não a navegação dentro do site.

O limite viaja junto com a afirmação, porque é a parte que um leitor consegue derrubar: **uma URL que não existe responde 200, não 404 — e o que volta é a landing page**, com as tags OG da própria landing, sob um endereço que nunca existiu. O CloudFront mapeia `403` e `404` para `/index.html`, que é o que deixa uma SPA funcionar em rotas profundas e é uma troca real, não um detalhe. Já mordeu aqui uma vez: um desvio de caminho jogou as imagens de OG por artigo nesse mesmo fallback, e cada uma respondeu `200 text/html` a todo scraper que a pediu.

A única lógica que roda entre um leitor e um arquivo está nessas duas funções: a de reescrita, [dez linhas executáveis](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/cloudfront-functions/spa-rewrite.js), e [a da dica](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/cloudfront-functions/locale-hint.js), cada uma com testes unitários próprios ([reescrita](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/scripts/spa-rewrite.test.mjs), [dica](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/scripts/locale-hint.test.mjs)) e uma [verificação pós-deploy](https://github.com/tedeuxx/tadeumendonca-io/blob/main/.github/workflows/deploy.yml) de que cada função no ar continua sendo a deste repositório. E o bucket **não é público em nenhum sentido**: só responde a `s3:GetObject` vindo desta distribuição.

*(→ [ADR-0002](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0002-fully-static-spa-no-backend.md), seção *Content and OG resolved at build time*: render no build, sem SSR · [ADR-0005](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0005-og-coverage-every-public-url.md) toda URL OG-completa, e sua seção *Consent-gated GA4 analytics*: analytics dependente de consentimento · [ADR-0036](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0036-per-locale-urls-prerender-hreflang.md) a borda expõe uma dica de idioma, nunca decide o idioma · [`iac/frontend.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/frontend.tf) a distribuição e as policies)*

### R$ 34,31 por mês

Esse número mede o que este site **acrescentou**, não aquilo de que ele **depende**, e mede aquilo **em que** ele roda, não aquilo com que eu o **construo**. Dizer "custo quase zero" é a coisa mais fácil desta página, e a mais fácil de ninguém conferir — então segue a conta, com as linhas de hospedagem lidas do custo diário da conta no **fim de julho de 2026** e o registro lido da tabela do registrador. Nenhuma estimada. A fatura da AWS é em dólar, e o câmbio usado aqui é **R$ 5,222/USD**, o fechamento de **14 de agosto de 2026** — fixo no texto, não buscado a cada build, para que o número publicado só mude quando alguém decidir mudá-lo. É com ele que você desfaz qualquer linha abaixo de volta ao valor da fatura:

- **O domínio** — R$ 370,76/ano pelo `.io`, uma cobrança anual que cai num mês só. **R$ 30,91/mês** amortizado. Escolhi o `.io` por branding, não por custo: é a razão honesta, e a única linha daqui que você pode recusar.
- **Route 53** — R$ 2,61/mês, fixo. A hosted zone, com ou sem visitante.
- **S3** — cerca de R$ 0,78/mês, e são *escritas* de deploy, não leituras.
- **CloudFront** — na prática R$ 0,00 com esse volume: o tráfego deste site não chega a arranhar o piso do serviço.

Some as linhas e você chega a R$ 34,30, um centavo abaixo do título. Cada linha é arredondada por conta própria, e o total lá em cima é a conversão dos **USD 6,57** — que não são uma fatura só: USD 0,65 saem do custo diário da AWS e USD 5,92 são o `.io` amortizado, da tabela do registrador. Os dois nascem em dólar, e o real desta seção inteira é derivado deles.

Fora da AWS o critério é o mesmo. GitHub Team e Claude Max são pagos e ficam **fora** do total — a assinatura do GitHub Team é anterior ao site, embora a carga de CI em cima dela seja inteiramente dele; GitHub Actions e SonarCloud são zero **porque os repositórios são públicos** — propriedade dos repositórios, não do plano — e Terraform Cloud é zero **porque a infraestrutura é pequena**. E o **iCloud+** é a linha que mostra o critério sendo aplicado em vez de anunciado: ele é anterior ao site, mas carrega o e-mail com domínio próprio no apex e o [`iac/email.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/email.tf) provisiona os registros MX, DKIM e SPF dele — então não é adjacente a esta infraestrutura, está dentro dela. *(→ [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md), seção _Custom-domain email_)*

Fora do total ficam também todas as minhas horas: **R$ 34,31 por mês é o que custa manter isto no ar, não o que custou construir.** Em pessoas, custou uma — fins de semana, em paralelo com consultoria. E a mesma leitura mostrou cerca de **R$ 66,84 por mês** que o site não estava usando: web ACLs de WAF e IPv4 públicos ociosos, esquecidos quando o backend foi aposentado. Descobri lendo a fatura, o que é tarde — **infraestrutura que você para de usar não para de cobrar** —, e quem vigia agora é um orçamento em [`iac/budget.tf`](https://github.com/tedeuxx/tadeumendonca-io/blob/main/iac/budget.tf) deliberadamente **não** escopado às tags deste projeto: se fosse, só enxergaria gasto que este repo criou, e este era justamente do tipo que ele não criou.

## Pilar 2 · a customização

A parte interessante não é a stack — é como ela é construída: **agent-led verification, human-residual**. O agente prova o "pronto" com gates mecânicos e evidência real (lint, tipos, testes ≥85%, build verde, SonarCloud, E2E funcional, um revisor de contexto fresco); o humano fica com as decisões irreversíveis e arquiteturais. É uma metodologia que você pode adotar, não algo sob medida só pra este site, e a maior parte dela não mora neste repositório: os agentes, as skills, os comandos e os hooks vêm do **[phw](https://github.com/tedeuxx/phw)**, a minha personal harness workstation, publicada como plugin do Claude Code. Uma sessão na nuvem carrega o plugin pela minha conta do claude.ai; na minha máquina ele está instalado; [o README diz como](https://github.com/tedeuxx/tadeumendonca-io#where-the-method-comes-from).

O que é mecânico aqui e o que não é vale separar antes dos desenhos. O phw recusa uma lista de comandos irreversíveis: pelos hooks do plugin numa sessão na nuvem, por regras nativas de deny na minha máquina. Este projeto soma as regras de deny dele, versionadas no `.claude/settings.json`. Um ruleset na `main` exige de toda mudança um pull request e três checks verdes. **Quem pode fazer merge não é mecânico**: é uma regra escrita, porque os hooks do phw não verificam qual agente está pedindo.

```mermaid
flowchart TB
  accTitle: Como o trabalho atravessa os tiers de agente — e onde eu entro
  accDescr: Um fluxo de cima para baixo em três tiers, com o dono nas duas pontas e uma caixa grande no meio que roda sem ele. No topo estou eu, a única origem de demanda: abro a Issue. O tier 1 é a admissão, e o tipo da issue decide em qual de três raias ela entra. Uma issue de produto fecha por duas lideranças que discordam por construção, product-lead e tech-lead. Uma de conteúdo fecha por product-lead sozinha, julgando se vale a pena escrever aquilo. Uma de loop, que muda a própria maquinaria, fecha por harness-engineer sozinho. As três raias terminam no mesmo rótulo ready, o artefato que diz que a descrição foi fechada; numa issue de loop, pôr esse rótulo é decisão minha, que a sessão principal executa. Do ready para baixo começa o trecho AFK, o que roda sem me perguntar. Tudo ali dentro passa pelo orquestrador, que é a sessão principal: ele aciona toda persona, e não constrói, não julga e não faz merge. Os comandos irreversíveis são recusados pela deny list do phw; o merge é segurado por uma regra. Ao lado dele fica o scrum-master, desenhado fora do caminho: todo pedido que sobe para mim passa por ele primeiro, e ele não aciona ninguém, então o que ele devolve é texto que o orquestrador executa. O tier 2 é o build. No produto e no loop quem constrói é o software-engineer. No conteúdo é um par que pertence a este repositório, e não ao phw: o content-writer redige e o content-reviewer lê o rascunho contra a mesma régua, no máximo duas rodadas, e ele não barra nada: conserta o rascunho ali mesmo. Do build sai uma merge request por story, que chega ao tier 3, um contexto que não escreveu a mudança, onde quality-assurance confere a Definition of Done e, à parte, se aquilo pode quebrar a produção. Uma mudança de loop responde por mais ali: precisa também do marcador de veredito do harness-engineer, que revisa o que o software-engineer construiu. O gate aprova, e aqui ele não faz o merge: um merge na main é o deploy, então cada um deles sai do trecho AFK e espera o meu go. A recusa tem um canal de volta só: as mudanças pedidas pelo gate e o meu no-go caem na mesma caixa de devolvido, que volta pelo orquestrador e nunca direto para quem construiu. Um canal tracejado me liga ao orquestrador para quando algo trava; ele existe o tempo todo e não fica no caminho. A afirmação do desenho é essa: entre o rótulo ready e o veredito do gate não há nenhum humano no caminho, e nada chega à produção sem passar pelo gate e por mim.
  H(["HITL · EU<br/>a única origem de demanda<br/>abro a Issue"])
  subgraph L3["TIER 1 · loop"]
    LM["harness-engineer<br/>sozinho — a maquinaria é o objeto dele"]
  end
  subgraph L1["TIER 1 · produto"]
    PL["product-lead"]
    TL["tech-lead<br/>discordam por construção"]
  end
  subgraph L2["TIER 1 · conteúdo"]
    PC["product-lead<br/>sozinha — se vale a pena escrever"]
  end
  RQ{{"O TIER 1 FECHA AQUI · o rótulo ready<br/>a descrição fechada — numa issue de loop,<br/>decisão minha, posta pela sessão principal"}}
  subgraph AFK["AFK · do ready ao veredito, nada no caminho é humano"]
    ORCH["ORQUESTRADOR ·<br/>a sessão principal<br/>aciona toda persona<br/>um comando irreversível: a deny list recusa<br/>o merge: nenhum hook recusa, uma regra segura"]
    SM["scrum-master · não aciona ninguém<br/>todo pedido que sobe para mim passa por ele<br/>o orquestrador executa o que ele devolve"]
    DEV["TIER 2 · BUILD<br/>software-engineer — produto"]
    WRT["TIER 2 · BUILD<br/>content-writer com content-reviewer — conteúdo<br/>o par deste repositório, no máximo duas rodadas"]
    LB["TIER 2 · BUILD<br/>software-engineer — loop<br/>o harness-engineer revisa, nunca constrói"]
    MR{{"MERGE REQUEST · uma por story"}}
    QA["TIER 3 · GATE<br/>— contexto fresco, sem viés de autoria<br/>quality-assurance · o único gate<br/>toda raia — a Definition of Done,<br/>e se isso quebra a produção<br/>loop — e o marcador de veredito do harness-engineer"]
    V["devolvido — um canal de volta só"]
  end
  HO(["HITL · EU<br/>todo merge aqui publica,<br/>então todo merge é meu<br/>go / no-go"])
  M{{"merge em main = o deploy"}}
  H -- "produto" --> PL
  H -- "produto" --> TL
  H -- "conteúdo" --> PC
  H -- "loop" --> LM
  PL --> RQ
  TL --> RQ
  PC --> RQ
  LM --> RQ
  RQ --> ORCH
  ORCH -- "produto" --> DEV
  ORCH -- "conteúdo" --> WRT
  ORCH -- "loop" --> LB
  DEV --> MR
  WRT --> MR
  LB --> MR
  MR -- "acionada pelo orquestrador" --> QA
  QA -- "aprovado" --> HO
  HO -- "go" --> M
  QA -- "mudanças" --> V
  HO -- "no-go" --> V
  V --> ORCH
  SM -.-> ORCH
  H <-.-> ORCH
```

Eu apareço nas duas pontas, e são trabalhos diferentes: no começo, abrindo a Issue; no fim, decidindo se aquilo sobe. Entre uma e outra não há humano nenhum no caminho. Eu sou a **única origem de demanda** — nada entra na fila por conta própria —, e quem fecha a admissão é o rótulo `ready`, o artefato que diz que a descrição foi fechada. **Nenhuma raia passa por fora do gate, nem a que muda o próprio loop**: uma mudança na maquinaria chega na mesma caixa e responde por mais ali, porque o `harness-engineer` precisa ter deixado o marcador de veredito dele antes.

A ponta final é minha por um motivo simples: este site tem um ambiente só, então merge é deploy, e a regra do phw é que um merge que publica em produção espera o dono. No repositório do próprio phw, onde um merge não publica site nenhum, o mesmo gate faz o merge do que ele aprova. O que isso custa aqui é o meu tempo em cada mudança. O que compra é que o julgamento de um agente sobre o trabalho de outro nunca é a última coisa entre uma mudança e o leitor.

*(→ [ADR-0003](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0003-trunk-based-single-environment.md) trunk-based, ambiente único, e sua seção *CI gates on the pull request*: os gates de CI)*

### Do que o harness é feito

```mermaid
flowchart LR
  accTitle: Do que o harness é feito
  accDescr: A afirmação vem primeiro, porque é pra ela que a grade existe. A grade é o phw como publicado. De tudo que o plugin entrega, exatamente um tipo consegue recusar: só os hooks RECUSAM, e só em dois dos quatro eventos em que eles se registram. As personas ACONSELHAM, e as skills e os comandos só DOCUMENTAM. Quatro tipos contra três classes de força dão doze células; cinco têm conteúdo e sete estão vazias, e as sete vazias são o argumento. Agora o inventário de onde a afirmação é lida. As raias são os 7 registros de hook no hooks.json, as 6 personas do diretório agents, as 35 skills do diretório skills e os 10 comandos, que não são um quarto diretório: são dez dessas mesmas skills, as que uma pessoa pode digitar. Na coluna que nega há uma célula só, com 3 registros em dois eventos de formatos diferentes: o guard, em toda ferramenta, e o push, no Bash, os dois no PreToolUse, recusam uma chamada de ferramenta antes de ela rodar; o prompt, no UserPromptSubmit, recusa o próprio prompt, antes de o turno começar. Persona, skill e comando não têm célula nenhuma ali. Na coluna do meio também há uma só: as 6 personas — harness-engineer, product-lead, quality-assurance, scrum-master, software-engineer e tech-lead — que ACONSELHAM, e isso é uma afirmação sobre o julgamento delas, não sobre a cadeira, porque uma lente que ninguém aciona falha em silêncio. A terceira coluna, a dos componentes que só DOCUMENTAM, tem três células: as 35 skills, que é o que o modelo aciona; os 10 comandos, que é o que uma pessoa digita; e os outros 4 registros de hook, 3 no SessionStart e 1 no SubagentStart, que põem as regras de trabalho na frente da sessão e de cada subagente e dizem se as proteções estão rodando por inteiro.
  subgraph LANE["tipo · o que o phw entrega"]
    direction TB
    LH["hooks · 7<br/>hooks/hooks.json"]
    LP["personas · 6<br/>agents/"]
    LS["skills · 35<br/>skills/"]
    LC["comandos · 10<br/>dez dessas 35 skills"]
    LH ~~~ LP ~~~ LS ~~~ LC
  end
  subgraph COLD["NEGA"]
    direction TB
    HKD["3 hooks · dois eventos, dois formatos<br/>2 hooks · PreToolUse — recusam uma chamada<br/>toda ferramenta · guard<br/>matcher Bash · push<br/>1 hook · UserPromptSubmit — recusa o prompt<br/>prompt"]
    PSD["— nenhuma persona"]
    SKD["— nenhuma skill"]
    CMD["— nenhum comando"]
    HKD ~~~ PSD ~~~ SKD ~~~ CMD
  end
  subgraph COLA["ACONSELHA"]
    direction TB
    HKA["— nenhum hook"]
    PS["6 personas · agents/<br/>harness-engineer<br/>product-lead<br/>quality-assurance<br/>scrum-master<br/>software-engineer<br/>tech-lead"]
    SKA["— nenhuma skill"]
    CMA["— nenhum comando"]
    HKA ~~~ PS ~~~ SKA ~~~ CMA
  end
  subgraph COLO["DOCUMENTA"]
    direction TB
    HKR["4 hooks · nenhum deles recusa<br/>3 hooks · SessionStart<br/>brief-1 · brief-2 · where<br/>1 hook · SubagentStart<br/>brief-subagent"]
    PSO["— nenhuma persona"]
    SK["35 skills · skills/<br/>o que o modelo aciona"]
    CM["10 comandos · também em skills/<br/>o que você digita<br/>autonomy · backlog-grooming · blueprint<br/>handoff · need-me · new-issue · new-prd<br/>prd-to-issues · welcome · what-else"]
    HKR ~~~ PSO ~~~ SK ~~~ CM
  end
  LANE ~~~ COLD ~~~ COLA ~~~ COLO
  classDef mechanism stroke:#FF5A00,stroke-width:3px
  classDef convention stroke-dasharray:6 4
  %% `vazia` nunca pode usar #FF5A00 nem stroke-dasharray: o teste conta exatamente uma caixa na cor de
  %% destaque (o mecanismo) e exatamente uma tracejada (a convenção) no SVG compilado, e qualquer um dos
  %% dois aqui faria sete células vazias afirmarem uma força que elas não têm. E tem de ficar dentro das
  %% três cores do ADR-0008 — o primeiro rascunho apagava essas células com #555555/#888888 e o gate de
  %% paleta pegou isso nas duas edições. Aqui uma célula recua por opacidade; um quarto cinza não existe.
  classDef vazia fill:none,stroke:#F5F4EF,color:#F5F4EF,opacity:0.45
  class HKD mechanism
  class PS convention
  class PSD,SKD,CMD,HKA,SKA,CMA,PSO vazia
```

**De tudo que o phw entrega como plugin, exatamente um tipo consegue te barrar**, e essa é a versão honesta do convite a adotar: três dos sete [registros no `hooks.json`](https://github.com/tedeuxx/phw/blob/main/plugins/phw/hooks/hooks.json) recusam *antes* do ato, e o ato não acontece. E eles fazem isso em **dois formatos diferentes**. O `guard` e o `push` estão no `PreToolUse` e recusam uma **chamada de ferramenta**: o `guard` recusa o que está na deny list, como um push forçado, `sudo`, um `rm -rf` ou a leitura de um arquivo `.env`, e o `push` barra um push ou um pull request que levaria uma credencial ou um dado pessoal de formato fixo. O `prompt` está no `UserPromptSubmit` e recusa o **prompt**, quando ele carrega uma credencial. Os outros quatro só reportam: três põem as regras de trabalho na frente da sessão e de cada subagente, e o `where` diz se as checagens estão rodando por inteiro, porque sem o Node.js o `guard` cai para uma lista reduzida, e o `push` e o `prompt` não verificam nada.

**E os limites fazem parte do inventário.** O `guard` reconhece um comando pelo texto e não sabe qual agente está pedindo, então a regra de que só o gate faz merge continua sendo só uma regra. As personas **aconselham**: nada verifica o julgamento delas, e uma lente que ninguém aciona falha em silêncio.

**O inventário desse desenho é conferível, e essa garantia é de outra natureza.** O desenho é escrito à mão. Um teste compara o desenho, nó a nó e contagem a contagem, com um [manifesto versionado](https://github.com/tedeuxx/tadeumendonca-io/blob/main/apps/fed/src/content/generated/harness.json), nas duas edições, até em quais das doze células estão vazias. Depois um [job de CI](https://github.com/tedeuxx/tadeumendonca-io/blob/main/.github/workflows/app.yml) compara esse manifesto com a árvore viva do phw. As duas pernas não valem o mesmo. A primeira fica vermelha na hora. A segunda **não tem gatilho próprio**: o que torna o manifesto falso é uma release no outro repositório, e nenhum filtro de path daqui enxerga isso, então a comparação espera o próximo pull request daqui que abrir uma das entradas dela. E a classe de cada componente sai do formato dele, o evento em que um hook está registrado, e não de uma leitura do que o script faz.

**E é por isso que eu chamo isto de uma coisa, e não de outra.** **AI-DLC** não é meu — é o nome que a AWS deu a um ciclo de entrega cujas etapas são executadas e verificadas por agentes; eu adoto, não inventei, e ele roda *dentro* disto, não ao lado. **Context & Harness Engineering** é a afirmação que eu faço, e as duas palavras são duas coisas diferentes de construir. O **contexto** é o que um agente lê antes de agir: as skills, os registros, os briefs que dizem a ele o que já foi decidido, para que ele não decida de novo e diferente. O **harness** é o que fica entre ele e o ato: os gates, as personas que leem o que ele produziu, e a deny list que recusa um comando. Nenhuma das metades é a disciplina sozinha — contexto sem nada que o sustente é conselho, e harness sem nada para ler é um muro — e construir, versionar e provar as *duas* é o trabalho. Dizer que adotou uma metodologia não custa nada. Essa aqui é paga no parágrafo acima: um build que quebra quando o inventário deixa de ser verdade, na hora em uma perna e com atraso na outra.

*(→ [ADR-0043](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0043-harness-inventory-derived-from-plugin-repo.md) o inventário ancorado no plugin)*

**[Seis personas](https://github.com/tedeuxx/phw/tree/main/plugins/phw/agents), contra quem cada uma argumenta — e o que cada uma carrega ao ser acionada.** A última coluna é o preload do brief: a skill que entra na sessão da persona antes de ela ler a primeira linha da tarefa.

| quem | o que é dele | contra quem argumenta | o que carrega ao ser acionada |
|---|---|---|---|
| `product-lead` | o leitor, o valor e a ordem: diz o que vem a seguir, fecha a descrição de uma Issue de `content` sozinha e a de uma de `product` com o `tech-lead`, e revisa o que uma mudança publica | o `tech-lead`; e uma afirmação publicada que ela mostra ser falsa volta para quem escreveu e **segura o merge** até o conserto — por uma regra, não por um hook. Todo o resto que ela diz é conselho | `shell` |
| `tech-lead` | arquitetura, medição, sequenciamento — e é ele que escreve os registros de decisão de produto e de sistema; os do loop são do `harness-engineer` | o `product-lead`, de propósito: produto-e-mercado e sistema são otimizações genuinamente diferentes | `shell` |
| `software-engineer` | a fatia inteira — aplicação, infraestrutura, pipeline, e os testes escritos junto; e constrói também as mudanças no harness | ninguém. Ele constrói, e é pra ele que o gate está apontado | `shell` |
| `quality-assurance` | a entrega contra a Definition of Done, e, à parte, se a mudança pode quebrar a produção | o `software-engineer`, nos dois eixos numa passada só. Uma regra faz dele o único gate, e a única persona que pode fazer merge; aqui, onde merge publica, ele aprova e deixa o merge comigo | `quality-gate` |
| `harness-engineer` | a maquinaria em si: hooks, permissões, briefs, skills — fecha a descrição de uma Issue de `loop`, revisa a mudança e escreve os registros de decisão sobre o loop, e nunca constrói | **eu** — o contraponto dele não é outra persona, é a única cadeira deste loop que não tinha com quem discutir | `shell` |
| `scrum-master` | que a sprint termine e os ritos aconteçam, e que o que sobe para mim chegue preparado: todo pedido passa por ele primeiro | o que estiver travando o trabalho — mas ele não aciona nem faz merge: devolve texto, e a sessão principal executa | `escalation` |

Essa última coluna é curta de propósito. **Das 35 skills, só 3 são pré-carregadas por alguém**: a `shell`, a disciplina de arquivo e comando, por quatro das seis; a `quality-gate`, por quem julga; a `escalation`, por quem todo pedido passa antes de chegar a mim. Cada brief nomeia as outras por tarefa, e a persona carrega uma quando chega no passo que precisa dela. Isso mantém o contexto pequeno, e tem um preço: uma skill que ninguém lembra de carregar é uma regra que ninguém aplicou. Os briefs mandam parar quando uma skill não carrega; nada pega a que foi esquecida.

A raia de `content` tem mais duas, e elas são deste repositório, não do phw: [`content-writer` e `content-reviewer`](https://github.com/tedeuxx/tadeumendonca-io/tree/main/.claude/agents). A primeira redige na minha voz, a partir de uma experiência que eu já tenho. A segunda lê o rascunho contra a mesma régua e conserta, por dois motivos só: uma cláusula dessa régua que ela consegue citar, ou uma afirmação falsa contra a fonte.

**Metade desta tabela é conferida, e a outra metade sou eu que mantenho verdadeira.** Quem está nela e o que cada uma pré-carrega são comparados com o manifesto, nas duas edições, e o manifesto com a árvore viva do phw. O que uma linha diz que a persona *faz* não é comparado com nada: se um papel mudar de mãos lá, nenhum build daqui percebe.

**Uma linha corre por baixo de tudo isso, e ela é sobre consentimento, não sobre ferramenta.** Tudo o que está no desenho acima é **versionado** — hooks, personas, skills, comandos — no repositório do phw, e isso é deliberado: é o que faz o *trabalho* ser reproduzível, de modo que quem o instala receba o piso em si, e não uma descrição dele. Este repositório versiona só a camada dele, em `.claude/`: as regras de deny do projeto, as skills próprias e os dois agentes de conteúdo. Um fork herda essa camada, e ganha a outra instalando o phw. O que **não** é versionado, e não vai ser, é a configuração que faz o *operador* ser alcançável. Toda sessão que eu rodo na minha máquina tem Remote Control ligado desde o primeiro segundo — `remoteControlAtStartup`, que abre uma ponte para eu acompanhar a sessão local viva e aprovar as chamadas de ferramenta dela do meu celular. Não é o sandbox na nuvem que o Claude Code também oferece, e os dois não se substituem: dentro de uma sessão na nuvem o Remote Control se declara indisponível, porque ali não existe a sessão local que ele existe para alcançar. Essa chave mora em `~/.claude/settings.json`, na minha máquina, no único arquivo que este repositório não consegue publicar.

**Essa assimetria parece um buraco no harness, e a ferramenta já tinha resolvido a discussão — eu é que nunca tinha lido.** Então eu li: não o nome da chave, que não é especificação, mas o binário publicado. **Configuração com escopo de repositório não consegue ligar o Remote Control.** Comite `"remoteControlAtStartup": true` no `.claude/settings.json` de um projeto e a CLI ignora e diz por quê — *"repo-scoped settings cannot enable Remote Control; set it at user scope"*. A única coisa que um repositório **consegue** fazer com essa chave é colocá-la em `false`, e essa direção é respeitada na hora, à frente do que prefira a pessoa que está rodando a sessão. Ligar é decisão de uma pessoa; desligar é decisão de um projeto; e só a segunda viaja através de um clone.

O que é a mão certa para um repositório cuja premissa inteira é ser forkado. Comitar o `true` teria entregado uma capacidade de sessão a todo mundo que clonasse isto e à CI, sem que nenhum deles escolhesse — e, pelo parágrafo acima, nem sequer teria funcionado: uma linha que não faz nada parecendo que faz é exatamente o defeito que esta página não para de nomear. Então o passo de configuração está [no README](https://github.com/tedeuxx/tadeumendonca-io#remote-control-and-why-it-is-not-committed), com os dois métodos e o que cada um custa. Esta página guarda a linha, não as instruções.

## Pilar 3 · o runtime

O orquestrador é a parte do harness que você **não consegue instalar**. Ele não está em nada do inventário acima — nem na grade de componentes, nem no manifesto, embora o fluxo dos tiers o desenhe bem no meio do trecho AFK — e é a sessão principal: o contexto que lê uma Issue, decide qual persona acionar e pesa o que volta. O **ator** não é componente do phw, a **política** dele é — um brief no começo da sessão e as skills que ele carrega — e o que você põe é o contexto que roda aquilo. É também a parte *contra* a qual as fronteiras acima foram desenhadas: a coluna do meio não consegue afirmar nada além de que uma persona **aconselha**, e o motivo de não conseguir é que nada obriga um acionamento — o que nomeia o modo de falha sem nomear quem aciona. Quem aciona é ele, e uma lente que ele esquece é uma lente que ninguém rodou.

**E o contexto dele acaba.** É isso que um subagente compra: ele lê, roda, erra e refaz **dentro da sessão dele**, e o que chega ao orquestrador é a conclusão. Uma tarefa custa ao orquestrador **o veredito, não a execução**, e por isso a única alavanca real deste harness é o tamanho do veredito, girada escrevendo as instruções de cada persona. Medi uma vez, na sessão deste repositório, em 7–8 de agosto de 2026, lendo as transcrições: o que ficou dentro dos subagentes foi mais de uma ordem de grandeza maior do que o que voltou. E a economia tem teto — mesmo assim, os vereditos que voltaram foram uma fatia grande de tudo que o orquestrador consumiu vindo de uma ferramenta. Não é fuga: aquela sessão compactou duas vezes de qualquer jeito. **O número não é publicado porque a fonte é uma transcrição de sessão privada, que gate nenhum alcança.**

**E o chão embaixo dele se mexe.** Esta é a parte que o resto desta página não tem: o site eu controlo, o plugin eu controlo, o runtime não. Quem o produz publica mudança o tempo todo, e cada modelo novo muda qual configuração ainda faz sentido — não porque a configuração tenha ficado errada, mas porque ela estava compensando uma fraqueza que sumiu.

Não é dedução minha. Quando o Opus 5 saiu, o time do Claude Code **apagou mais de 80% do próprio system prompt** — o do produto deles, não a configuração pessoal de alguém — e o modelo ficou **melhor** sem o andaime. E não como evento único: a cada upgrade grande de modelo é menos andaime necessário, então se apaga regra e se recoloca só onde o modelo ainda erra. Isso é um ciclo, não uma faxina.

A tese que vem junto é a que me interessa, e ela é dura: modelos de fronteira estão sendo **limitados** por produtos construídos para os modelos fracos de ontem, e a vantagem fica com quem põe esforço de engenharia em **verificação, e não em instrução**. É a pessoa que construiu a ferramenta dizendo isso — e o nome que eu dou a esse movimento, **agent-led verification**, é meu, não dele. Não estou citando isso de enfeite: é corroboração independente de uma escolha que eu já tinha feito, vinda de quem tem o dado que eu não tenho.

E é por isso que este loop é feito de hooks e de gates, e não de um prompt gigante explicando ao agente como se comportar. Duas partes dele são mecânicas: a deny list, que recusa antes do ato, e a verificação — o CI, os testes e a checagem de harness-drift. O gate de contexto fresco também confere o resultado, mas o que o faz rodar é uma regra escrita. Instrução envelhece a cada modelo novo, e envelhece calada. Um gate, não: ele confere o resultado, e o resultado é a mesma coisa antes e depois do upgrade. Se o argumento acima estiver certo, a parte do meu harness que vai sobreviver é a que verifica — e a que manda é a que eu vou apagar.

Boris Cherny, que construiu o Claude Code, no canal do Y Combinator:

https://www.youtube.com/watch?v=qyPCVqFUyDo

## Quanto custa rodar o harness

Os R$ 34,31 acima são o que o site consome para rodar. O harness que o constrói roda em assinaturas pagas de IA, e esta seção as reporta como um livro-caixa mensal que mantém três coisas separadas: o que foi **pago** no período, quanta atividade do harness foi **observada**, e quanto dessa despesa fixa foi **alocado** a trabalho público. É o livro-caixa de uma assinatura, não uma tabela de preços: dividir a fatura por uma contagem de tokens dá uma taxa contábil dentro deste conjunto de dados, não o que um fornecedor cobra, e não prova de que uma franquia foi consumida.

A cobertura vem primeiro, porque é ela que decide quanto o resto consegue dizer. O consumo é lido dos eventos de worklog publicados em issues públicas dos dois repositórios públicos, e de nada mais; o gasto é o que eu atesto, por fornecedor, num comentário público para o qual a seção aponta, e enquanto esse comentário não existe o gasto aparece como pendente. O que não foi medido diz isso em palavras e nunca aparece como zero, e um eixo que ainda não tem instrumento é listado pelo nome e marcado como tal. Um período é uma linha de base, então nada neste livro-caixa pode se mover ainda.

```delivery-economics
```

*(→ [ADR-0055](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0055-delivery-economics-published-as-a-reconciled-monthly-ledger.md) o método, a fronteira de privacidade e as leituras que ele recusa)*

## O registro de decisões É a documentação

O argumento clássico para ADRs é o humano do futuro: registre por que a decisão foi tomada, para que daqui a dois anos alguém não a desfaça sem saber o que estava em jogo. Aqui o argumento é outro, e é ele que decide o formato.

**Num repositório onde quem desenvolve são agentes, o registro é contexto de inferência.** O agente não tem memória do que foi discutido — ele tem o repositório, e é dali que infere o que fazer. Se a arquitetura que se formou ao longo do tempo não estiver ancorada em algum lugar do próprio código, cada mudança nova é decidida sem ela, e o resultado não é uma decisão errada isolada: é uma decisão nova que contradiz uma decisão que ninguém lembra de ter tomado. Por isso uma decisão revertida deixa marca: a reversão fica registrada **dentro do registro que a absorveu**, e ele **diz** o que substituiu. Sem essa marca, o registro de uma arquitetura aposentada lê como instrução — que é a forma mais barata que existe de fazer um agente reconstruir aquilo que foi cortado de propósito. Com uma exceção, e é a única que existe: havia **duas** web ACLs de WAF e só a regional está registrada na biblioteca — a da borda do CloudFront foi construída, foi cortada, e o registro dela é esta frase e não a seção de um registro.

É esse propósito que escolhe o formato, e não o contrário. **MADR**: contexto, as opções que estavam na mesa, a decidida, e a consequência. Um documento curto por decisão, um arquivo por decisão, tudo no mesmo repositório que o agente já lê — nada de wiki, nada de ferramenta à parte. O que um formato assim entrega para um leitor humano é rastreabilidade; o que ele entrega para um agente é o que ele precisa para não contradizer.

**São 10 registros de decisão, e agora este número também é mecânico.** O índice é **gerado** a partir de `docs/adr/`, commitado como artefato e conferido no CI: acrescentar ou substituir uma decisão sem regenerar o índice deixa o pipeline vermelho, então o artefato e o diretório não têm como se separar. Esta frase dizia que o número em si era a exceção — digitado à mão, sustentado só pelo link abaixo. Era — e deixou de ser verdade no mesmo dia. Foi escrita na manhã de 2026-08-25, com 49 registros no diretório; o **registro 0050 entrou naquela noite**, e a página seguiu publicando `49` — a biblioteca já tinha 50, e 51 a partir do registro 0051, em 2026-09-04 — até esta correção (essa decisão hoje é a seção *The GA4 event schema is immutable once it collects* da ADR-0005). Desde então, registros foram incorporados a outros como seções, e por isso o número caiu sem que nenhuma decisão fosse removida; [o índice](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md) lista cada um em *Records that left the library*, com onde ele está agora. Prever uma falha em prosa não é um controle, então o número agora é comparado com esse mesmo índice gerado por um teste, e os dois não têm mais como discordar sem o pipeline ficar vermelho antes. As linhas continuam não impressas aqui de propósito — esta página **aponta** o detalhe canônico em vez de repeti-lo, e uma cópia de 10 linhas seria a própria regra sendo quebrada na única seção que existe para defendê-la.

*(→ [a biblioteca de decisões](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md) · [ADR-0053](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0053-this-library-records-presence-and-site-architecture-one-document-per-capability.md) enxuto por design)*

## Replique para o seu contexto

Está tudo público — dois repos, sem segredos.

[https://github.com/tedeuxx/tadeumendonca-io](https://github.com/tedeuxx/tadeumendonca-io)

[https://github.com/tedeuxx/phw](https://github.com/tedeuxx/phw)

Os passos de "do fork até no ar" estão nos READMEs, não nesta página: [o deste repo](https://github.com/tedeuxx/tadeumendonca-io#fork-to-live) traz o caminho de nuvem inteiro, do domínio até o primeiro merge. A metade do loop vem [do README do phw](https://github.com/tedeuxx/phw#readme), que diz como adicionar o plugin na sua conta ou instalar na sua máquina. E a régua que um projeto precisa passar pra entrar no portfólio daqui também é pública, em [docs/catalog-ready.md](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/catalog-ready.md) — o gate de prova de engenharia.

**Uma coisa eu recomendaria copiar sem pensar duas vezes.** O deploy entra na AWS por OIDC, então **não há segredo guardado**: uma chave vazada é acesso até alguém revogar, e um token vazado é acesso até expirar. O que a condição do trust limita é de quem são os jobs que conseguem entrar: aqui, o subject *imutável* daquele repositório, por ID numérico e não por nome, porque nome pode ser transferido pra outra pessoa e os IDs não. A troca é que a raiz dessa confiança precisa nascer fora: **o Terraform daqui não cria o provedor OIDC, nem as duas roles que rodam o próprio Terraform: uma que só lê, para o plan no pull request, e uma que aplica.** É um buraco documentado num piso, e nenhum `plan` vai te avisar que essa raiz saiu do lugar.

*(→ [ADR-0013](https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0013-s3-cloudfront-hosting.md), seções _The trust root outside Terraform_ e _Pipeline credentials by OIDC_)*

O que eu ficaria nervoso de ver alguém copiar sem o resto é **o merge direto pra produção**. Trunk-based com ambiente único é rápido e implacável na mesma medida; sem os gates na frente, sobra só a segunda metade.

Isto está em aberto porque há mais escolhas de configuração do que sessões que uma pessoa sozinha consegue rodar. Se você rodou alguma dessas escolhas de outro jeito, é você que tem a metade que falta nesta página: **me conte o contra-exemplo, ou compartilhe dizendo o que faria diferente.**

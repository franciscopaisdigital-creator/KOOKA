# KOOKA — website

Site estático em [Astro](https://astro.build), servido por um Worker da Cloudflare em **kookadigital.com**.
Cada push para `main` corre os testes e, se passarem todos, publica o site automaticamente.

A KOOKA tem três serviços, cada um com a sua página e os seus pacotes: **websites** (`/websites/`), **automações com IA** (`/automacoes/`) e **software à medida** (`/software-a-medida/`). A página `/servicos/` junta os três, com os valores à vista. O caminho principal em todo o site é o diagnóstico gratuito: primeiro percebemos o negócio, depois dizemos o que faz sentido construir.

O design de origem é o ficheiro "KOOKA — v2 (10x)" no Claude Design (página inicial em computador e telemóvel, e a página do pedido de diagnóstico). Daqui para a frente, as alterações fazem-se aqui no código.

## Estrutura

```
src/
  config.ts              textos gerais, contactos, redes e páginas legais (os TODO estão aqui)
  layouts/Base.astro     <head>, fontes, SEO e o contentor de todas as páginas
  pages/
    index.astro          página inicial (a ordem das secções)
    servicos.astro       página dos serviços: os três, com o que cada um trata e os dez pacotes com os valores
    websites.astro       página de websites: pacotes, planos mensais e como funciona
    automacoes.astro     página de automações: nível de controlo, quatro exemplos, pacotes e como começamos
    software-a-medida.astro  página de software à medida: hoje e depois, o que construímos, pacotes, plano
                         mensal e como funciona
    diagnostico/         página do pedido + página de agradecimento (envio sem JavaScript)
    proposta/            pedido de proposta (/proposta/?pacote=<id>): o mesmo formulário, em modo «proposta»,
                         + a sua página de agradecimento. Não está no menu: chega-se pelos botões dos pacotes
    404.astro, robots.txt.ts
  components/            uma secção por ficheiro: Nav, Hero, Diagnostico, Projetos, EmSintonia, TresServicos,
                         PecaAPeca, IA, SoftwareInicio, Processo, QuemSomos, Perguntas, CTAFinal, Rodape,
                         Formulario, as da página de websites (WebsitesTopo, WebsitesPacotes, WebsitesPlanos,
                         WebsitesComoFunciona), as da página de automações (AutomacoesTopo,
                         AutomacoesControlo, AutomacoesExemplos, AutomacoesPacotes, AutomacoesComoComecamos;
                         ExemploDesenho traz os desenhos dos quatro exemplos da página inicial), as da página
                         de software (SoftwareTopo, SoftwareHojeDepois, SoftwareTipos, SoftwarePacotes,
                         SoftwarePlano, SoftwareComoFunciona; SoftwareDesenho traz os desenhos) e as da página
                         dos serviços (ServicosTopo, ServicosLista, ServicosCombinar, ServicosComoDecidimos).
                         Partilhados pelos três serviços: CartaoPacote (o cartão de um pacote) e Combinar
                         (a linha que diz que os serviços se juntam por um valor mais baixo do que a soma)
  data/
    perguntas.ts         as perguntas frequentes (a secção e os dados estruturados saem desta lista)
    websites.ts          a página de websites: pacotes, planos, passos e perguntas (texto e valores)
    automacoes.ts        a página de automações: níveis, exemplos, pacotes, passos e perguntas
    software.ts          a página de software à medida: o que construímos, pacotes, plano mensal, passos e
                         perguntas (os valores são um rascunho, até a KOOKA os confirmar)
    servicos.ts          o resumo dos três serviços (página inicial e /servicos/): o que cada um trata e os
                         valores, que vêm dos pacotes de cada serviço e nunca se escrevem à mão
    pacotes.ts           os dez pacotes que se podem pedir em /proposta/ (junta os de websites.ts, os de
                         automacoes.ts e os de software.ts, sem repetir nomes nem valores); os ids são únicos
                         entre os três serviços
    schema.ts            dados estruturados schema.org do <head>: Organization, WebSite e FAQPage;
                         nas páginas de serviços, mais um Service com uma oferta por pacote (e por plano)
  styles/site.css        os estilos do site (computador, telemóvel até 699px, formulário)
  styles/servicos.css    os da página dos serviços e da secção «três serviços» da página inicial (classes sv-…)
  styles/software.css    os da página de software e da secção do software da página inicial (classes sw-…)
  scripts/site.ts        todas as interações, sem bibliotecas
public/img/              fotografias e capturas dos projetos
worker/
  index.ts               serve o site e encaminha /api/diagnostico
  diagnostico.ts         recebe o formulário, nos dois modos (diagnóstico e pedido de proposta):
                         guarda no Notion e avisa por email (Resend)
```

Notas para quem mexe no código:

- Os componentes trazem os estilos inline, tal como saíram do design. Os estados (ativo, aberto, etc.) são classes que o `site.ts` liga e desliga; os elementos interativos estão marcados com `data-on-click="acao"` e `data-k-*="n"` (está explicado no topo do `site.ts`).
- Na secção Peça a peça, os desenhos vivem dentro de cada item (como no telemóvel); no computador o script leva-os para o palco à direita.
- O HTML não é comprimido (`compressHTML: false`): o editor de código desenhado na peça "Desenvolvimento" depende dos espaços.
- A página de websites (`/websites/`) usa classes `ws-…` (parte 6 do `site.css`) em vez de estilos inline, com os mesmos valores do resto do site. Para mudar um valor ou uma frase, basta o `src/data/websites.ts` (e a tradução em `scripts/traducoes.json`).
- As páginas de serviços estão em `SERVICOS` (`src/config.ts`). Na navegação, «Serviços» é um botão que abre um menu com uma ligação por página (`Nav.astro`; rato, clique e teclado, Esc fecha); no menu do telemóvel e no rodapé, as ligações estão todas à vista.
- A página de automações (`/automacoes/`) é a secção de IA da página inicial, desenvolvida: os mesmos quatro exemplos e os mesmos desenhos (`ExemploDesenho.astro`, copiados de `IA.astro`: se um desenho mudar na página inicial, mudar também lá). Usa as classes `ws-…` da página de websites e as suas, `au-…` (parte 7 do `site.css`). O texto e os valores estão em `src/data/automacoes.ts`. Não se escreve que uma automação já funciona num cliente, nem jargão («workflow», «prompt», «agente»): há um teste que o confirma. O «Como funciona» de cada exemplo é um percurso desenhado (`ExemploFluxo.astro`), com os logótipos oficiais das ferramentas (`src/data/logotipos.ts`). A frase do problema de cada exemplo (campo `problema`) continua nos dados, mas já não aparece na página.
- Botões: há um só, o componente `src/components/Botao.astro` (`variante`: principal ou secundário; `tamanho`: normal, pequeno ou grande; `largo`; `seta`). O aspeto está no bloco «Botões» do `src/styles/site.css`. Um botão novo usa sempre este componente, nunca classes ou estilos escritos à parte (há um teste que o confirma).
- Níveis de controlo (`AutomacoesControlo.astro`): não são passos, é um ajuste. Três separadores com ícone e um marcador que desliza para o nível escolhido (`initNiveis` em `site.ts`); a explicação de cada nível e o exemplo dos interruptores vêm de `NIVEIS` e `NIVEIS_EXEMPLO` (`src/data/automacoes.ts`). Abaixo de 1100 px, a explicação abre por baixo do nível escolhido; o HTML é o mesmo, a ordem é dada pelo CSS.
- Sombras: estão definidas num só sítio, no topo do `src/styles/site.css` (`--k-sombra-p`, `-m`, `-g` e as três dos botões). Os componentes usam `var(--k-sombra-…)`; para as afinar, muda-se só aí.
- Tudo o que abre e fecha (perguntas frequentes, «O que inclui» dos pacotes) usa a mesma transição de altura, a do `initPerguntas` em `src/scripts/site.ts` (280 ms, `cubic-bezier(.2,.7,.2,1)`), e não pode fazer mexer o que está ao lado.
- Regra de texto: nunca a palavra «preço» (nem «price») para o que se paga à KOOKA; usa-se «investimento» ou «valor». Há um teste que o confirma nas páginas de serviços, nas perguntas, no processo da página inicial e no `llms.txt`. (Na secção de IA da página inicial, «os teus preços» são os do próprio cliente e ficam.)
- Os três serviços são linhas de produto com pacotes: todos usam o mesmo cartão (`CartaoPacote.astro`: nome, para quem é, «investimento a partir de», factos, «O que inclui» e «Pedir proposta»). Um pacote novo entra nos dados do seu serviço e aparece sozinho na página dele, em `/servicos/`, no formulário de proposta e nos dados estruturados; falta só acrescentar o nome inglês a `PACOTES_EN` (`worker/diagnostico.ts`) e ao dicionário.
- Combinações: cada página de serviço e a `/servicos/` dizem, numa linha, que os serviços se juntam por um valor mais baixo do que a soma, acertado na proposta (`Combinar.astro`, texto em `src/data/servicos.ts`). Não há percentagem no site; há um teste que o confirma.
- Software à medida: a KOOKA ainda não entregou software a clientes. Nenhuma página o pode apresentar como trabalho feito (sem «os nossos clientes usam», casos ou testemunhos); os exemplos são exemplos. Há um teste que o confirma.
- Página inicial: a secção «três serviços» (`TresServicos.astro`) é o índice do que vem a seguir: o Peça a peça (websites), a secção de IA (automações) e a secção do software (`SoftwareInicio.astro`). O título e a descrição da página inicial (`SITE` em `src/config.ts`) não mudaram com o reposicionamento; há um teste que os fixa.

## Trabalhar no computador

Precisa de Node 22 ou mais recente.

```
npm install
npm run dev           # site em http://localhost:4321 (sem o formulário)
npm run cf:dev        # site + formulário, como na Cloudflare, em http://localhost:8787
npm run build         # gera a pasta dist/
npm test              # testes rápidos (depois do build)
npm run test:browser  # testes no browser (1.ª vez: npx playwright install chromium)
npm run verificar     # tudo o que o GitHub corre antes de publicar
```

Para testar o envio do formulário no computador, copia `.dev.vars.example` para `.dev.vars` e preenche (este ficheiro nunca vai para o GitHub).

## Testes

- `tests/formulario.test.ts`: o worker do formulário com o Notion e o Resend simulados (pedido válido, sem website, sem chamada, campos em falta, robôs, outro site, serviços em baixo), e o pedido de proposta (tipo e pacote, pacote que não existe, tarefa obrigatória nas automações e no software, emails próprios, colunas do Notion em falta).
- `tests/worker.test.ts`: www → domínio principal, páginas e `/api/diagnostico`.
- `tests/teste-hero.test.ts`: o Teste dos 3 segundos com o site testado e a IA simulados (endereços aceites e recusados, leitura do topo da página, resposta da IA, veredicto, origem, Turnstile, limite por pessoa, erros).
- `tests/site.test.ts`: o site gerado — âncoras e ligações sem destino, imagens em falta, texto alternativo, ids repetidos, marcadores por preencher, title/description/canonical, sitemap e robots, formulário alinhado com o worker, os três serviços (valores iguais aos dos pacotes em todo o lado, dados estruturados, a linha das combinações, nada de software apresentado como entregue).
- `e2e/site.spec.ts`: no Chromium, em computador (1440px) e telemóvel (Pixel 7): erros na consola, scroll horizontal, menu, interações das secções, formulário passo a passo e página 404.

## Inglês

O site existe em português (`/`) e em inglês (`/en/`), com o seletor de língua no globo da navbar.
A versão inglesa não se edita à mão: é gerada no build por `scripts/traduzir.mjs` a partir das
páginas portuguesas e do dicionário `scripts/traducoes.json` (frase portuguesa → frase inglesa).

**Quem mudar texto do site tem de acrescentar a tradução ao dicionário.** Se faltar alguma frase,
o build falha e diz exatamente quais são — basta copiá-las para o `traducoes.json` e traduzir.
O formulário diz ao worker de que língua veio o pedido (campo escondido `lang`): as mensagens de
validação e o email de confirmação saem na língua certa, e o aviso interno marca os pedidos em inglês.

## Publicação automática

`.github/workflows/publicar.yml`, no GitHub Actions:

1. Em cada push e pull request: `astro check` → build → testes rápidos → testes no browser.
2. Só num push para `main` e só se tudo passar: `wrangler deploy` do mesmo site que foi testado.

Se um teste falhar, o site que está online não muda; o GitHub mostra o erro (e guarda o relatório em Actions → o run → Artifacts).

O domínio está declarado em `wrangler.jsonc` (`kookadigital.com` e `www.kookadigital.com`): a Cloudflare cria o DNS e os certificados no deploy. O worker redireciona o www para o domínio principal.

## Configuração (uma vez)

1. **Domínio na Cloudflare.** Cloudflare → Add a domain → `kookadigital.com` → plano Free. A Cloudflare dá dois nameservers.
2. **Nameservers no dominios.pt.** No domínio, troca os servidores DNS pelos dois da Cloudflare. Espera até a Cloudflare dizer que o domínio está **Active** (minutos a algumas horas).
3. **Token da Cloudflare.** My Profile → API Tokens → Create Token → modelo **Edit Cloudflare Workers** → Account Resources: a vossa conta; Zone Resources: `kookadigital.com` → Create. Copia o token (só aparece uma vez).
4. **Segredos no GitHub.** Repositório → Settings → Secrets and variables → Actions → New repository secret:
   - `CLOUDFLARE_API_TOKEN`: o token do passo 3
   - `CLOUDFLARE_ACCOUNT_ID`: o Account ID (Cloudflare → Workers & Pages, na coluna da direita)
5. **Primeira publicação.** GitHub → Actions → "Testar e publicar" → Run workflow (ou faz qualquer push para `main`).
6. **Variáveis do formulário.** Cloudflare → Workers & Pages → `kooka` → Settings → Variables and Secrets (ver `.dev.vars.example`): `NOTION_TOKEN` (secret), `NOTION_DATA_SOURCE_ID`, `RESEND_API_KEY` (secret), `NOTIFY_EMAIL`, `EMAIL_FROM`, `TURNSTILE_SECRET` (secret). Na base de dados do Notion, liga a integração (••• → Connections). A base de dados tem duas colunas de escolha única para o pedido de proposta, «Tipo» (Diagnóstico, Proposta) e «Pacote» (os nomes dos dez pacotes, incluindo os três de software: «Ferramenta interna», «Plataforma de gestão» e «Software: projeto à medida»); se faltarem, o pedido guarda-se na mesma, sem elas. A coluna «Quer melhorar» tem uma opção nova, «Organizar o trabalho interno». As notas de um pedido de proposta ficam escritas dentro da página do pedido.
7. **Email.** No Resend, verifica `kookadigital.com` (os registos DNS vão para a Cloudflare) e preenche `EMAIL_FROM`, ex.: `KOOKA <ola@kookadigital.com>`.
8. **Anti-robôs.** O formulário tem um campo-armadilha, ignora envios feitos em menos de 3 segundos e usa o Cloudflare Turnstile (widget "KOOKA — formulário de diagnóstico"; a chave do site está em `src/config.ts`, a secreta vai para `TURNSTILE_SECRET`). Na Cloudflare há ainda uma regra de rate limiting em `/api/diagnostico` (2 pedidos em 10 s por IP).

9. **Teste dos 3 segundos** (página `src/pages/teste-hero/`, worker `worker/teste-hero.ts`, rota `/api/teste-hero`: lê o topo de um site e pede notas à IA). Precisa de `ANTHROPIC_API_KEY` (secret) nas mesmas variáveis; sem ela, a página mostra "em pausa". Usa o mesmo `TURNSTILE_SECRET`; o limite por pessoa (4 testes por minuto) está em `wrangler.jsonc`. O teto de gasto é o limite mensal na consola da Anthropic (Settings → Limits). Cada teste deixa uma linha `"evento":"teste-hero"` nos registos do Worker, para se contar quantos se fizeram.

Não ligues o repositório também em Workers & Pages → Builds: o site seria publicado duas vezes, e a segunda sem passar pelos testes.

Opcional: em GitHub → Settings → Branches, proteger o `main` e exigir o check "Testes" — assim só entra no `main` o que passou nos testes (o trabalho passa a fazer-se por pull request).

## Antes de lançar

Está tudo em `src/config.ts`: WhatsApp, Instagram, LinkedIn do Diogo, GitHub, email do domínio, Política de Privacidade e de Cookies, e a linha de medição do rodapé. Enquanto um campo estiver vazio, a ligação não aparece no site.

## Página de websites: o que entra em cada pacote

- A secção «O que entra em cada pacote» de `/websites/` é a do «Peça a peça» da página inicial em acordeão (abre com um clique, sem prender o scroll). Os oito desenhos são os mesmos: `src/components/PecaDesenho.astro` e `src/components/pecas/`.
- As oito peças (nome e frase) estão em `src/data/pecas.ts` e são usadas pelo «Peça a peça» da página inicial e pela secção «O que entra em cada pacote» de `/websites/`. O texto escreve-se uma vez.
- O que cada pacote inclui, peça a peça, está em `src/data/websites.ts` (`PECAS_POR_PACOTE`), ao lado dos pacotes: quem mudar o «inclui» de um cartão revê essa tabela (há um teste que compara os dois).
- O interruptor do site é um só componente, `src/components/Interruptor.astro` (janelas da página inicial, planos por mês ou por ano, pacote escolhido). Não desenhar interruptores à parte.
- O pacote «Website completo» tem o id `website-completo` (antes: `website-que-capta-clientes`). É o pacote em destaque.

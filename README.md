# KOOKA — website

Home da KOOKA em [Astro](https://astro.build) 7, passada do canvas "Kooka - Design e copy - artefacto" (página "Site Completo", estado de 29/11/2026). Site estático: HTML, CSS e muito pouco JavaScript, sem framework no browser.

## Começar

Precisa de Node 22.23.4 ou superior.

```bash
npm install
npm run dev       # http://localhost:4321, atualiza ao guardar
npm run build     # gera a pasta dist/
npm run preview   # serve a pasta dist/ para confirmar o build
npm run check     # verifica tipos e erros nos ficheiros .astro
```

## Estrutura

```
src/
  config.ts            nome, title, description, ligações, contactos, páginas legais
  data/                copy que se repete em lista
    servicos.ts        faixa de serviços do hero
    projetos.ts        os três projetos (textos, cores, capturas)
    pecas.ts           as sete peças da "Peça a peça"
    processo.ts        os cinco passos
    faq.ts             perguntas frequentes
  layouts/Base.astro   <head> (SEO, Open Graph, fontes) e contentor da página
  pages/
    index.astro        a home: junta as secções pela ordem do sitemap
    404.astro
    robots.txt.ts
  components/          uma secção por ficheiro, com o seu CSS e o seu JavaScript
    Hero.astro  Navbar.astro  FaixaServicos.astro  hero/HeroAssets.astro
    Projetos.astro  EmSintonia.astro
    PecaAPeca.astro  pecas/Asset*.astro   (uma ilustração por ficheiro)
    PorqueNos.astro  IA.astro  Processo.astro  Acompanhamento.astro
    QuemSomos.astro  FAQ.astro  Rodape.astro
  styles/global.css    base e classes partilhadas (.kk-wrap, .kk-h, .kk-eye, .kk-mono…)
  assets/              capturas dos projetos (o Astro otimiza-as para WebP)
public/
  img/                 imagens usadas como fundo (fichas do Google, horizonte da secção IA)
  favicon.svg          provisório
```

### Onde se muda o copy

- **Listas** (serviços, projetos, peças, passos, perguntas): em `src/data/`.
- **Tudo o resto** (títulos, parágrafos, textos das secções Em sintonia, Porquê nós, IA, Acompanhamento, Quem somos): diretamente no componente da secção.
- **Contactos, redes, páginas legais, title e description**: em `src/config.ts`.

### Como está escrito o CSS

O layout veio do canvas com os estilos em linha (`style="…"`), e ficou assim de propósito: é a passagem fiel do que foi aprovado, sobretudo nas ilustrações. O que no canvas eram classes (estados, animações, media queries) está no `<style is:global>` de cada componente, já sem as regras de versões antigas. Passar padrões repetidos para classes é um trabalho para fazer com calma, secção a secção.

## Antes de publicar

- [ ] **Domínio**: trocar `SITE_URL` em `astro.config.mjs` (está `https://kooka.example`). Entra no canonical, no Open Graph, no sitemap e no robots.txt.
- [ ] **Diagnóstico**: todos os botões "Pedir diagnóstico" apontam para `#diagnostico`, que hoje é o rodapé. Falta desenhar e construir a página com o formulário; depois basta mudar `LINKS.diagnostico` em `src/config.ts`.
- [ ] **Sobre**: a faixa "Quem somos" e o link "Sobre" apontam para `#sobre`. O modal (e a página `/sobre`) ainda não estão desenhados.
- [ ] **CTA final**: no canvas atual a secção final só tem o rodapé; o cartão "Trabalhas muito. O teu website também devia." não está lá. Confirmar se é para voltar.
- [ ] **Marcadores entre parênteses retos**: `[EMAIL]`, `[WHATSAPP]`, `[INSTAGRAM]`, `[LINKEDIN]` e Livro de Reclamações (em `src/config.ts`); `[DESENHOS POR INSERIR]` (Quem somos); quatro respostas das perguntas frequentes (`src/data/faq.ts`).
- [ ] **Copy provisório**: Porquê nós, IA, Processo, Acompanhamento, Quem somos e FAQ ainda não estão fechados em `copy-home.md`.
- [ ] **Endereços dos projetos**: confirmar abodom.info e intercredito.com.do (`src/data/projetos.ts`).
- [ ] **Capturas dos projetos**: têm 800px de largura; refazer em maior resolução.
- [ ] **Telemóvel e tablet**: ver "Ecrãs pequenos", abaixo.
- [ ] **Páginas legais e cookies**: Política de Privacidade, Política de Cookies e banner. Sem analytics nem cookies, não é preciso banner.
- [ ] **Analytics**: ainda não há nenhum instalado.
- [ ] **Imagem de partilha** (Open Graph): criar uma de 1200×630, pôr em `public/` e passar `imagem="/nome.png"` ao `<Base>`.
- [ ] **Title e description**: são os provisórios do `copy-home.md`; confirmar as palavras-chave com o Diogo.
- [ ] **Favicon**: provisório (K branco em azul #006ADC).

## Diferenças em relação ao canvas

Em desktop (1440px) o build foi comparado ao píxel com uma página montada diretamente a partir do HTML e do CSS do canvas, e é igual (a única diferença é a compressão das capturas dos projetos). O que mudou no código:

- **Hero**: tinha 980px fixos; agora ocupa pelo menos a altura do ecrã (`min-height: 100svh`).
- **Faixa de serviços**: a lista repete-se quatro vezes em vez de duas, para não aparecer um vazio em ecrãs com mais de 1870px. A velocidade é a mesma.
- **Fontes**: servidas pelo próprio site (pacotes `@fontsource`), em vez de virem dos servidores da Google. É mais rápido e evita enviar o IP dos visitantes para a Google (RGPD).
- **Título do hero**: a palavra repetida do efeito de preenchimento e a etiqueta "KOOKA" do cursor são desenhadas por CSS, para o texto do `<h1>` ser só "Websites completos para negócios ambiciosos."
- **Peça a peça**: a entrada do título acontece quando a secção aparece no ecrã (no canvas disparava logo ao carregar).
- **Estrutura**: um só `<main>` com todas as secções e `<footer id="diagnostico">`.
- **Sem JavaScript**: a Peça a peça fica visível e as respostas das perguntas frequentes ficam abertas.

### Ecrãs pequenos

O canvas só tem a versão de desktop. Processo, Acompanhamento, Quem somos, FAQ, Projetos e rodapé já se adaptavam (media queries do canvas). Para as restantes ficou uma solução **provisória**, só para nada aparecer cortado; falta desenhar a versão a sério:

- **Hero** (981–1199px): ficam só os dois cartões dos cantos, porque os quatro sobrepunham-se ao "Ver projetos".
- **Peça a peça** (até 1051px): deixa de ficar presa ao scroll; passa a lista simples, com a ilustração por baixo a mudar ao toque.
- **Porquê nós** e **IA**: os diagramas foram desenhados a 1136px. Entre 924px e 1199px encolhem para caber; abaixo disso ficam escondidos e aparecem só os quatro textos, em grelha.

## Para rever (SEO/GEO)

As ilustrações são HTML, por isso o texto de exemplo que têm dentro ("Contabilidade sem dores de cabeça", resultados de pesquisa fictícios, "Marta Sousa"…) está no código da página. Estão marcadas com `aria-hidden`, mas os motores de busca e os assistentes de IA leem-no na mesma. Se isso pesar, as ilustrações com mais texto podem passar a imagem (SVG ou WebP).

## Publicar

É um site estático: qualquer alojamento serve. Comando de build `npm run build`, pasta de saída `dist`.

- **Vercel / Netlify / Cloudflare Pages**: ligar o repositório; detetam o Astro sozinhos.
- O domínio pode vir do ambiente em vez de estar no ficheiro: variável `SITE_URL`.

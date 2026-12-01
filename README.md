# KOOKA — website

Site estático em [Astro](https://astro.build), servido por um Worker da Cloudflare.
Cada push para `main` no GitHub publica o site automaticamente.

O design de origem é o ficheiro "KOOKA — v2 (10x)" no Claude Design (página inicial em computador e telemóvel, e a página do pedido de diagnóstico). Daqui para a frente, as alterações fazem-se aqui no código.

## Estrutura

```
src/
  config.ts              textos gerais, contactos, redes e páginas legais (os TODO estão aqui)
  layouts/Base.astro     <head>, fontes, SEO e o contentor de todas as páginas
  pages/
    index.astro          página inicial (a ordem das secções)
    diagnostico/         página do pedido + página de agradecimento (envio sem JavaScript)
    404.astro, robots.txt.ts
  components/            uma secção por ficheiro: Nav, Hero, Diagnostico, Projetos, EmSintonia,
                         PecaAPeca, IA, Processo, QuemSomos, Perguntas, CTAFinal, Rodape, Formulario
  styles/site.css        todos os estilos (computador, telemóvel até 699px, formulário)
  scripts/site.ts        todas as interações, sem bibliotecas
public/img/              fotografias e capturas dos projetos
worker/
  index.ts               serve o site e encaminha /api/diagnostico
  diagnostico.ts         recebe o formulário: guarda no Notion e avisa por email (Resend)
```

Notas para quem mexe no código:

- Os componentes trazem os estilos inline, tal como saíram do design. Os estados (ativo, aberto, etc.) são classes que o `site.ts` liga e desliga; os elementos interativos estão marcados com `data-on-click="acao"` e `data-k-*="n"` (está explicado no topo do `site.ts`).
- Na secção Peça a peça, os desenhos vivem dentro de cada item (como no telemóvel); no computador o script leva-os para o palco à direita.
- O HTML não é comprimido (`compressHTML: false`): o editor de código desenhado na peça "Desenvolvimento" depende dos espaços.

## Trabalhar no computador

Precisa de Node 22 ou mais recente.

```
npm install
npm run dev        # site em http://localhost:4321 (sem o formulário)
npm run cf:dev     # site + formulário, como na Cloudflare, em http://localhost:8787
npm run build      # gera a pasta dist/
```

Para testar o envio do formulário no computador, copia `.dev.vars.example` para `.dev.vars` e preenche (este ficheiro nunca vai para o GitHub).

## Publicar (uma vez)

1. **GitHub.** Cria um repositório (ou esvazia o antigo) e faz push desta pasta para `main`.
2. **Cloudflare.** Workers & Pages → Create → Import a repository → escolhe o repositório.
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - O nome do Worker tem de ser `kooka` (é o que está em `wrangler.jsonc`).
3. **Variáveis do formulário.** No Worker → Settings → Variables and Secrets (ver `.dev.vars.example`):
   `NOTION_TOKEN` (secret), `NOTION_DATA_SOURCE_ID`, `RESEND_API_KEY` (secret), `NOTIFY_EMAIL`, `EMAIL_FROM`.
   Na base de dados do Notion, a integração tem de estar ligada (••• → Connections).
4. **Domínio.** Depois de comprado (ex.: no dominios.pt):
   - Cloudflare → Add a domain → plano Free. A Cloudflare dá dois nameservers.
   - No dominios.pt, troca os servidores DNS do domínio por esses dois. Um .pt só fica ativo com pelo menos dois servidores de nomes configurados, por isso faz o passo anterior primeiro.
   - Quando a Cloudflare disser que o domínio está ativo: Worker → Settings → Domains & Routes → Add → Custom domain → `dominio.pt` (e `www.dominio.pt`).
   - Em `astro.config.mjs`, troca `SITE_URL` pelo domínio final e faz push.
5. **Email.** No Resend, verifica o domínio (os registos DNS vão para a Cloudflare) e preenche `EMAIL_FROM`, ex.: `KOOKA <ola@dominio.pt>`. Só depois disso sai o email de confirmação para o cliente.

A partir daí: cada push para `main` publica sozinho. Os pushes para outros ramos geram uma versão de pré-visualização, sem mexer no site principal.

## Antes de lançar

Está tudo em `src/config.ts`: WhatsApp, Instagram, LinkedIn do Diogo, GitHub, email do domínio, Política de Privacidade e de Cookies, e a linha de medição do rodapé. Enquanto um campo estiver vazio, a ligação não aparece no site.

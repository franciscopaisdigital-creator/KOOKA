// Gera a versão inglesa do site a partir das páginas construídas.
//
// Corre depois do `astro build` (faz parte do `npm run build`):
//   1. Para cada página portuguesa em dist/, cria a cópia em dist/en/ com os textos
//      trocados pelo dicionário scripts/traducoes.json (textos visíveis, alt, aria-label,
//      placeholder, title, data-texto e as metas de SEO), o lang, o canonical e as ligações internas.
//   2. Acrescenta as ligações hreflang às duas versões.
//   3. Se encontrar texto sem tradução, o build FALHA e diz que frases faltam:
//      quem mudar copy do site tem de acrescentar a tradução ao dicionário.
//
// Fora da tradução (de propósito): atributos value (vão para o worker em português),
// data-cta e metas técnicas. A 404 também tem versão inglesa (o worker serve-a nos endereços /en/).
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const DIST = 'dist';
const DIC = JSON.parse(readFileSync(new URL('./traducoes.json', import.meta.url), 'utf8'));

// Páginas sem versão inglesa (nenhuma, por agora).
const SEM_EN = new Set([]);

const paginas = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? paginas(p) : p.endsWith('.html') ? [p] : [];
  });

const falta = new Set();

function traduzirTexto(texto) {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (!limpo) return texto;
  const en = DIC[limpo];
  if (en === undefined) {
    // Texto sem letras (números, sinais) fica como está, a não ser que o dicionário o tenha:
    // é o caso dos valores em euros («1.000 €» passa a «€1,000»).
    if (/[A-Za-zÀ-ÿ]/.test(limpo)) falta.add(limpo);
    return texto;
  }
  // preserva o espaço em branco à volta do texto original
  const antes = texto.match(/^\s*/)[0];
  const depois = texto.match(/\s*$/)[0];
  return antes + en + depois;
}

// Aplica uma função só às partes do HTML fora de <script>/<style>.
function foraDeScripts(html, fn) {
  const blocos = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/);
  return blocos.map((b, i) => (i % 2 ? b : fn(b))).join('');
}

// Dados estruturados em inglês. A organização é a mesma (mesmo @id e url); o WebSite passa a ser o de /en/.
// Traduz-se o texto para pessoas: descrições, cargos, respostas, e os nomes de serviços, perguntas e lugares.
// Os nomes próprios (KOOKA Digital, pessoas) ficam como estão. Um Service com página própria (o da página
// de websites) passa a apontar para a página inglesa.
const CAMPOS_DE_TEXTO = new Set(['description', 'disambiguatingDescription', 'jobTitle', 'text', 'unitText', 'serviceType']);
const TIPOS_COM_NOME_TRADUZIDO = new Set(['Offer', 'OfferCatalog', 'Service', 'Question', 'Country', 'Place', 'PriceSpecification', 'UnitPriceSpecification']);
const paraEn = (url) => url.replace(/(https:\/\/[^/]+)\//, '$1/en/');

function traduzirDados(no) {
  if (Array.isArray(no)) return no.map(traduzirDados);
  if (no === null || typeof no !== 'object') return no;
  const saida = {};
  for (const [chave, valor] of Object.entries(no)) {
    const traduzir =
      typeof valor === 'string' &&
      (CAMPOS_DE_TEXTO.has(chave) || (chave === 'name' && TIPOS_COM_NOME_TRADUZIDO.has(no['@type'])));
    saida[chave] = traduzir ? traduzirTexto(valor) : traduzirDados(valor);
  }
  if (no['@type'] === 'WebSite') {
    saida.url = paraEn(no.url);
    saida.inLanguage = 'en';
  }
  if (no['@type'] === 'Service' && typeof no.url === 'string') saida.url = paraEn(no.url);
  return saida;
}

function traduzirPagina(html, caminho) {
  // caminho servido da página, ex.: "/" ou "/diagnostico/"
  const rel = '/' + relative(DIST, caminho).replaceAll(sep, '/').replace(/index\.html$/, '').replace(/\.html$/, '/');

  let en = foraDeScripts(html, (parte) =>
    parte
      // textos visíveis
      .replace(/>([^<]+)</g, (m, t) => '>' + traduzirTexto(t) + '<')
      // atributos com texto para pessoas
      .replace(/(alt|aria-label|placeholder|title|data-texto)="([^"]*)"/g, (m, a, t) => `${a}="${traduzirTexto(t)}"`)
  );

  // metas de SEO (description, Open Graph e Twitter)
  en = en.replace(
    /(<meta (?:name="(?:description|twitter:title|twitter:description)"|property="og:(?:title|description|site_name|image:alt)") content=")([^"]*)(")/g,
    (m, a, t, z) => a + traduzirTexto(t) + z
  );
  en = en.replace(/<html lang="pt-PT">/, '<html lang="en">');
  en = en.replace(/(<meta property="og:locale" content=")[^"]*(")/, '$1en$2');

  // canonical e og:url passam a apontar para /en/
  en = en.replace(/(<link rel="canonical" href="https:\/\/[^"/]+)(\/[^"]*")/, '$1/en$2');
  en = en.replace(/(<meta property="og:url" content="https:\/\/[^"/]+)(\/[^"]*")/, '$1/en$2');

  // dados estruturados (schema.org): os textos para pessoas passam pelo mesmo dicionário
  // (as perguntas frequentes ficam assim iguais, palavra por palavra, às que estão à vista)
  en = en.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (m, corpo) => {
    return `<script type="application/ld+json">${JSON.stringify(traduzirDados(JSON.parse(corpo)))}</script>`;
  });

  // ligações internas passam para /en/ (menos a API, os ficheiros e o seletor de língua)
  en = en.replace(/href="\/(?!en\/|api\/|img\/|_astro\/|favicon|sitemap|og\.png|apple-touch-icon)([^"]*)"/g, 'href="/en/$1"');

  // o formulário avisa o worker de que o pedido veio da versão inglesa
  en = en.replace('name="lang" value="pt"', 'name="lang" value="en"');

  // seletor de língua: marca o inglês como língua atual e acerta os destinos
  en = en
    .replace(/(data-lang-pt[^>]*href=")[^"]*(")/, `$1${rel}$2`)
    .replace(/(data-lang-en[^>]*href=")[^"]*(")/, `$1/en${rel}$2`)
    .replace(/ data-lang-pt([^>]*) aria-current="true" class="k-langl on"/, ' data-lang-pt$1 class="k-langl"')
    .replace(/ data-lang-en([^>]*) class="k-langl"/, ' data-lang-en$1 aria-current="true" class="k-langl on"');

  return { en, rel };
}

function hreflang(html, rel) {
  const base = html.match(/<link rel="canonical" href="(https:\/\/[^"/]+)/)?.[1] ?? 'https://kookadigital.com';
  const etiquetas =
    `<link rel="alternate" hreflang="pt-PT" href="${base}${rel}">` +
    `<link rel="alternate" hreflang="en" href="${base}/en${rel}">` +
    `<link rel="alternate" hreflang="x-default" href="${base}${rel}">`;
  return html.replace(/(<link rel="canonical"[^>]*>)/, '$1' + etiquetas);
}

let geradas = 0;
for (const f of paginas(DIST)) {
  const rel = relative(DIST, f).replaceAll(sep, '/'); // no Windows o separador é outro
  if (rel.startsWith('en/') || SEM_EN.has(rel)) continue;
  const html = readFileSync(f, 'utf8');
  const { en, rel: caminho } = traduzirPagina(html, f);
  const destino = join(DIST, 'en', rel);
  mkdirSync(dirname(destino), { recursive: true });
  if (rel === '404.html') {
    // a 404 não é uma página com par noutra língua: o seletor de língua leva ao início de cada versão
    writeFileSync(destino, en.replaceAll('href="/en/404/"', 'href="/en/"').replaceAll('href="/404/"', 'href="/"'));
  } else {
    writeFileSync(destino, hreflang(en, caminho));
    writeFileSync(f, hreflang(html, caminho));
  }
  geradas++;
}

if (falta.size > 0) {
  console.error(`\nTradução em falta para ${falta.size} frase(s) — acrescenta-as a scripts/traducoes.json:\n`);
  for (const s of [...falta].sort()) console.error('  ' + JSON.stringify(s));
  process.exit(1);
}
console.log(`inglês: ${geradas} página(s) geradas em /en/`);

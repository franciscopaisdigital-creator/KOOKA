// Testes ao site gerado (pasta dist/). Correm depois de `npm run build`.
// Apanham o que costuma partir sem ninguém dar por isso: ligações e âncoras sem destino,
// imagens em falta, marcadores por preencher, SEO em falta, o formulário e o worker desalinhados.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const DIST = join(import.meta.dirname, '..', 'dist');
const DOMINIO = 'https://kookadigital.com';

function paginas(dir = DIST): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? paginas(p) : p.endsWith('.html') ? [p] : [];
  });
}

// "/diagnostico/" → dist/diagnostico/index.html
function ficheiroDe(caminho: string) {
  const limpo = caminho.split('#')[0].split('?')[0];
  if (limpo === '' || limpo === '/') return join(DIST, 'index.html');
  if (limpo.endsWith('/')) return join(DIST, limpo, 'index.html');
  return join(DIST, limpo);
}

const ids = (html: string) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const ler = (f: string) => readFileSync(f, 'utf8');

let HTML: Record<string, string> = {};

beforeAll(() => {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('Falta a pasta dist/: corre primeiro `npm run build`.');
  HTML = Object.fromEntries(paginas().map((f) => ['/' + relative(DIST, f), ler(f)]));
});

describe('páginas', () => {
  it('existem as páginas principais, em português e em inglês', () => {
    for (const p of ['/index.html', '/diagnostico/index.html', '/diagnostico/obrigado/index.html', '/privacidade/index.html', '/404.html']) {
      expect(HTML[p], p).toBeTruthy();
      if (p !== '/404.html') expect(HTML['/en' + p], '/en' + p).toBeTruthy();
    }
  });

  it('as páginas inglesas não têm frases portuguesas à vista', () => {
    for (const [p, html] of Object.entries(HTML)) {
      if (!p.startsWith('/en/')) continue;
      const texto = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
      for (const frase of ['Pedir diagnóstico', 'Perguntas frequentes', 'Quem somos', 'negócios ambiciosos', 'Enviar pedido', 'Gratuito e sem compromisso']) {
        expect(texto.includes(frase), `${p} ainda tem «${frase}»`).toBe(false);
      }
    }
  });

  it('as duas versões apontam uma para a outra (hreflang e seletor de língua)', () => {
    for (const [p, html] of Object.entries(HTML)) {
      if (p.endsWith('/404.html')) continue;
      expect(html, p).toContain('hreflang="pt-PT"');
      expect(html, p).toContain('hreflang="en"');
      const atual = p.startsWith('/en/') ? 'data-lang-en' : 'data-lang-pt';
      expect(html, p).toMatch(new RegExp(atual + '[^>]*aria-current="true"'));
    }
  });

  it('cada página tem título, descrição, canonical do domínio e a língua certa', () => {
    for (const [p, html] of Object.entries(HTML)) {
      expect(html, p).toMatch(p.startsWith('/en/') ? /<html lang="en">/ : /<html lang="pt-PT">/);
      expect(html, p).toMatch(/<title>[^<]{10,}<\/title>/);
      expect(html, p).toMatch(/<meta name="description" content="[^"]{50,}"/);
      expect(html, p).toContain(`<link rel="canonical" href="${DOMINIO}`);
    }
  });

  it('cada página tem exatamente um h1', () => {
    for (const [p, html] of Object.entries(HTML)) {
      expect(html.match(/<h1\b/g)?.length ?? 0, p).toBe(1);
    }
  });

  it('não ficou nada por preencher nem restos do design', () => {
    for (const [p, html] of Object.entries(HTML)) {
      const texto = html.replace(/<script[\s\S]*?<\/script>/g, '');
      for (const resto of ['{{', '/_blob/', 'kooka.example', 'data-on-click="send"', '[X]', '[link direto]', 'support.js']) {
        expect(texto.includes(resto), `${p} contém ${resto}`).toBe(false);
      }
    }
  });

  it('não há ids repetidos na mesma página', () => {
    for (const [p, html] of Object.entries(HTML)) {
      const lista = ids(html);
      const repetidos = lista.filter((id, i) => lista.indexOf(id) !== i);
      expect(repetidos, p).toEqual([]);
    }
  });
});

describe('ligações e ficheiros', () => {
  it('todas as âncoras (#...) e ligações internas têm destino', () => {
    const falhas: string[] = [];
    for (const [p, html] of Object.entries(HTML)) {
      for (const [, href] of html.matchAll(/\shref="([^"]+)"/g)) {
        if (/^(https?:|mailto:|tel:)/.test(href) || href === '#') continue;
        if (href.startsWith('#')) {
          if (!ids(html).includes(href.slice(1))) falhas.push(`${p} → ${href}`);
          continue;
        }
        const alvo = ficheiroDe(href);
        if (!existsSync(alvo)) { falhas.push(`${p} → ${href} (página não existe)`); continue; }
        const ancora = href.split('#')[1];
        if (ancora && alvo.endsWith('.html') && !ids(ler(alvo)).includes(ancora)) falhas.push(`${p} → ${href} (âncora)`);
      }
    }
    expect(falhas).toEqual([]);
  });

  it('todas as imagens e ficheiros referidos existem', () => {
    const falhas: string[] = [];
    for (const [p, html] of Object.entries(HTML)) {
      const refs = [
        ...[...html.matchAll(/\ssrc="(\/[^"]+)"/g)].map((m) => m[1]),
        ...[...html.matchAll(/url\((\/[^)]+)\)/g)].map((m) => m[1]),
        ...[...html.matchAll(/<link [^>]*href="(\/[^"]+\.(?:css|woff2|svg))"/g)].map((m) => m[1]),
      ];
      for (const r of refs) if (!existsSync(join(DIST, r))) falhas.push(`${p} → ${r}`);
    }
    expect(falhas).toEqual([]);
  });

  it('todas as imagens têm texto alternativo', () => {
    for (const [p, html] of Object.entries(HTML)) {
      const semAlt = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => !/\salt="/.test(t));
      expect(semAlt, p).toEqual([]);
    }
  });

  it('todos os botões "Pedir diagnóstico" levam à página do pedido, em cada língua', () => {
    for (const [pagina, destino] of [['/index.html', '/diagnostico/'], ['/en/index.html', '/en/diagnostico/']] as const) {
      const ctas = [...HTML[pagina].matchAll(/<a [^>]*data-cta="([^"]+)"[^>]*href="([^"]+)"|<a [^>]*href="([^"]+)"[^>]*data-cta="([^"]+)"/g)];
      expect(ctas.length, pagina).toBeGreaterThan(3);
      for (const m of ctas) expect(m[2] ?? m[3], pagina).toBe(destino);
    }
  });

  it('a Política de Privacidade está ligada no formulário e no rodapé de todas as páginas', () => {
    expect(HTML['/diagnostico/index.html']).toMatch(/<a href="\/privacidade\/" target="_blank"[^>]*>Política de Privacidade<\/a>/);
    expect(HTML['/en/diagnostico/index.html']).toMatch(/<a href="\/en\/privacidade\/" target="_blank"[^>]*>Privacy Policy<\/a>/);
    for (const [p, html] of Object.entries(HTML)) {
      const destino = p.startsWith('/en/') ? 'href="\\/en\\/privacidade\\/"' : 'href="\\/privacidade\\/"';
      expect(html, p).toMatch(new RegExp('<footer[\\s\\S]*' + destino + '[\\s\\S]*</footer>'));
    }
  });

  it('o sitemap e o robots.txt usam o domínio e deixam de fora a página de agradecimento', () => {
    const sitemap = ler(join(DIST, 'sitemap-0.xml'));
    expect(sitemap).toContain(`<loc>${DOMINIO}/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/diagnostico/</loc>`);
    expect(sitemap).not.toContain('obrigado');
    expect(sitemap).toContain(`<loc>${DOMINIO}/en/</loc>`);
    expect(ler(join(DIST, 'robots.txt'))).toContain(`Sitemap: ${DOMINIO}/sitemap-index.xml`);
  });
});

describe('formulário', () => {
  it('envia para /api/diagnostico os campos que o worker espera', () => {
    const html = HTML['/diagnostico/index.html'];
    expect(html).toMatch(/<form [^>]*method="post"[^>]*action="\/api\/diagnostico"/);
    const nomes = new Set([...html.matchAll(/\sname="([^"]+)"/g)].map((m) => m[1]));
    for (const n of ['negocio', 'website', 'sem_site', 'atividade', 'tarefa', 'nome', 'email', 'ligar', 'telemovel', 'empresa_site']) {
      expect(nomes.has(n), n).toBe(true);
    }
    const worker = ler(join(import.meta.dirname, '..', 'worker', 'diagnostico.ts'));
    const objetivos = [...html.matchAll(/class="fd-chip"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
    expect(objetivos).toHaveLength(6);
    for (const o of objetivos) expect(worker, `o worker não conhece "${o}"`).toContain(`'${o}'`);
  });
});

// Testes ao site gerado (pasta dist/). Correm depois de `npm run build`.
// Apanham o que costuma partir sem ninguém dar por isso: ligações e âncoras sem destino,
// imagens em falta, marcadores por preencher, SEO em falta, o formulário e o worker desalinhados.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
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
  HTML = Object.fromEntries(paginas().map((f) => ['/' + relative(DIST, f).replaceAll(sep, '/'), ler(f)]));
});

describe('páginas', () => {
  it('existem as páginas principais, em português e em inglês', () => {
    for (const p of ['/index.html', '/websites/index.html', '/automacoes/index.html', '/diagnostico/index.html', '/diagnostico/obrigado/index.html', '/proposta/index.html', '/proposta/obrigado/index.html', '/privacidade/index.html', '/404.html']) {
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

  // Regra de texto (12/12/2026): nunca «preço» (nem «price»); usa-se «investimento» ou «valor».
  // Vale para as páginas de serviços, para as perguntas frequentes e para o llms.txt. O resto da página inicial fica para outra tarefa.
  it('as páginas de serviços, as perguntas e o llms.txt não usam a palavra «preço» (nem «price»)', () => {
    const proibido = /pre[çc]os?\b|\bpric(e|es|ing)\b/i;
    const aVista = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    const perguntas = (html: string) => html.match(/<section id="perguntas"[\s\S]*?<\/section>/)?.[0] ?? '';
    const textos: Record<string, string> = {
      '/websites/': aVista(HTML['/websites/index.html']),
      '/en/websites/': aVista(HTML['/en/websites/index.html']),
      '/automacoes/': aVista(HTML['/automacoes/index.html']),
      '/en/automacoes/': aVista(HTML['/en/automacoes/index.html']),
      '/proposta/': aVista(HTML['/proposta/index.html']),
      '/en/proposta/': aVista(HTML['/en/proposta/index.html']),
      '/proposta/obrigado/': aVista(HTML['/proposta/obrigado/index.html']),
      '/en/proposta/obrigado/': aVista(HTML['/en/proposta/obrigado/index.html']),
      'perguntas da página inicial': perguntas(HTML['/index.html']),
      'perguntas da página inicial (EN)': perguntas(HTML['/en/index.html']),
      'llms.txt': ler(join(DIST, 'llms.txt')),
    };
    for (const [nome, texto] of Object.entries(textos)) {
      expect(texto.length, nome).toBeGreaterThan(500);
      expect(texto.match(proibido)?.[0], nome).toBeUndefined();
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

  it('o sitemap e o robots.txt usam o domínio e deixam de fora as páginas de agradecimento', () => {
    const sitemap = ler(join(DIST, 'sitemap-0.xml'));
    expect(sitemap).toContain(`<loc>${DOMINIO}/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/diagnostico/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/websites/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/en/websites/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/automacoes/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/en/automacoes/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/proposta/</loc>`);
    expect(sitemap).toContain(`<loc>${DOMINIO}/en/proposta/</loc>`);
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

// O pedido de proposta: o mesmo formulário em modo «proposta», os botões nos pacotes e os atalhos da página inicial.
describe('pedido de proposta', () => {
  const IDS = ['landing-page', 'website', 'website-completo', 'website-a-medida', 'automacao-simples', 'automacao-varios-passos', 'automacao-a-medida'];
  const formulario = (p: string) => HTML[p].match(/<section id="pedido"[\s\S]*?<\/section>/)?.[0] ?? '';
  const semEtiquetas = (s: string) => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  it('/proposta/ usa o mesmo formulário, em modo proposta, com os campos que o worker espera', () => {
    const html = formulario('/proposta/index.html');
    expect(html).toMatch(/<form [^>]*method="post"[^>]*action="\/api\/diagnostico"/);
    expect(html).toContain('data-modo="proposta"');
    expect(html).toMatch(/<input type="hidden" name="tipo" value="proposta">/);
    const nomes = new Set([...html.matchAll(/\sname="([^"]+)"/g)].map((m) => m[1]));
    for (const n of ['tipo', 'pacote', 'negocio', 'website', 'sem_site', 'atividade', 'tarefa', 'notas', 'nome', 'email', 'ligar', 'telemovel', 'empresa_site', 'tempo', 'lang']) {
      expect(nomes.has(n), n).toBe(true);
    }
    // os pacotes à escolha são os sete, pela ordem dos dois serviços, e o worker conhece-os todos
    expect([...html.matchAll(/type="radio" name="pacote" value="([^"]+)"/g)].map((m) => m[1])).toEqual(IDS);
    // a mesma proteção contra robôs do diagnóstico: a armadilha e o Turnstile
    expect(html).toContain('class="cf-turnstile');
    expect(html).toMatch(/name="empresa_site" tabindex="-1"/);
    // sem os objetivos do diagnóstico
    expect(html).not.toContain('fd-chip');
  });

  it('em modo proposta o formulário não fala do diagnóstico, nas duas línguas', () => {
    const pt = semEtiquetas(formulario('/proposta/index.html'));
    expect(pt).toContain('Pedir proposta');
    expect(pt).toContain('Que pacote queres?');
    expect(pt).toContain('Respondemos em 1 dia útil para marcar uma conversa de 20 minutos. A proposta com valor fechado vem a seguir.');
    expect(pt).not.toMatch(/diagn[óo]stico/i);
    const en = semEtiquetas(formulario('/en/proposta/index.html'));
    expect(en).toContain('Request a proposal');
    expect(en).not.toMatch(/audit|diagn/i);
    expect(HTML['/en/proposta/index.html']).toContain('name="lang" value="en"');
    // as páginas de agradecimento dizem o que acontece a seguir, sem diagnóstico
    expect(semEtiquetas(HTML['/proposta/obrigado/index.html'].match(/<main[\s\S]*?<\/main>/)![0])).toContain('Respondemos em 1 dia útil para marcar uma conversa de 20 minutos.');
    expect(semEtiquetas(HTML['/en/proposta/obrigado/index.html'].match(/<main[\s\S]*?<\/main>/)![0])).toContain('We reply within 1 working day to book a 20-minute call.');
  });

  it('o formulário do diagnóstico ficou como estava: sem pacotes, com o tipo «diagnostico»', () => {
    const html = formulario('/diagnostico/index.html');
    expect(html).toMatch(/<input type="hidden" name="tipo" value="diagnostico">/);
    expect(html).toContain('class="fd call fs0"');
    expect(html).not.toContain('name="pacote"');
    expect(html).not.toContain('name="notas"');
    expect(semEtiquetas(html)).toContain('Diagnóstico gratuito');
    expect(semEtiquetas(html)).not.toContain('Pedir proposta');
  });

  it('/proposta/ não está no menu nem no rodapé, e a página é indexável', () => {
    for (const p of ['/index.html', '/websites/index.html', '/automacoes/index.html', '/diagnostico/index.html']) {
      const menus = [...HTML[p].matchAll(/<(header|nav|footer)[\s\S]*?<\/\1>/g)].map((m) => m[0]).join('');
      expect(menus.length, p).toBeGreaterThan(0);
      expect(menus, p).not.toContain('/proposta/');
    }
    expect(HTML['/proposta/index.html']).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    expect(HTML['/proposta/obrigado/index.html']).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  it('cada pacote de /websites/ e de /automacoes/ tem o botão «Pedir proposta» para o seu pacote', () => {
    for (const [pagina, ids] of [['/websites/index.html', IDS.slice(0, 4)], ['/automacoes/index.html', IDS.slice(4)]] as const) {
      for (const [p, prefixo, texto] of [[pagina, '', 'Pedir proposta'], ['/en' + pagina, '/en', 'Request a proposal']] as const) {
        const cartoes = HTML[p].match(/<ul class="ws-pcs[\s\S]*?<p class="ws-nota"/)![0].split('<li class="ws-pc').slice(1);
        expect(cartoes, p).toHaveLength(ids.length);
        cartoes.forEach((cartao, i) => {
          const botoes = [...cartao.matchAll(/<a class="[^"]*\bws-pc-cta\b[^"]*"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
          expect(botoes, `${p}: pacote ${ids[i]}`).toHaveLength(1);
          expect(botoes[0][1]).toBe(`${prefixo}/proposta/?pacote=${ids[i]}`);
          expect(botoes[0][2]).toBe(texto);
        });
        // o botão principal (azul) só no pacote em destaque; nos outros, o secundário
        expect(cartoes.filter((c) => /<a class="k-btn [^"]*\bws-pc-cta\b/.test(c)), p).toHaveLength(1);
        expect(cartoes.filter((c) => /<a class="k-btn2 [^"]*\bws-pc-cta\b/.test(c)), p).toHaveLength(ids.length - 1);
      }
    }
  });

  it('níveis de controlo (/automacoes/): três separadores, cada um com a sua explicação, nas duas línguas', () => {
    for (const p of ['/automacoes/index.html', '/en/automacoes/index.html']) {
      const sec = HTML[p].match(/<section id="controlo"[\s\S]*?<\/section>/)![0];
      const separadores = [...sec.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
      expect(separadores, p).toHaveLength(3);
      expect(separadores.filter((s) => s.includes('aria-selected="true"')), p).toHaveLength(1);
      separadores.forEach((s, i) => {
        const painel = s.match(/aria-controls="([^"]+)"/)![1];
        const nome = s.match(/ id="([^"]+)"/)![1];
        expect(sec, `${p}: nível ${i + 1}`).toMatch(new RegExp(`<div[^>]*role="tabpanel"[^>]*id="${painel}"[^>]*aria-labelledby="${nome}"|<div[^>]*aria-labelledby="${nome}"[^>]*id="${painel}"|<div[^>]*id="${painel}"[^>]*aria-labelledby="${nome}"`));
      });
      // cada explicação tem texto a sério (não ficou vazia nem por traduzir)
      const textos = [...sec.matchAll(/<p class="au-nv-dt">([^<]+)<\/p>/g)].map((m) => m[1]);
      expect(textos, p).toHaveLength(3);
      textos.forEach((t) => expect(t.length, p).toBeGreaterThan(120));
      expect(sec.match(/class="au-rg-l/g), p).toHaveLength(3);
    }
    expect(HTML['/en/automacoes/index.html']).toContain('Level 2 of 3');
  });

  it('há um só botão no site: o componente Botao.astro (ninguém desenha botões à parte)', () => {
    const pasta = join(import.meta.dirname, '..', 'src', 'components');
    for (const f of readdirSync(pasta).filter((n) => n.endsWith('.astro') && n !== 'Botao.astro')) {
      // nenhum outro componente escreve as classes do botão à mão
      expect(ler(join(pasta, f)), f).not.toMatch(/class(:list)?=["{][^>]*\bk-(btn2?|btnnav|mega)\b/);
    }
    // e no site gerado nenhum botão traz o aspeto escrito no próprio elemento (só a margem pode ir no style)
    for (const [p, html] of Object.entries(HTML)) {
      for (const m of html.matchAll(/<(?:a|button) class="[^"]*\bk-btn2?\b[^"]*"[^>]*>/g)) {
        const estilo = m[0].match(/ style="([^"]*)"/)?.[1] ?? '';
        expect(estilo, `${p}: ${m[0]}`).toMatch(/^(margin-top: \d+px)?$/);
      }
    }
  });

  it('página inicial: um só botão no topo, a ligação para os pacotes por baixo, e os botões dos pacotes fora da secção presa', () => {
    for (const [p, prefixo] of [['/index.html', ''], ['/en/index.html', '/en']] as const) {
      const topo = HTML[p].match(/<section id="topo"[\s\S]*?<\/section>/)![0];
      expect(topo.match(/class="k-btn"/g), p).toHaveLength(1);
      expect(topo, p).toContain(`href="${prefixo}/diagnostico/"`);
      expect(topo, p).toContain(`href="${prefixo}/websites/#pacotes"`);
      // o Peça a peça acaba antes dos botões: ficam fora da secção que prende a página no telemóvel
      const pecas = HTML[p].match(/<section id="servicos" class="pp"[\s\S]*?<\/section>/)![0];
      expect(pecas, p).not.toContain('pp-fim');
      expect(pecas, p).toContain('pp-xl'); // a ligação «Ver o que automatizamos» continua lá
      const depois = HTML[p].slice(HTML[p].indexOf(pecas) + pecas.length);
      expect(depois.trimStart().startsWith('<div class="pp-fim"'), p).toBe(true);
      const fim = depois.slice(0, depois.indexOf('<section'));
      expect([...fim.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), p).toEqual([`${prefixo}/websites/#pacotes`, `${prefixo}/automacoes/#pacotes`, `${prefixo}/diagnostico/`]);
    }
  });

  it('/websites/: «O que entra em cada pacote» vem logo a seguir ao topo, com as oito peças da página inicial e um estado por pacote', async () => {
    const { PECAS } = await import('../src/data/pecas');
    const { PACOTES, PACOTES_COMPARADOS, PECAS_POR_PACOTE } = await import('../src/data/websites');
    const html = HTML['/websites/index.html'];
    // ordem da página: topo → peças → pacotes → planos → como funciona → perguntas
    const ordem = ['id="topo"', 'id="pecas"', 'id="pacotes"', 'id="planos"'].map((s) => html.indexOf(s));
    expect(ordem.every((p) => p > 0)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
    expect(html).toMatch(/<p class="ws-ver"><a class="k-cd" href="#pacotes">Ver valores/);
    const sec = html.match(/<section id="pecas"[\s\S]*?<\/section>/)![0];
    // abre no Website completo, com os três pacotes no interruptor
    expect(sec).toMatch(/<section id="pecas"[^>]*class="[^"]*\bp2\b/);
    expect([...sec.matchAll(/class="k-seg(?: on)?"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['Landing page', 'Website', 'Website completo']);
    expect(PACOTES_COMPARADOS.map((id) => PACOTES.find((p) => p.id === id)?.nome)).toEqual(['Landing page', 'Website', 'Website completo']);
    // as mesmas oito peças e frases da página inicial
    const inicio = HTML['/index.html'];
    for (const peca of PECAS) {
      expect(sec, peca.nome).toContain(`<span class="kk-inc-t">${peca.nome}</span>`);
      expect(sec, peca.nome).toContain(peca.texto);
      expect(inicio, peca.nome).toContain(peca.texto);
      expect(PECAS_POR_PACOTE[peca.id], peca.nome).toHaveLength(3);
    }
    // oito peças em acordeão (a primeira aberta), cada uma com um estado por pacote e o seu desenho
    expect((sec.match(/class="kk-inc wq-p/g) ?? []).length).toBe(8);
    expect((sec.match(/class="wq-b" aria-expanded="true"/g) ?? []).length).toBe(1);
    expect((sec.match(/<span class="wq-m">/g) ?? []).length).toBe(8);
    expect((sec.match(/<span class="wq-s wq-s\d wq-(sim|base|nao)"/g) ?? []).length).toBe(24);
    expect((sec.match(/class="kk-as[^"]*" data-k-c="\d"/g) ?? []).length).toBe(8);
    expect(sec).toContain('Carrega em cada peça para saberes mais.');
    // a tabela e os cartões dizem o mesmo
    const inclui = (id: string) => (PACOTES.find((p) => p.id === id)!.inclui ?? []).join(' | ');
    expect(PECAS_POR_PACOTE['kit-visual'].map((e) => e.estado)).toEqual(['nao', 'sim', 'sim']);
    expect(inclui('website')).toContain('Kit Visual');
    expect(inclui('landing-page')).not.toContain('Kit Visual');
    expect(PECAS_POR_PACOTE.automacoes.map((e) => e.estado)).toEqual(['nao', 'nao', 'sim']);
    expect(inclui('website-completo')).toContain('com IA');
    expect(inclui('website')).not.toContain('Emails automáticos');
    expect(PECAS_POR_PACOTE.geo.map((e) => e.estado)).toEqual(['nao', 'sim', 'sim']);
    expect(inclui('website')).toContain('GEO');
    expect(inclui('landing-page')).not.toContain('GEO');
    expect(inclui('landing-page')).toContain('Bases de SEO e Google Business ligado');
    expect(PECAS_POR_PACOTE.seo[0].estado).toBe('base');
    expect(PECAS_POR_PACOTE['google-business'][0]).toEqual({ estado: 'base', nota: 'ligado' });
    // em inglês
    const en = HTML['/en/websites/index.html'];
    expect(en).toContain('What goes into each package.');
    expect(en).toContain('Complete website');
    expect(en).not.toContain('Website completo');
  });

  it('o pacote em destaque é o Website completo («O que recomendamos»), com a linha do plano Crescimento', () => {
    const html = HTML['/websites/index.html'];
    const cartoes = [...html.matchAll(/<li class="ws-pc[^"]*"[\s\S]*?<\/li>\s*(?=<li class="ws-pc|<\/ul>)/g)].map((m) => m[0]);
    const emDestaque = cartoes.filter((c) => /^<li class="[^"]*\bws-pc-on\b/.test(c));
    expect(emDestaque).toHaveLength(1);
    expect(emDestaque[0]).toContain('Website completo</h3>');
    expect(emDestaque[0]).toContain('O que recomendamos');
    expect(emDestaque[0]).toContain('Recomendado com o plano Crescimento.');
    expect(html).not.toContain('que capta clientes<');
    expect(html).not.toContain('Para a maioria das PME');
    expect(html).toContain('Recomendado com o Website completo');
  });

  it('página inicial: a secção de IA leva às automações, a pergunta do custo leva aos planos e o menu já não tem «IA»', () => {
    for (const [p, prefixo] of [['/index.html', ''], ['/en/index.html', '/en']] as const) {
      const html = HTML[p];
      const ia = html.match(/<section id="ia"[\s\S]*?<\/section>/)![0];
      expect(ia, p).toMatch(new RegExp(`<a class="k-btn"[^>]*data-cta="ia"[\\s\\S]*<a class="k-btn2 k-btn2-esc" href="${prefixo}/automacoes/"`));
      expect(html, p).toContain(`href="${prefixo}/websites/#planos"`);
      const nav = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? html.match(/class="k-nav[\s\S]*?<\/nav>\s*<\/div>/)?.[0] ?? '';
      expect(nav.length, p).toBeGreaterThan(0);
      expect(nav, p).not.toMatch(/href="[^"]*#ia"/);
      const rodape = html.match(/<footer[\s\S]*?<\/footer>/)![0];
      expect(rodape, p).not.toMatch(/href="[^"]*#ia"/);
      expect(html, p).toContain('id="ia"');
    }
  });

  it('/websites/ diz que as automações se juntam a qualquer pacote, com ligação à página delas', () => {
    expect(HTML['/websites/index.html']).toContain('Também queres <a class="k-cd" href="/automacoes/">automatizar</a>? As automações juntam-se a qualquer pacote; o diagnóstico diz-te quais fazem sentido.');
    expect(HTML['/en/websites/index.html']).toContain('Also want to <a class="k-cd" href="/en/automacoes/">automate</a>? Automations can be added to any package; the audit tells you which ones make sense.');
  });
});

describe('dados estruturados (schema.org)', () => {
  // Texto como uma pessoa o lê: sem etiquetas, entidades trocadas e espaços juntos.
  const visivel = (s: string) =>
    s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  const grafo = (p: string) => {
    const blocos = [...HTML[p].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(blocos.length, `${p}: um só bloco JSON-LD`).toBe(1);
    const dados = JSON.parse(blocos[0][1]);
    expect(dados['@context']).toBe('https://schema.org');
    return dados['@graph'] as Record<string, any>[];
  };
  const no = (p: string, tipo: string) => grafo(p).find((n) => n['@type'] === tipo);
  const vazios = (v: unknown, caminho = ''): string[] =>
    v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0)
      ? [caminho]
      : typeof v === 'object'
        ? Object.entries(v as object).flatMap(([k, x]) => vazios(x, `${caminho}.${k}`))
        : [];

  it('todas as páginas têm a mesma organização e o site da sua língua, sem campos vazios', () => {
    for (const p of Object.keys(HTML)) {
      const en = p.startsWith('/en/');
      const org = no(p, 'Organization')!;
      expect(org['@id'], p).toBe(`${DOMINIO}/#organization`);
      expect(org.name, p).toBe('KOOKA Digital');
      expect(org.url, p).toBe(`${DOMINIO}/`);
      expect(org.address, p).toEqual({ '@type': 'PostalAddress', addressLocality: 'Lisboa', addressCountry: 'PT' });
      expect(org.contactPoint.telephone, p).toMatch(/^\+351\d{9}$/);
      expect(org.founder.map((f: any) => f.name), p).toEqual(['Francisco Pais', 'Diogo Barbosa dos Santos']);
      expect(org.makesOffer, p).toHaveLength(3);
      expect(org.sameAs, `${p}: a organização ainda não tem perfis próprios`).toBeUndefined();
      const site = no(p, 'WebSite')!;
      expect(site.url, p).toBe(en ? `${DOMINIO}/en/` : `${DOMINIO}/`);
      expect(site.inLanguage, p).toBe(en ? 'en' : 'pt-PT');
      expect(site.publisher, p).toEqual({ '@id': org['@id'] });
      expect(vazios(grafo(p)), p).toEqual([]);
    }
  });

  it('em inglês, os textos dos dados estruturados estão traduzidos', () => {
    const pt = no('/index.html', 'Organization')!;
    const en = no('/en/index.html', 'Organization')!;
    for (const campo of ['description', 'disambiguatingDescription']) expect(en[campo], campo).not.toBe(pt[campo]);
    expect(en.founder[0].jobTitle).toBe('Designer and project manager');
    expect(en.makesOffer[0].name).toBe('Complete website');
    expect(en.makesOffer[1].priceSpecification.unitText).toBe('month');
  });

  it('a FAQPage existe só onde há perguntas e diz o mesmo que está à vista, palavra por palavra', () => {
    for (const p of Object.keys(HTML)) {
      const faq = no(p, 'FAQPage');
      // só a secção das perguntas: a página de websites tem outros <details> (o «O que inclui» de cada pacote)
      const seccao = HTML[p].match(/<section id="perguntas"[\s\S]*?<\/section>/)?.[0];
      if (!seccao) {
        expect(faq, p).toBeUndefined();
        continue;
      }
      const aVista = [...seccao.matchAll(/<details\b[\s\S]*?<summary[^>]*><span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g)]
        .map((m) => ({ pergunta: visivel(m[1]), resposta: visivel(m[2]) }));
      expect(aVista.length, p).toBeGreaterThanOrEqual(5);
      expect(
        faq!.mainEntity.map((q: any) => ({ pergunta: q.name, resposta: q.acceptedAnswer.text })),
        p
      ).toEqual(aVista);
    }
  });

  it('a página de websites tem um Service com um catálogo: uma oferta por pacote e por plano, com os valores em EUR', () => {
    const pt = no('/websites/index.html', 'Service')!;
    const en = no('/en/websites/index.html', 'Service')!;
    expect(pt.url).toBe(`${DOMINIO}/websites/`);
    expect(en.url).toBe(`${DOMINIO}/en/websites/`);
    expect(pt.provider).toEqual({ '@id': `${DOMINIO}/#organization` });
    expect(pt.hasOfferCatalog['@type']).toBe('OfferCatalog');
    const ofertas = (s: any) => s.hasOfferCatalog.itemListElement as any[];
    expect(ofertas(pt).map((o) => o.name)).toEqual(['Landing page', 'Website', 'Website completo', 'À medida', 'Plano Essencial', 'Plano Crescimento']);
    // investimento mínimo de cada pacote; o pacote à medida não tem valor
    expect(ofertas(pt).slice(0, 4).map((o) => o.priceSpecification?.minPrice)).toEqual([500, 1000, 2000, undefined]);
    // planos: valor por mês e por ano
    expect(ofertas(pt).slice(4).map((o) => o.priceSpecification.map((v: any) => v.price))).toEqual([[80, 800], [200, 2000]]);
    for (const o of ofertas(pt)) for (const v of [o.priceSpecification ?? []].flat()) expect(v.priceCurrency, o.name).toBe('EUR');
    // em inglês: os mesmos valores, com os textos traduzidos
    expect(ofertas(en).map((o) => o.name)).toEqual(['Landing page', 'Website', 'Complete website', 'Custom', 'Essential plan', 'Growth plan']);
    expect(ofertas(en).map((o) => o.priceSpecification)).toEqual(
      ofertas(pt).map((o) => JSON.parse(JSON.stringify(o.priceSpecification ?? null).replaceAll('"mês"', '"month"').replaceAll('"ano"', '"year"')) ?? undefined)
    );
    expect(en.name).toBe('Website design');
    expect(en.description).not.toBe(pt.description);
    // o que está à vista bate certo com os dados: os valores dos cartões
    for (const [p, valores] of [['/websites/index.html', ['500 €', '1.000 €', '2.000 €', '80 €', '800 €', '200 €']], ['/en/websites/index.html', ['€500', '€1,000', '€2,000', '€80', '€800', '€200']]] as const) {
      for (const v of valores) expect(HTML[p], `${p}: ${v}`).toContain(`>${v}<`);
    }
    // só as páginas de serviços têm um Service
    expect(no('/index.html', 'Service')).toBeUndefined();
  });

  it('a página de automações tem um Service com uma oferta por pacote: montagem e mensalidade mínimas, em EUR', () => {
    const pt = no('/automacoes/index.html', 'Service')!;
    const en = no('/en/automacoes/index.html', 'Service')!;
    expect(pt.url).toBe(`${DOMINIO}/automacoes/`);
    expect(en.url).toBe(`${DOMINIO}/en/automacoes/`);
    expect(pt.provider).toEqual({ '@id': `${DOMINIO}/#organization` });
    const ofertas = (s: any) => s.hasOfferCatalog.itemListElement as any[];
    expect(ofertas(pt).map((o) => o.name)).toEqual(['Automação simples', 'Automação com vários passos', 'Sistema à medida']);
    expect(ofertas(en).map((o) => o.name)).toEqual(['Simple automation', 'Multi-step automation', 'Custom system']);
    // montagem (uma vez) e mensalidade (por mês): os valores mínimos de cada pacote
    expect(ofertas(pt).map((o) => o.priceSpecification.map((v: any) => v.minPrice))).toEqual([[200, 29], [400, 49], [800, 99]]);
    expect(ofertas(en).map((o) => o.priceSpecification.map((v: any) => v.minPrice))).toEqual([[200, 29], [400, 49], [800, 99]]);
    for (const o of [...ofertas(pt), ...ofertas(en)]) for (const v of o.priceSpecification) expect(v.priceCurrency, o.name).toBe('EUR');
    expect(ofertas(en)[0].priceSpecification.map((v: any) => v.name)).toEqual(['Setup', 'Monthly fee']);
    expect(ofertas(en)[0].priceSpecification[1].unitText).toBe('month');
    expect(en.name).toBe('AI automations');
    expect(en.description).not.toBe(pt.description);
    // o que está à vista bate certo com os dados: a montagem em grande e a mensalidade em cada cartão
    for (const [p, valores] of [['/automacoes/index.html', ['200 €', '400 €', '800 €', 'a partir de 29 €/mês', 'a partir de 49 €/mês', 'a partir de 99 €/mês']], ['/en/automacoes/index.html', ['€200', '€400', '€800', 'from €29/month', 'from €49/month', 'from €99/month']]] as const) {
      for (const v of valores) expect(HTML[p], `${p}: ${v}`).toContain(`>${v}<`);
    }
  });

  it('a página de automações não promete o que não deve: sem clientes a usar, sem certificações, sem jargão', () => {
    for (const p of ['/automacoes/index.html', '/en/automacoes/index.html']) {
      const texto = HTML[p].replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
      for (const proibido of [/\bworkflows?\b/i, /\bprompts?\b/i, /\bLLM\b/, /\bagentes?\b/i, /\bagents?\b/i, /RGPD|GDPR/, /certifica/i, /certified/i]) {
        expect(texto.match(proibido)?.[0], `${p}: ${proibido}`).toBeUndefined();
      }
    }
    // o exemplo já construído diz onde foi testado, e o estudo diz que é dos EUA
    expect(HTML['/automacoes/index.html']).toContain('Construímos e testámos esta automação com os pedidos de diagnóstico da própria KOOKA.');
    expect(HTML['/automacoes/index.html']).toMatch(/estudo de 2011 com 2\.241 empresas dos EUA \(Harvard Business Review\)/);
  });

  it('exemplos de /automacoes/: o «Como funciona» é o percurso desenhado, sem seletor de versões nem a frase do problema', () => {
    for (const p of ['/automacoes/index.html', '/en/automacoes/index.html']) {
      expect(HTML[p].match(/<ol class="af">/g), p).toHaveLength(4);
      for (const marca of ['data-versao', 'au-vs', 'class="au-fl"', 'data-au-vs', 'au-ex-p']) expect(HTML[p], `${p}: ${marca}`).not.toContain(marca);
    }
    // a frase do problema continua nos dados, mas não na página
    expect(HTML['/automacoes/index.html']).not.toContain('Quem pede um orçamento raramente diz tudo');
  });

  it('cada página tem canonical para si própria e hreflang pt-PT, en e x-default entre as duas versões', () => {
    for (const [p, html] of Object.entries(HTML)) {
      if (p.endsWith('/404.html')) continue;
      const caminho = p.replace(/index\.html$/, '').replace(/\.html$/, '/');
      const pt = caminho.replace(/^\/en\//, '/');
      expect(html, p).toContain(`<link rel="canonical" href="${DOMINIO}${caminho}">`);
      expect(html, p).toContain(`<link rel="alternate" hreflang="pt-PT" href="${DOMINIO}${pt}">`);
      expect(html, p).toContain(`<link rel="alternate" hreflang="en" href="${DOMINIO}/en${pt}">`);
      expect(html, p).toContain(`<link rel="alternate" hreflang="x-default" href="${DOMINIO}${pt}">`);
    }
  });
});

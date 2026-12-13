import { expect, test, type Page } from '@playwright/test';

// Falha o teste se houver erros na consola ou pedidos que falhem.
function vigiarErros(page: Page) {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push('erro de script: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push('consola: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/')) erros.push(`${r.status()} ${r.url()}`); });
  return erros;
}

// O script do Turnstile vem da Cloudflare e só funciona no domínio verdadeiro: nos testes é
// trocado por uma versão falsa que põe um token no formulário, como o verdadeiro faria.
test.beforeEach(async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `window.turnstile = { reset() {} };
      document.querySelectorAll('.cf-turnstile').forEach((el) => {
        const i = document.createElement('input');
        i.type = 'hidden'; i.name = 'cf-turnstile-response'; i.value = 'token-de-teste';
        el.appendChild(i);
      });`,
  }));
});

const telemovel = (page: Page) => (page.viewportSize()?.width ?? 1440) < 700;

test('a página inicial abre sem erros e mostra as secções', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Websites');
  for (const id of ['projetos', 'em-sintonia', 'servicos', 'ia', 'processo', 'quem-somos', 'perguntas', 'diagnostico']) {
    await expect(page.locator('#' + id)).toBeAttached();
  }
  // percorre a página toda (dispara as animações) e confirma que nada sai fora do ecrã na horizontal
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) await page.evaluate((y) => window.scrollTo(0, y), y);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  expect(erros).toEqual([]);
});

test('menu: no telemóvel abre o ☰, no computador os links estão à vista', async ({ page }) => {
  await page.goto('/');
  if (telemovel(page)) {
    await expect(page.locator('.k-links')).toBeHidden();
    await page.locator('.k-mb').click();
    await expect(page.locator('.k-mb')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.k-mp a', { hasText: 'IA' }).click();
    await expect(page.locator('.k-mb')).toHaveAttribute('aria-expanded', 'false');
  } else {
    await expect(page.locator('.k-mb')).toBeHidden();
    // Projetos, IA, Quem somos e as duas páginas do menu «Serviços»
    await expect(page.locator('.k-links a')).toHaveCount(5);
    await page.locator('.k-links a', { hasText: 'IA' }).click();
  }
  await expect(page).toHaveURL(/#ia$/);
});

test('interações da página inicial', async ({ page }) => {
  await page.goto('/');
  // Hoje / Com a KOOKA
  await page.locator('.k-seg').nth(1).click();
  await expect(page.locator('.k-mess')).toHaveClass(/tidy/);
  // Peça a peça: ir à peça 6 (GEO)
  await page.locator('.pp-it[data-k-c="5"]').click();
  await expect(page.locator('.pp-it[data-k-c="5"]')).toHaveClass(/\bon\b/);
  await expect(page.locator('.kk-as[data-k-c="5"]')).toHaveClass(/\bon\b/);
  // o desenho está no sítio certo: palco no computador, dentro do item no telemóvel
  const pai = await page.locator('.kk-as[data-k-c="5"]').evaluate((e) => e.parentElement!.className);
  expect(pai).toContain(telemovel(page) ? 'pp-pan' : 'pp-stage');
  // cinco passos
  await page.locator('#processo .pr-st[data-k-s="3"]').click();
  await expect(page.locator('#processo .pr-wrap')).toHaveClass(/\bp3\b/);
  // quem somos
  await page.locator('#quem-somos .sb-c-f').click();
  await expect(page.locator('#quem-somos')).toHaveClass(/v-f/);
  // no telemóvel a vista do Francisco é um modal: fecha-se antes de continuar
  await page.locator('#quem-somos .sb-t-f .sb-back').click();
  await expect(page.locator('#quem-somos')).toHaveClass(/v-duo/);
  // perguntas: abre uma resposta
  const pergunta = page.locator('#perguntas details').nth(1);
  await pergunta.locator('summary').click();
  await expect(pergunta).toHaveAttribute('open', '');
});

test('formulário: valida cada passo e envia', async ({ page }) => {
  const erros = vigiarErros(page);
  let enviado: any = null;
  await page.route('**/api/diagnostico', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/diagnostico/');
  const fd = page.locator('.fd');

  // passo 1: não avança sem o nome do negócio
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs0\b/);
  await page.fill('[name=negocio]', 'Contabilidade Ribeiro');
  await page.locator('.fd-ck').click(); // ainda não tem website
  await page.fill('[name=atividade]', 'contabilidade, em Cascais');
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);

  // passo 2
  await page.locator('.fd-chip', { hasText: 'Aparecer no Google' }).click();
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs2\b/);

  // passo 3: com a chamada ligada, o telemóvel é obrigatório
  await page.fill('[name=nome]', 'Ana Ribeiro');
  await page.fill('[name=email]', 'ana@exemplo.pt');
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/telerr/);
  await expect(page.locator('.fd-tele')).toBeVisible();
  expect(enviado).toBeNull();

  await page.fill('[name=telemovel]', '912 345 678');
  await expect(fd).not.toHaveClass(/telerr/);
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/\bsent\b/);
  await expect(page.locator('.fd-ok')).toBeVisible();

  expect(enviado).toMatchObject({
    negocio: 'Contabilidade Ribeiro', sem_site: 'sim', atividade: 'contabilidade, em Cascais',
    objetivos: ['Aparecer no Google'], nome: 'Ana Ribeiro', email: 'ana@exemplo.pt', ligar: 'sim', telemovel: '912 345 678',
  });
  // anti-robôs: o token do Turnstile e o tempo desde que a página abriu seguem com o pedido
  expect(enviado['cf-turnstile-response']).toBe('token-de-teste');
  expect(typeof enviado.tempo).toBe('number');
  expect(erros).toEqual([]);
});

test('formulário: sem chamada não pede o telemóvel; se o envio falhar, mostra o erro', async ({ page }) => {
  await page.route('**/api/diagnostico', (route) => route.fulfill({ status: 502, json: { ok: false, mensagem: 'Não conseguimos registar o teu pedido.' } }));
  await page.goto('/diagnostico/');
  await page.fill('[name=negocio]', 'Padaria Sol');
  await page.fill('[name=website]', 'padariasol.pt');
  await page.locator('.fd-s0 .k-btn').click();
  await page.locator('.fd-s1 .k-btn').click();
  await page.fill('[name=nome]', 'Rui Sol');
  await page.fill('[name=email]', 'rui@padariasol.pt');
  await page.locator('.fd-call').click();
  await expect(page.locator('.fd-call')).toHaveAttribute('aria-checked', 'false');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('.fd-err')).toContainText('Não conseguimos registar');
  await expect(page.locator('.fd')).not.toHaveClass(/\bsent\b/);
});

test('página de websites: abre sem erros, mostra os pacotes e troca os planos entre mês e ano', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/websites/');
  await expect(page.locator('h1')).toContainText('Websites');
  await expect(page.locator('#pacotes .ws-pc')).toHaveCount(4);
  for (const id of ['pacotes', 'planos', 'como-funciona', 'perguntas', 'diagnostico']) {
    await expect(page.locator('#' + id)).toBeAttached();
  }
  // percorre a página toda e confirma que nada sai fora do ecrã na horizontal
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) await page.evaluate((y) => window.scrollTo(0, y), y);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);

  // planos: à partida o valor por mês; o botão «Por ano» troca-o pelo valor por ano
  const essencial = page.locator('#planos .ws-pl').first();
  await expect(essencial.locator('.ws-pl-num:visible')).toHaveText('80 €');
  await page.locator('#planos .k-seg', { hasText: 'Por ano' }).click();
  await expect(page.locator('#planos')).toHaveClass(/\bano\b/);
  await expect(page.locator('#planos .k-seg').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(essencial.locator('.ws-pl-num:visible')).toHaveText('800 €');
  await page.locator('#planos .k-seg', { hasText: 'Por mês' }).click();
  await expect(essencial.locator('.ws-pl-num:visible')).toHaveText('80 €');
  expect(erros).toEqual([]);
});

test('página de websites: o «O que inclui» e os botões funcionam só com o teclado', async ({ page }) => {
  await page.goto('/websites/');
  // «O que inclui» do pacote Website: Enter abre, Enter fecha
  const inclui = page.locator('#pacotes details').nth(1);
  await inclui.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(inclui).toHaveAttribute('open', '');
  await expect(inclui.locator('li').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(inclui).not.toHaveAttribute('open', '');
  // Por mês / Por ano com a barra de espaços
  await page.locator('#planos .k-seg').nth(1).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#planos')).toHaveClass(/\bano\b/);
  // o Tab chega ao botão final
  await page.locator('#diagnostico .k-mega').focus();
  await expect(page.locator('#diagnostico .k-mega')).toBeFocused();
});

test('«Serviços» na navegação: um menu com as duas páginas (no telemóvel, as duas à vista no ☰)', async ({ page }) => {
  const links = telemovel(page) ? '.k-mp a' : '.k-srvm a';
  // abre o menu: no telemóvel o ☰, no computador o botão «Serviços»
  const abrir = async () => {
    if (telemovel(page)) return page.locator('.k-mb').click();
    await page.locator('.k-srvb').click();
    await expect(page.locator('.k-srvb')).toHaveAttribute('aria-expanded', 'true');
  };
  await page.goto('/');
  await abrir();
  await expect(page.locator(links, { hasText: 'Websites' })).toBeVisible();
  await expect(page.locator(links, { hasText: 'Automações' })).toBeVisible();
  await page.locator(links, { hasText: 'Websites' }).click();
  await expect(page).toHaveURL(/\/websites\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Websites/);
  await abrir();
  await page.locator(links, { hasText: 'Automações' }).click();
  await expect(page).toHaveURL(/\/automacoes\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Automações/);
  // em inglês, as mesmas ligações levam às páginas inglesas
  await page.goto('/en/');
  await abrir();
  await page.locator(links, { hasText: 'Automations' }).click();
  await expect(page).toHaveURL(/\/en\/automacoes\/$/);
  await expect(page.locator('h1')).toContainText('with AI');
  await abrir();
  await page.locator(links, { hasText: 'Websites' }).click();
  await expect(page).toHaveURL(/\/en\/websites\/$/);
  await expect(page.locator('h1')).toContainText('clear investment');
});

test('menu «Serviços» só com o teclado: Enter abre, Tab chega às ligações, Esc fecha', async ({ page }) => {
  test.skip(telemovel(page), 'no telemóvel as ligações estão no menu ☰');
  await page.goto('/');
  const botao = page.locator('.k-srvb');
  await botao.focus();
  await page.keyboard.press('Enter');
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.locator('.k-srvm a').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.k-srvm a').nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
  await expect(botao).toBeFocused();
  // com o foco fora do menu, fecha sozinho
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
  // e a ligação segue com Enter
  await botao.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/automacoes\/$/);
});

test('página de automações: abre sem erros, mostra os exemplos e os pacotes, e funciona só com o teclado', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/automacoes/');
  await expect(page.locator('h1')).toContainText('com IA');
  await expect(page.locator('#controlo .au-nv > li')).toHaveCount(3);
  await expect(page.locator('#exemplos .au-ex')).toHaveCount(4);
  await expect(page.locator('#pacotes .ws-pc')).toHaveCount(3);
  for (const id of ['controlo', 'exemplos', 'pacotes', 'como-comecamos', 'perguntas', 'diagnostico']) {
    await expect(page.locator('#' + id)).toBeAttached();
  }
  // percorre a página toda (dispara as animações dos exemplos) e confirma que nada sai fora do ecrã na horizontal
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) await page.evaluate((y) => window.scrollTo(0, y), y);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  await expect(page.locator('#exemplos .k-ex.go')).toHaveCount(4);
  // cada exemplo liga ao seu pacote
  await page.locator('#exemplo-pedidos .au-pac a').click();
  await expect(page).toHaveURL(/#pacotes$/);
  // «O que inclui» do pacote em destaque: Enter abre, Enter fecha
  const inclui = page.locator('#pacotes details').nth(1);
  await inclui.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(inclui).toHaveAttribute('open', '');
  await expect(inclui.locator('li').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(inclui).not.toHaveAttribute('open', '');
  // o Tab chega ao botão final
  await page.locator('#diagnostico .k-mega').focus();
  await expect(page.locator('#diagnostico .k-mega')).toBeFocused();
  expect(erros).toEqual([]);
});

test('o seletor de língua troca entre português e inglês', async ({ page }) => {
  await page.goto('/');
  await page.locator('.k-lang .k-langb').click();
  await expect(page.locator('.k-lang')).toHaveClass(/open/);
  await page.locator('.k-langl', { hasText: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('h1')).toContainText('done right');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // e de volta ao português
  await page.locator('.k-lang .k-langb').click();
  await page.locator('.k-langl', { hasText: 'Português' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('h1')).toContainText('completos');
});

test('a página 404 responde', async ({ page }) => {
  const r = await page.goto('/esta-pagina-nao-existe/');
  expect(r?.status()).toBe(404);
  await expect(page.locator('h1')).toContainText('não existe');
});

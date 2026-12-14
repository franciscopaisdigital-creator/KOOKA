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
    await page.locator('.k-mp a', { hasText: 'Quem somos' }).click();
    await expect(page.locator('.k-mb')).toHaveAttribute('aria-expanded', 'false');
  } else {
    await expect(page.locator('.k-mb')).toBeHidden();
    // Projetos, Quem somos e as duas páginas do menu «Serviços» (a secção de IA já não tem link no menu)
    await expect(page.locator('.k-links a')).toHaveCount(4);
    await page.locator('.k-links a', { hasText: 'Quem somos' }).click();
  }
  await expect(page).toHaveURL(/#quem-somos$/);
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

// ------------------------------------------------------------------ pedido de proposta
test('pedido de proposta com o pacote no endereço: abre no primeiro passo, mostra o pacote e envia', async ({ page }) => {
  const erros = vigiarErros(page);
  let enviado: any = null;
  await page.route('**/api/diagnostico', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/proposta/?pacote=website');
  const fd = page.locator('.fd');

  // abre logo no primeiro passo, com a linha do pacote e a ligação para trocar
  await expect(fd).toHaveClass(/\bfs0\b/);
  await expect(page.locator('h1')).toHaveText('Pedir proposta');
  await expect(page.locator('.fd-sp')).toBeHidden();
  await expect(page.locator('.fd-pk')).toBeVisible();
  await expect(page.locator('.fd-pk')).toHaveText(/Pacote:\s*Website\s*a partir de 1\.000 €\s*trocar/);
  await expect(page.locator('.fd-pk a')).toHaveAttribute('href', '/websites/#pacotes');
  // veio com o pacote escolhido: o primeiro passo não tem «Voltar»
  await expect(page.locator('.fd-bk0')).toBeHidden();

  // passo 1: igual ao do diagnóstico
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs0\b/);
  await page.fill('[name=negocio]', 'Contabilidade Ribeiro');
  await page.fill('[name=website]', 'contabilidaderibeiro.pt');
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);

  // passo 2 (website): só a pergunta aberta, e é opcional
  await expect(page.locator('.fd-s1 h2:visible')).toHaveText('Há alguma coisa que devamos saber?');
  await expect(page.locator('[name=tarefa]')).toBeHidden();
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs2\b/);
  await page.locator('.fd-s2 .fd-quiet').click();
  await page.fill('[name=notas]', 'Cinco páginas, em português e inglês.');
  await page.locator('.fd-s1 .k-btn').click();

  // passo 3: o mesmo contacto, com o texto da proposta e sem falar do diagnóstico
  await expect(page.locator('.fd-s2')).toContainText('Respondemos em 1 dia útil para marcar uma conversa de 20 minutos. A proposta com valor fechado vem a seguir.');
  await expect(page.locator('.fd-s2')).not.toContainText(/diagnóstico/i);
  await page.fill('[name=nome]', 'Ana Ribeiro');
  await page.fill('[name=email]', 'ana@exemplo.pt');
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/telerr/); // com a chamada ligada, o telemóvel é obrigatório
  expect(enviado).toBeNull();
  await page.fill('[name=telemovel]', '912 345 678');
  await expect(page.locator('button[type=submit]')).toHaveText('Pedir proposta');
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/\bsent\b/);
  await expect(page.locator('.fd-ok')).toContainText('Respondemos em 1 dia útil');
  await expect(page.locator('.fd-ok')).not.toContainText(/diagnóstico/i);

  expect(enviado).toMatchObject({
    tipo: 'proposta', pacote: 'website', negocio: 'Contabilidade Ribeiro', website: 'contabilidaderibeiro.pt',
    notas: 'Cinco páginas, em português e inglês.', tarefa: '', objetivos: [],
    nome: 'Ana Ribeiro', email: 'ana@exemplo.pt', ligar: 'sim', telemovel: '912 345 678',
  });
  // as mesmas proteções do diagnóstico
  expect(enviado['cf-turnstile-response']).toBe('token-de-teste');
  expect(typeof enviado.tempo).toBe('number');
  expect(enviado.empresa_site).toBe('');
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  expect(erros).toEqual([]);
});

test('pedido de proposta sem pacote: primeiro escolhe-se o pacote; nas automações, a tarefa é obrigatória', async ({ page }) => {
  const erros = vigiarErros(page);
  let enviado: any = null;
  await page.route('**/api/diagnostico', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  // um pacote que não existe conta como nenhum
  await page.goto('/proposta/?pacote=a-medida');
  const fd = page.locator('.fd');
  await expect(fd).toHaveClass(/\bfsp\b/);
  await expect(page.locator('.fd-sp h2')).toHaveText('Que pacote queres?');
  await expect(page.locator('.fd-pk')).toBeHidden();
  // os sete pacotes, em dois grupos, com o investimento à vista
  await expect(page.locator('.fd-pkg legend')).toHaveText(['Websites', 'Automações']);
  await expect(page.locator('.fd-pko')).toHaveCount(7);
  await expect(page.locator('.fd-pko').nth(1)).toContainText('Website');
  await expect(page.locator('.fd-pko').nth(1)).toContainText('a partir de 1.000 €');
  await expect(page.locator('.fd-pko').nth(4)).toContainText('montagem a partir de 200 € + 29 €/mês');

  // não avança sem escolher
  await page.locator('.fd-sp .k-btn').click();
  await expect(fd).toHaveClass(/\bfsp\b/);
  await page.locator('.fd-pko', { hasText: 'Automação simples' }).click();
  await expect(page).toHaveURL(/\/proposta\/\?pacote=automacao-simples$/);
  await page.locator('.fd-sp .k-btn').click();
  await expect(fd).toHaveClass(/\bfs0\b/);
  await expect(page.locator('.fd-pk')).toHaveText(/Pacote:\s*Automação simples\s*montagem a partir de 200 € \+ 29 €\/mês\s*trocar/);
  await expect(page.locator('.fd-pk a')).toHaveAttribute('href', '/automacoes/#pacotes');

  // quem veio pela escolha pode voltar a ela
  await page.locator('.fd-bk0').click();
  await expect(fd).toHaveClass(/\bfsp\b/);
  await expect(page.locator('[name=pacote][value=automacao-simples]')).toBeChecked();
  await page.locator('.fd-sp .k-btn').click();

  await page.fill('[name=negocio]', 'Padaria Sol');
  await page.locator('.fd-ck').click(); // ainda não tem website
  await page.fill('[name=atividade]', 'padaria, em Setúbal');
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);

  // passo 2 (automação): a tarefa é obrigatória, o resto é opcional
  await expect(page.locator('.fd-s1 h2:visible')).toHaveText('Que tarefa queres automatizar?');
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);
  await page.fill('[name=tarefa]', 'Passar as encomendas do email para o Excel');
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs2\b/);

  await page.fill('[name=nome]', 'Rui Sol');
  await page.fill('[name=email]', 'rui@padariasol.pt');
  await page.locator('.fd-call').click(); // sem chamada
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/\bsent\b/);
  expect(enviado).toMatchObject({
    tipo: 'proposta', pacote: 'automacao-simples', negocio: 'Padaria Sol', sem_site: 'sim', atividade: 'padaria, em Setúbal',
    tarefa: 'Passar as encomendas do email para o Excel', notas: '', nome: 'Rui Sol', email: 'rui@padariasol.pt', ligar: 'nao',
  });

  // «Enviar outro pedido» volta ao primeiro passo, com o mesmo pacote
  await page.locator('.fd-ok .fd-quiet').click();
  await expect(fd).toHaveClass(/\bfs0\b/);
  await expect(page.locator('.fd-pk')).toContainText('Automação simples');
  expect(erros).toEqual([]);
});

test('o que entra em cada pacote (websites): o interruptor muda o estado de cada peça', async ({ page }) => {
  await page.goto('/websites/');
  const sec = page.locator('#pecas');
  const botoes = sec.locator('.k-seg');
  const estado = (peca: string) => sec.locator('.wq-p', { hasText: peca }).locator('.wq-m .wq-s:visible');
  // abre no Website completo: tudo incluído, e a linha do plano Crescimento à vista
  await expect(botoes.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(sec.locator('.wq-m .wq-s:visible')).toHaveCount(8);
  await expect(estado('Automações com IA')).toContainText('Incluído');
  // acordeão: a primeira peça abre aberta; carregar noutra abre-a e fecha a anterior, sem prender o scroll
  const nome = (peca: string) => sec.locator('.wq-b', { hasText: peca });
  await expect(nome('Estratégia')).toHaveAttribute('aria-expanded', 'true');
  await expect(sec.locator('.kk-as[data-k-c="0"]')).toHaveClass(/\bon\b/);
  await nome('Design').scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  await nome('Design').click();
  await expect(nome('Design')).toHaveAttribute('aria-expanded', 'true');
  await expect(nome('Estratégia')).toHaveAttribute('aria-expanded', 'false');
  await expect(sec.locator('.kk-as[data-k-c="1"]')).toHaveClass(/\bon\b/);
  await expect(sec.locator('.kk-as.on')).toHaveCount(1);
  await expect(sec.locator('.kk-as.on')).toBeVisible();
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(200);
  await nome('Kit Visual').focus();
  await page.keyboard.press('Enter');
  await expect(nome('Kit Visual')).toHaveAttribute('aria-expanded', 'true');
  await expect(sec.locator('.wq-cr')).toBeVisible();
  // Website: sem automações
  await botoes.nth(1).click();
  await expect(botoes.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(botoes.nth(2)).toHaveAttribute('aria-pressed', 'false');
  await expect(estado('Automações com IA')).toContainText('Não incluído');
  await expect(estado('Kit Visual')).toContainText('Incluído');
  await expect(sec.locator('.wq-cr')).toBeHidden();
  // Landing page, só com o teclado
  await botoes.nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(estado('Google Business Profile')).toContainText('Versão base');
  await expect(estado('GEO')).toContainText('Não incluído');
  await expect(sec.locator('.wq-m .wq-s:visible')).toHaveCount(8);
  // o atalho do topo leva aos pacotes
  await page.locator('.ws-ver a').click();
  await expect(page).toHaveURL(/#pacotes$/);
});

test('pedido de proposta: os botões dos pacotes levam ao formulário com o pacote certo, também em inglês', async ({ page }) => {
  await page.goto('/websites/');
  await page.locator('#pacote-website-completo-pedir').click();
  await expect(page).toHaveURL(/\/proposta\/\?pacote=website-completo$/);
  await expect(page.locator('.fd')).toHaveClass(/\bfs0\b/);
  await expect(page.locator('.fd-pk')).toContainText('Website completo');
  // «trocar» volta aos pacotes da página do serviço
  await page.locator('.fd-pk a').click();
  await expect(page).toHaveURL(/\/websites\/#pacotes$/);

  await page.goto('/en/automacoes/');
  await page.locator('#pacote-automacao-a-medida .ws-pc-cta').click();
  await expect(page).toHaveURL(/\/en\/proposta\/\?pacote=automacao-a-medida$/);
  await expect(page.locator('h1')).toHaveText('Request a proposal');
  await expect(page.locator('.fd-pk')).toHaveText(/Package:\s*Custom system\s*setup from €800 \+ €99\/month\s*change/);
  await expect(page.locator('.fd-pk a')).toHaveAttribute('href', '/en/automacoes/#pacotes');
});

test('página inicial: os botões dos pacotes ficam por baixo do Peça a peça e levam às páginas certas', async ({ page }) => {
  await page.goto('/');
  // no topo, um só botão (o do diagnóstico) e a ligação discreta para os pacotes
  await expect(page.locator('#topo .k-btn')).toHaveCount(1);
  await expect(page.locator('#topo .k-ja a')).toHaveAttribute('href', '/websites/#pacotes');
  // os botões estão fora da secção presa, logo a seguir a ela
  const fim = page.locator('.pp-fim');
  expect(await fim.evaluate((el) => el.previousElementSibling?.id)).toBe('servicos');
  expect(await page.locator('#servicos .pp-fim').count()).toBe(0);
  await fim.scrollIntoViewIfNeeded();
  await expect(fim.locator('.k-btn2')).toHaveText(['Ver pacotes de websites', 'Ver pacotes de automações']);
  await expect(fim.locator('.pp-fim-n a')).toHaveAttribute('href', '/diagnostico/');
  await fim.locator('.k-btn2').nth(1).click();
  await expect(page).toHaveURL(/\/automacoes\/#pacotes$/);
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
  await expect(page.locator('#controlo [role=tab]')).toHaveCount(3);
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

test('níveis de controlo (automações): escolher um nível mostra a sua explicação, move o marcador e muda o exemplo', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/automacoes/');
  const caixa = page.locator('#controlo .au-nv');
  const niveis = caixa.locator('[role=tab]');
  const paineis = caixa.locator('[role=tabpanel]');
  const marcador = caixa.locator('.au-nv-m');
  await caixa.scrollIntoViewIfNeeded();
  // começa no primeiro nível
  await expect(niveis.nth(0)).toHaveAttribute('aria-selected', 'true');
  await expect(paineis.nth(0)).toBeVisible();
  await expect(paineis.nth(1)).toBeHidden();
  const antes = (await marcador.boundingBox())!;
  // segundo nível: o separador, a explicação, a classe da caixa (é ela que muda os interruptores do exemplo)
  await niveis.nth(1).click();
  await expect(niveis.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(niveis.nth(0)).toHaveAttribute('aria-selected', 'false');
  await expect(paineis.nth(1)).toBeVisible();
  await expect(paineis.nth(0)).toBeHidden();
  await expect(caixa).toHaveClass(/\bn1\b/);
  // o marcador saiu de onde estava e parou junto ao nível escolhido
  await expect.poll(async () => {
    const m = (await marcador.boundingBox())!;
    const n = (await niveis.nth(1).boundingBox())!;
    return Math.abs(m.x - n.x) < 8 && m.y - n.y > 0 && m.y - n.y < 70 && (Math.abs(m.x - antes.x) > 40 || Math.abs(m.y - antes.y) > 40);
  }).toBe(true);
  // no exemplo, o que é de rotina passou a seguir sozinho e o pedido com valores continua à espera
  const estado = (linha: number) => caixa.locator('.au-rg-l').nth(linha).locator('.au-rg-s').evaluate((el) => getComputedStyle(el).opacity);
  await expect.poll(() => estado(0)).toBe('1');
  await expect.poll(() => estado(2)).toBe('0');
  // teclado: as setas mudam de nível e dão a volta
  await page.keyboard.press('ArrowRight');
  await expect(niveis.nth(2)).toBeFocused();
  await expect(niveis.nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(paineis.nth(2)).toBeVisible();
  await expect.poll(() => estado(2)).toBe('1');
  await page.keyboard.press('ArrowRight');
  await expect(niveis.nth(0)).toBeFocused();
  await expect(paineis.nth(0)).toBeVisible();
  await expect(paineis.nth(2)).toBeHidden();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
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

test('a página 404 em inglês responde nos endereços /en/', async ({ page }) => {
  const r = await page.goto('/en/this-page-does-not-exist/');
  expect(r?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('a', { hasText: 'Back' }).first()).toHaveAttribute('href', '/en/');
});

// ---------------------------------------------------------------- Teste dos 3 segundos
// A resposta do worker é simulada: nem o site testado nem a IA são chamados.
const RESULTADO_TESTE = {
  ok: true,
  site: 'padariasoletrigo.pt',
  veredicto: 'quase',
  resultado: {
    negocio: 'Sol & Trigo',
    percebe: 'Percebo que é uma padaria, mas não sei se vendem a cafés ou só ao balcão.',
    oque: { nota: 8, porque: 'O título e a fotografia dizem logo que é uma padaria.' },
    paraQuem: { nota: 3, porque: 'Não diz se é para famílias, cafés ou restaurantes.' },
    porque: { nota: 5, porque: 'Fala de tradição, mas não diz o que torna o pão diferente.' },
    titulo: 'Pão de fermentação lenta para cafés e restaurantes de Braga',
    subtitulo: 'Feito todos os dias e entregue [de manhã cedo]. Peça uma amostra para o seu café.',
  },
};

test('teste dos 3 segundos: mostra as notas e a proposta, e leva ao diagnóstico', async ({ page }) => {
  const erros = vigiarErros(page);
  let enviado: Record<string, unknown> = {};
  await page.route('**/api/teste-hero', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: RESULTADO_TESTE });
  });
  await page.goto('/teste-hero/?site=padariasoletrigo.pt');
  await expect(page.locator('#th-url')).toHaveValue('padariasoletrigo.pt');
  await page.locator('.th-btn').click();
  await expect(page.locator('.th-ver')).toHaveText('Quase lá.');
  expect(enviado).toMatchObject({ url: 'padariasoletrigo.pt', lang: 'pt', 'cf-turnstile-response': 'token-de-teste' });
  await expect(page.locator('[data-p="paraQuem"] .th-n-num')).toHaveText('3');
  await expect(page.locator('[data-p="paraQuem"] .th-n-barra i.on')).toHaveCount(3);
  await expect(page.locator('.th-p-tit')).toHaveText(RESULTADO_TESTE.resultado.titulo);
  await expect(page.locator('.th-cta a[href="/diagnostico/"]')).toBeVisible();
  await page.locator('.th-outro').click();
  await expect(page.locator('.th-res')).toBeHidden();
  await expect(page.locator('#th-url')).toBeFocused();
  expect(erros).toEqual([]);
});

test('teste dos 3 segundos: erros explicados em português e em inglês', async ({ page }) => {
  await page.route('**/api/teste-hero', (route) => route.fulfill({ status: 422, json: { ok: false, erro: 'nao-abre' } }));
  await page.goto('/teste-hero/');
  await page.locator('.th-btn').click();
  await expect(page.locator('.th-err')).toContainText('Isso não parece o endereço de um site');
  await page.fill('#th-url', 'nao-existe.pt');
  await page.locator('.th-btn').click();
  await expect(page.locator('.th-err')).toContainText('Não conseguimos abrir esse site');
  await page.goto('/en/teste-hero/');
  await page.fill('#th-url', 'nao-existe.pt');
  await page.locator('.th-btn').click();
  await expect(page.locator('.th-err')).toContainText('We couldn’t open that site');
});

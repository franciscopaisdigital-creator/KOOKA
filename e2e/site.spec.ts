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
  await expect(page.locator('h1')).toHaveText(/Modernizamos\s*empresas\s*para a era da IA\./);
  for (const id of ['projetos', 'em-sintonia', 'tres-servicos', 'servicos', 'ia', 'software', 'processo', 'quem-somos', 'perguntas', 'diagnostico']) {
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
    // Projetos, Quem somos e as quatro ligações do menu «Serviços»: os três serviços e a página que os junta
    // (a secção de IA já não tem link no menu)
    await expect(page.locator('.k-links a')).toHaveCount(6);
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

// Em tablet (700 a 1049 px) as cinco colunas dos passos ficam estreitas: «Lançamento e acompanhamento»
// saía do ecrã, cortado. Mede-se cada título contra a sua coluna e contra o ecrã, nas duas línguas.
test('cinco passos em tablet: nenhum título sai da sua coluna nem do ecrã', async ({ page }) => {
  test.skip(telemovel(page), 'no telemóvel os passos mostram só os números');
  for (const caminho of ['/', '/en/']) {
    await page.goto(caminho);
    for (const largura of [700, 768, 820, 900, 1024]) {
      await page.setViewportSize({ width: largura, height: 1000 });
      const fora = await page.evaluate(() => [...document.querySelectorAll('#processo .pr-st')].flatMap((b) => {
        const t = b.querySelector('.pr-t')!;
        const linha = document.createRange();
        linha.selectNodeContents(t);
        const r = linha.getBoundingClientRect();
        return r.width > b.getBoundingClientRect().width + 0.5 || r.right > document.documentElement.clientWidth + 0.5 ? [(t.textContent ?? '').trim()] : [];
      }));
      expect(fora, `${caminho} a ${largura} px`).toEqual([]);
    }
  }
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
  // os dez pacotes, em três grupos (um por serviço), com o investimento à vista
  await expect(page.locator('.fd-pkg legend')).toHaveText(['Websites', 'Automações com IA', 'Software à medida']);
  await expect(page.locator('.fd-pko')).toHaveCount(10);
  await expect(page.locator('.fd-pko').nth(7)).toContainText('Ferramenta interna');
  await expect(page.locator('.fd-pko').nth(7)).toContainText('a partir de 3.000 € + 120 €/mês');
  await expect(page.locator('.fd-pko').nth(9)).toContainText('orçamentado');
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

test('página inicial: o botão dos pacotes de websites fica por baixo do Peça a peça, e cada serviço leva à sua página', async ({ page }) => {
  await page.goto('/');
  // no topo, um só botão (o do diagnóstico) e a ligação discreta para a página dos serviços
  await expect(page.locator('#topo .k-btn')).toHaveCount(1);
  await expect(page.locator('#topo .k-ja a')).toHaveAttribute('href', '/servicos/');
  // os três serviços, lado a lado, cada um com a ligação para a sua página, e a ligação para a página que os junta
  const tres = page.locator('#tres-servicos');
  await expect(tres.locator('h3')).toHaveText(['Websites', 'Automações com IA', 'Software à medida']);
  expect(await tres.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['/websites/', '/automacoes/', '/software-a-medida/', '/servicos/']);
  // o botão está fora da secção presa, logo a seguir a ela: um só, o dos pacotes de websites
  const fim = page.locator('.pp-fim');
  expect(await fim.evaluate((el) => el.previousElementSibling?.id)).toBe('servicos');
  expect(await page.locator('#servicos .pp-fim').count()).toBe(0);
  await fim.scrollIntoViewIfNeeded();
  await expect(fim.locator('.k-btn2')).toHaveText(['Ver pacotes de websites']);
  await expect(fim.locator('a')).toHaveCount(1);
  await fim.locator('.k-btn2').click();
  await expect(page).toHaveURL(/\/websites\/#pacotes$/);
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

// O menu «Serviços»: no telemóvel as ligações estão no ☰, no computador no menu que o botão «Serviços» abre.
const ligacoesDeServicos = (page: Page) => (telemovel(page) ? '.k-mp a' : '.k-srvm a');
async function abrirServicos(page: Page) {
  if (telemovel(page)) return page.locator('.k-mb').click();
  await page.locator('.k-srvb').click();
  await expect(page.locator('.k-srvb')).toHaveAttribute('aria-expanded', 'true');
}

test('«Serviços» na navegação: um menu com os três serviços e a página que os junta (no telemóvel, todas à vista no ☰)', async ({ page }) => {
  const links = ligacoesDeServicos(page);
  const abrir = () => abrirServicos(page);
  await page.goto('/');
  await abrir();
  for (const nome of ['Websites', 'Automações com IA', 'Software à medida', 'Todos os serviços']) {
    await expect(page.locator(links, { hasText: nome })).toBeVisible();
  }
  await page.locator(links, { hasText: 'Websites' }).click();
  await expect(page).toHaveURL(/\/websites\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Websites/);
  await abrir();
  await page.locator(links, { hasText: 'Automações' }).click();
  await expect(page).toHaveURL(/\/automacoes\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Automações/);
  await abrir();
  await page.locator(links, { hasText: 'Software à medida' }).click();
  await expect(page).toHaveURL(/\/software-a-medida\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Software à medida/);
  await expect(page.locator('h1')).toContainText('Software à medida');
  await abrir();
  await page.locator(links, { hasText: 'Todos os serviços' }).click();
  await expect(page).toHaveURL(/\/servicos\/$/);
  await expect(page.locator(links + '[aria-current="page"]')).toHaveText(/Todos os serviços/);
  await expect(page.locator('h1')).toContainText('modernizar');
});

test('«Serviços» na navegação, em inglês: as mesmas ligações levam às páginas inglesas', async ({ page }) => {
  const links = ligacoesDeServicos(page);
  const abrir = () => abrirServicos(page);
  await page.goto('/en/');
  await abrir();
  await expect(page.locator(links).filter({ hasText: /^(Websites|AI automations|Custom software|All services)$/ })).toHaveCount(4);
  await page.locator(links, { hasText: 'AI automations' }).click();
  await expect(page).toHaveURL(/\/en\/automacoes\/$/);
  await expect(page.locator('h1')).toContainText('with AI');
  await abrir();
  await page.locator(links, { hasText: 'Websites' }).click();
  await expect(page).toHaveURL(/\/en\/websites\/$/);
  await expect(page.locator('h1')).toContainText('clear investment');
  await abrir();
  await page.locator(links, { hasText: 'Custom software' }).click();
  await expect(page).toHaveURL(/\/en\/software-a-medida\/$/);
  await expect(page.locator('h1')).toContainText('Custom software');
  await abrir();
  await page.locator(links, { hasText: 'All services' }).click();
  await expect(page).toHaveURL(/\/en\/servicos\/$/);
  await expect(page.locator('h1')).toContainText('modernise');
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
  // com o foco fora do menu, fecha sozinho: são quatro ligações, o quinto Tab já sai dele
  await page.keyboard.press('Enter');
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    await expect(page.locator('.k-srvm a').nth(i)).toBeFocused();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
  }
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

test('página dos serviços: abre sem erros, mostra os três serviços com os dez pacotes e leva à página de cada um', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/servicos/');
  await expect(page.locator('h1')).toHaveText(/Três formas de modernizar\s*a tua empresa/);
  for (const id of ['topo', 'os-tres', 'combinar', 'como-decidimos', 'perguntas', 'diagnostico']) {
    await expect(page.locator('#' + id)).toBeAttached();
  }
  await expect(page.locator('#os-tres h3')).toHaveText(['Websites', 'Automações com IA', 'Software à medida']);
  await expect(page.locator('#os-tres .sv-pk > div')).toHaveCount(10);
  // um pacote em destaque por serviço, com a legenda por cima da tabela
  await expect(page.locator('#os-tres .sv-pk > .on dt')).toHaveText(['Website completo', 'Automação com vários passos', 'Ferramenta interna']);
  await expect(page.locator('#os-tres .sv-leg')).toBeVisible();
  await expect(page.locator('#como-decidimos ol > li')).toHaveCount(4);
  // percorre a página toda e confirma que nada sai fora do ecrã na horizontal
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) await page.evaluate((y) => window.scrollTo(0, y), y);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  // nenhum elemento com texto fica cortado para lá da margem direita (a página esconde o que transborda)
  const fora = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a, main dt, main dd')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); })
    .map((el) => (el.textContent ?? '').trim().slice(0, 40)));
  expect(fora).toEqual([]);
  // só com o teclado: o botão de um serviço recebe o foco e o Enter leva à página dele
  const botao = page.locator('#servico-software a.k-btn2');
  await botao.focus();
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/software-a-medida\/$/);
  await page.goBack();
  await page.locator('#servico-automacoes a.k-btn2').click();
  await expect(page).toHaveURL(/\/automacoes\/$/);
  await page.goBack();
  // a primeira pergunta vem aberta e as outras abrem com o teclado
  await expect(page.locator('#perguntas details').first()).toHaveAttribute('open', '');
  const segunda = page.locator('#perguntas details').nth(1);
  await segunda.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(segunda).toHaveAttribute('open', '');
  // o Tab chega ao botão final
  await page.locator('#diagnostico .k-mega').focus();
  await expect(page.locator('#diagnostico .k-mega')).toBeFocused();
  expect(erros).toEqual([]);
  // em inglês: a mesma página, traduzida
  await page.goto('/en/servicos/');
  await expect(page.locator('#os-tres h3')).toHaveText(['Websites', 'AI automations', 'Custom software']);
  await expect(page.locator('#os-tres .sv-pk > div')).toHaveCount(10);
  await expect(page.locator('#servico-software a.k-btn2')).toHaveAttribute('href', '/en/software-a-medida/');
});

test('página de software à medida: abre sem erros, troca entre hoje e depois, mostra os pacotes e funciona só com o teclado', async ({ page }) => {
  const erros = vigiarErros(page);
  await page.goto('/software-a-medida/');
  await expect(page.locator('h1')).toHaveText(/Software à medida\s*de quem o usa/);
  for (const id of ['topo', 'hoje-e-depois', 'o-que-construimos', 'pacotes', 'plano', 'como-funciona', 'perguntas', 'diagnostico']) {
    await expect(page.locator('#' + id)).toBeAttached();
  }
  await expect(page.locator('#pacotes .ws-pc')).toHaveCount(3);
  await expect(page.locator('#pacotes .ws-pc-nome')).toHaveText(['Ferramenta interna', 'Plataforma de gestão', 'Projeto à medida']);
  // hoje / com software à medida: o interruptor arruma o desenho, com o rato e com o teclado
  const desenho = page.locator('#hoje-e-depois .k-mess');
  const opcoes = page.locator('#hoje-e-depois .k-seg');
  await expect(opcoes).toHaveText(['Hoje', 'Com software à medida']);
  await expect(desenho).not.toHaveClass(/\btidy\b/);
  await opcoes.nth(1).click();
  await expect(desenho).toHaveClass(/\btidy\b/);
  await expect(opcoes.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(opcoes.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await opcoes.nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(desenho).not.toHaveClass(/\btidy\b/);
  await expect(opcoes.nth(0)).toHaveAttribute('aria-pressed', 'true');
  // a lista «hoje → depois» risca-se também a quem salta por cima da secção (uma âncora, o Page Down):
  // antes ficava por riscar para sempre, com as frases novas escondidas
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.querySelector('#o-que-construimos')!.scrollIntoView());
  await expect(page.locator('#hoje-e-depois .k-dp')).toHaveClass(/\bon\b/);
  // percorre a página toda e confirma que nada sai fora do ecrã na horizontal
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) await page.evaluate((y) => window.scrollTo(0, y), y);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  // nenhum texto fica cortado para lá das margens (a página esconde o que transborda)
  const fora = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a, main summary')]
    .filter((el) => !el.closest('[aria-hidden="true"]'))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); })
    .map((el) => (el.textContent ?? '').trim().slice(0, 40)));
  expect(fora).toEqual([]);
  // «O que inclui» do pacote em destaque: Enter abre, Enter fecha, e os cartões ao lado não mexem
  const inclui = page.locator('#pacote-software-ferramenta-interna details');
  const vizinho = page.locator('#pacote-software-plataforma-gestao');
  const antes = await vizinho.boundingBox();
  await inclui.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(inclui).toHaveAttribute('open', '');
  await expect(inclui.locator('li').first()).toBeVisible();
  if (!telemovel(page)) expect((await vizinho.boundingBox())!.height).toBeCloseTo(antes!.height, 0);
  await page.keyboard.press('Enter');
  await expect(inclui).not.toHaveAttribute('open', '');
  // o Tab chega ao botão final
  await page.locator('#diagnostico .k-mega').focus();
  await expect(page.locator('#diagnostico .k-mega')).toBeFocused();
  expect(erros).toEqual([]);
});

test('software à medida: o botão do pacote leva ao pedido de proposta, onde dizer o que o software deve fazer é obrigatório', async ({ page }) => {
  const erros = vigiarErros(page);
  let enviado: any = null;
  await page.route('**/api/diagnostico', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/software-a-medida/');
  await page.locator('#pacote-software-ferramenta-interna .ws-pc-cta').click();
  await expect(page).toHaveURL(/\/proposta\/\?pacote=software-ferramenta-interna$/);
  const fd = page.locator('.fd');
  await expect(fd).toHaveClass(/\bfs0\b/);
  await expect(page.locator('.fd-pk')).toHaveText(/Pacote:\s*Ferramenta interna\s*a partir de 3\.000 € \+ 120 €\/mês\s*trocar/);
  await expect(page.locator('.fd-pk a')).toHaveAttribute('href', '/software-a-medida/#pacotes');

  await page.fill('[name=negocio]', 'Papelaria Sol');
  await page.fill('[name=website]', 'papelariasol.pt');
  await page.locator('.fd-s0 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);

  // passo 2 (software): o que o software deve fazer é obrigatório; as notas são opcionais
  await expect(page.locator('.fd-s1 h2:visible')).toHaveText('O que queres que o software faça?');
  await expect(page.locator('[name=tarefa]')).toBeVisible();
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs1\b/);
  await page.fill('[name=tarefa]', 'Registar as encomendas e acertar o stock');
  await page.locator('.fd-s1 .k-btn').click();
  await expect(fd).toHaveClass(/\bfs2\b/);

  await page.fill('[name=nome]', 'Ana Sol');
  await page.fill('[name=email]', 'ana@papelariasol.pt');
  await page.locator('.fd-call').click(); // sem chamada
  await page.locator('button[type=submit]').click();
  await expect(fd).toHaveClass(/\bsent\b/);
  expect(enviado).toMatchObject({
    tipo: 'proposta', pacote: 'software-ferramenta-interna', negocio: 'Papelaria Sol', website: 'papelariasol.pt',
    tarefa: 'Registar as encomendas e acertar o stock', notas: '', objetivos: [], nome: 'Ana Sol', email: 'ana@papelariasol.pt', ligar: 'nao',
  });
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura, 'a página tem scroll horizontal').toBeLessThanOrEqual(0);
  expect(erros).toEqual([]);

  // em inglês: o mesmo pacote, com o nome e os valores traduzidos
  await page.goto('/en/software-a-medida/');
  await page.locator('#pacote-software-plataforma-gestao .ws-pc-cta').click();
  await expect(page).toHaveURL(/\/en\/proposta\/\?pacote=software-plataforma-gestao$/);
  await expect(page.locator('.fd-pk')).toHaveText(/Package:\s*Management platform\s*from €7,500 \+ €250\/month\s*change/);
  await expect(page.locator('.fd-pk a')).toHaveAttribute('href', '/en/software-a-medida/#pacotes');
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

// O título do topo não se parte dentro da moldura azul (white-space: nowrap): uma tradução mais comprida
// do que o português saía do ecrã no telemóvel sem a página ganhar scroll, por isso mede-se cada linha.
test('os títulos do topo cabem no ecrã em todas as páginas de serviços, em português e em inglês', async ({ page }) => {
  for (const caminho of ['/', '/servicos/', '/websites/', '/automacoes/', '/software-a-medida/']) {
    for (const lingua of ['', '/en']) {
      await page.goto(lingua + caminho);
      const fora = await page.evaluate(() => [...document.querySelectorAll('h1, h1 span')]
        .filter((el) => !el.closest('[aria-hidden="true"]'))
        .map((el) => ({ texto: (el.textContent ?? '').trim().slice(0, 40), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.right > window.innerWidth + 0.5 || r.left < -0.5))
        .map(({ texto }) => texto));
      expect(fora, lingua + caminho).toEqual([]);
    }
  }
});

// Tudo o que abre e fecha anima até à altura exata em que fica parado. Se a animação acabar a 1 px do sítio
// (alturas arredondadas, ou sem contar a borda do próprio <details>), o que está por baixo dá um salto no fim.
test('acordeões: a animação de abrir e de fechar acaba na altura em que o elemento fica, sem salto no fim', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const casos: [string, string][] = [
    ['/', '.k-faq details'], ['/servicos/', '.k-faq details'], ['/websites/', 'details.ws-inc'],
    ['/automacoes/', 'details.ws-inc'], ['/software-a-medida/', 'details.ws-inc'], ['/software-a-medida/', '.k-faq details'],
  ];
  for (const [caminho, seletor] of casos) {
    await page.goto(caminho);
    await page.evaluate(() => document.fonts.ready);
    const d = page.locator(seletor).nth(1);
    await d.scrollIntoViewIfNeeded();
    // duas vezes: abre e fecha (ou fecha e abre, se já estiver aberto)
    for (let vez = 0; vez < 2; vez++) {
      const r = await d.evaluate(async (el) => {
        const estavaAberto = (el as HTMLDetailsElement).open;
        el.querySelector('summary')!.click();
        const anim = el.getAnimations()[0];
        if (!anim) return { animou: false, estavaAberto, alvo: 0, parado: 0 };
        const quadros = (anim.effect as KeyframeEffect).getKeyframes();
        const alvo = parseFloat(String(quadros[quadros.length - 1].height));
        await anim.finished;
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        return { animou: true, estavaAberto, alvo, parado: el.getBoundingClientRect().height };
      });
      const nome = `${caminho} ${seletor} (${r.estavaAberto ? 'fechar' : 'abrir'})`;
      expect(r.animou, nome).toBe(true);
      expect(Math.abs(r.parado - r.alvo), nome).toBeLessThan(0.1);
    }
  }
});

// O rodapé tem quatro colunas de ligações. Em nenhuma largura uma delas pode cair sozinha para outra linha,
// nem o texto de uma pode entrar pela coluna do lado.
test('rodapé: as quatro colunas de ligações ficam alinhadas, e nenhuma fica sozinha numa linha', async ({ page }) => {
  test.skip(telemovel(page), 'as larguras são postas pelo teste: basta correr uma vez');
  await page.goto('/servicos/');
  await page.evaluate(() => document.fonts.ready);
  for (const largura of [320, 360, 390, 560, 699, 700, 768, 900, 999, 1000, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const r = await page.evaluate(() => {
      const colunas = [...document.querySelectorAll<HTMLElement>('.k-ftl > *')];
      const caixas = colunas.map((c) => c.getBoundingClientRect());
      // o fim do texto mais largo de cada coluna
      const fimDoTexto = colunas.map((c) => Math.max(...[...c.children].map((k) => {
        const linha = document.createRange(); linha.selectNodeContents(k); return linha.getBoundingClientRect().right;
      })));
      const linhas = [...new Set(caixas.map((x) => Math.round(x.top)))].map((y) => caixas.filter((x) => Math.round(x.top) === y));
      return {
        porLinha: linhas.map((l) => l.length),
        // em cada linha, o texto de uma coluna não chega ao início da coluna seguinte
        sobrepostas: caixas.filter((x, i) => caixas.some((o, j) => j !== i && Math.round(o.top) === Math.round(x.top) && o.left > x.left && fimDoTexto[i] > o.left - 4)).length,
        // colunas da mesma posição começam no mesmo sítio, de linha para linha
        desalinhadas: linhas.length > 1 ? linhas.slice(1).filter((l) => l.some((x, i) => Math.abs(x.left - linhas[0][i].left) > 0.5)).length : 0,
        fora: fimDoTexto.filter((x) => x > window.innerWidth).length,
      };
    });
    const nome = `${largura} px`;
    expect(r.porLinha.length, nome).toBeGreaterThan(0);
    // todas na mesma linha, duas a duas, ou uma por linha (só nos ecrãs mais estreitos): nunca 3 + 1
    expect(new Set(r.porLinha).size, nome + ': ' + r.porLinha.join(' + ')).toBe(1);
    if (largura >= 340) expect(r.porLinha[0], nome).toBeGreaterThan(1);
    expect(r.sobrepostas, nome).toBe(0);
    expect(r.desalinhadas, nome).toBe(0);
    expect(r.fora, nome).toBe(0);
  }
});

// O painel do menu «Serviços» tem o mesmo tamanho em todas as páginas: a ligação da página atual
// (com o ponto azul) não pode partir-se em duas linhas nem alargar o painel.
test('menu «Serviços»: o painel tem o mesmo tamanho em todas as páginas e nenhuma ligação se parte em duas linhas', async ({ page }) => {
  test.skip(telemovel(page), 'no telemóvel as ligações estão no menu ☰');
  for (const lingua of ['', '/en']) {
    const tamanhos: string[] = [];
    for (const caminho of ['/', '/servicos/', '/websites/', '/automacoes/', '/software-a-medida/']) {
      await page.goto(lingua + caminho);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.k-srvb').click();
      await expect(page.locator('.k-srvm')).toBeVisible();
      const r = await page.evaluate(() => {
        const painel = document.querySelector('.k-srvc')!.getBoundingClientRect();
        const alturas = [...document.querySelectorAll('.k-srvc a')].map((a) => Math.round(a.getBoundingClientRect().height));
        return { painel: `${painel.width.toFixed(1)} x ${painel.height.toFixed(1)}`, alturas };
      });
      expect(new Set(r.alturas).size, lingua + caminho + ': ' + r.alturas.join(', ')).toBe(1);
      tamanhos.push(r.painel);
    }
    expect(new Set(tamanhos).size, (lingua || '/pt') + ': ' + tamanhos.join(' | ')).toBe(1);
  }
});

test('o seletor de língua troca entre português e inglês', async ({ page }) => {
  await page.goto('/');
  await page.locator('.k-lang .k-langb').click();
  await expect(page.locator('.k-lang')).toHaveClass(/open/);
  await page.locator('.k-langl', { hasText: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('h1')).toHaveText(/We modernise\s*businesses\s*for the AI era\./);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // e de volta ao português
  await page.locator('.k-lang .k-langb').click();
  await page.locator('.k-langl', { hasText: 'Português' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('h1')).toHaveText(/Modernizamos\s*empresas\s*para a era da IA\./);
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

// Testes do worker do formulário (worker/diagnostico.ts), sem rede:
// o Notion e o Resend são simulados.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tratarDiagnostico, type Env } from '../worker/diagnostico';
import worker from '../worker/index';

const ENV: Env = {
  NOTION_TOKEN: 'ntn_teste',
  NOTION_DATA_SOURCE_ID: 'ds-teste',
  RESEND_API_KEY: 're_teste',
  NOTIFY_EMAIL: 'nos@kooka.test',
  EMAIL_FROM: 'KOOKA <ola@kooka.test>',
};

const VALIDO = {
  negocio: 'Contabilidade Ribeiro',
  website: 'contabilidaderibeiro.pt',
  sem_site: 'nao',
  objetivos: ['Aparecer no Google', 'Poupar tempo com IA'],
  tarefa: 'Passar faturas para o Excel',
  nome: 'Ana Ribeiro',
  email: 'ana@exemplo.pt',
  ligar: 'sim',
  telemovel: '912 345 678',
  empresa_site: '',
};

type Chamada = { url: string; corpo: any };

function simularServicos(respostas: { notion?: number; resend?: number } = {}) {
  const chamadas: Chamada[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    chamadas.push({ url, corpo: JSON.parse(String(init.body)) });
    const estado = url.includes('notion') ? respostas.notion ?? 200 : respostas.resend ?? 200;
    return new Response('{}', { status: estado });
  }));
  return chamadas;
}

async function enviar(campos: Record<string, unknown>, env: Env = ENV, cabecalhos: Record<string, string> = {}) {
  const pendentes: Promise<unknown>[] = [];
  const request = new Request('https://kooka.test/api/diagnostico', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://kooka.test', ...cabecalhos },
    body: JSON.stringify(campos),
  });
  const resposta = await tratarDiagnostico({ request, env, waitUntil: (p) => pendentes.push(p) });
  await Promise.all(pendentes);
  return { estado: resposta.status, corpo: await resposta.json() as any };
}

afterEach(() => vi.unstubAllGlobals());

describe('pedido válido', () => {
  it('guarda no Notion, avisa por email e confirma ao cliente', async () => {
    const chamadas = simularServicos();
    const { estado, corpo } = await enviar(VALIDO);
    expect(estado).toBe(200);
    expect(corpo.ok).toBe(true);

    const notion = chamadas.find((c) => c.url.includes('api.notion.com'))!;
    const p = notion.corpo.properties;
    expect(notion.corpo.parent).toEqual({ data_source_id: 'ds-teste' });
    expect(p.Nome.title[0].text.content).toBe('Ana Ribeiro');
    expect(p['Negócio'].rich_text[0].text.content).toBe('Contabilidade Ribeiro');
    expect(p['Website atual'].url).toBe('https://contabilidaderibeiro.pt/');
    expect(p['Quer melhorar'].multi_select.map((o: any) => o.name)).toEqual(['Aparecer no Google', 'Poupar tempo com IA']);
    expect(p.Ligar.checkbox).toBe(true);
    expect(p.Telefone.phone_number).toBe('912 345 678');
    expect(p['Tarefa que rouba tempo'].rich_text[0].text.content).toBe('Passar faturas para o Excel');

    const emails = chamadas.filter((c) => c.url.includes('resend'));
    expect(emails).toHaveLength(2);
    const aviso = emails.find((e) => e.corpo.to === 'nos@kooka.test')!;
    // o aviso interno leva todos os campos
    for (const texto of ['Contabilidade Ribeiro', 'contabilidaderibeiro.pt', 'Aparecer no Google', 'Passar faturas', 'Ana Ribeiro', 'ana@exemplo.pt', '912 345 678', 'Sim']) {
      expect(aviso.corpo.text).toContain(texto);
    }
    expect(aviso.corpo.reply_to).toBe('ana@exemplo.pt');
    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.text).toContain('Olá, Ana.');
  });

  it('sem website: guarda o que faz o negócio e onde', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...VALIDO, website: '', sem_site: 'sim', atividade: 'contabilidade, em Cascais' });
    expect(estado).toBe(200);
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p['O que faz e onde'].rich_text[0].text.content).toBe('contabilidade, em Cascais');
    expect(p['Website atual']).toBeUndefined();
  });

  it('sem chamada: o telemóvel deixa de ser obrigatório', async () => {
    simularServicos();
    const { estado } = await enviar({ ...VALIDO, ligar: 'nao', telemovel: '' });
    expect(estado).toBe(200);
  });

  it('ignora objetivos que não existem no formulário', async () => {
    const chamadas = simularServicos();
    await enviar({ ...VALIDO, objetivos: ['Aparecer no Google', 'Hackear a NASA'] });
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p['Quer melhorar'].multi_select).toEqual([{ name: 'Aparecer no Google' }]);
  });
});

describe('pedido com erros', () => {
  it.each([
    ['negocio', { negocio: '' }],
    ['website', { website: 'isto não é um site' }],
    ['atividade', { sem_site: 'sim', website: '', atividade: '' }],
    ['nome', { nome: 'A' }],
    ['email', { email: 'ana@' }],
    ['telemovel', { ligar: 'sim', telemovel: '' }],
  ])('recusa quando falta ou está errado: %s', async (campo, mudanca) => {
    const chamadas = simularServicos();
    const { estado, corpo } = await enviar({ ...VALIDO, ...mudanca });
    expect(estado).toBe(400);
    expect(corpo.erros[campo]).toBeTruthy();
    expect(chamadas).toHaveLength(0);
  });

  it('robôs (campo-armadilha preenchido): responde ok mas não guarda nem envia nada', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...VALIDO, empresa_site: 'spam' });
    expect(estado).toBe(200);
    expect(chamadas).toHaveLength(0);
  });

  it('recusa pedidos vindos de outro site', async () => {
    simularServicos();
    const { estado } = await enviar(VALIDO, ENV, { Origin: 'https://outro-site.com' });
    expect(estado).toBe(403);
  });
});

describe('pedidos vindos da versão inglesa', () => {
  it('responde e confirma em inglês, e avisa-nos da língua', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...VALIDO, lang: 'en' });
    expect(estado).toBe(200);
    const emails = chamadas.filter((c) => c.url.includes('resend'));
    expect(emails.find((e) => e.corpo.to === 'nos@kooka.test')!.corpo.text).toContain('inglês');
    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.subject).toBe('Audit request received');
    expect(confirmacao.corpo.text).toContain('Hello, Ana.');
  });

  it('valida em inglês', async () => {
    simularServicos();
    const { estado, corpo } = await enviar({ ...VALIDO, lang: 'en', email: 'ana@' });
    expect(estado).toBe(400);
    expect(corpo.erros.email).toBe('Please check the email address.');
  });

  it('sem JavaScript, redireciona para a página inglesa de agradecimento', async () => {
    simularServicos();
    const dados = new FormData();
    for (const [k, v] of Object.entries({ ...VALIDO, lang: 'en' })) {
      if (Array.isArray(v)) v.forEach((x) => dados.append(k, x));
      else dados.append(k, String(v));
    }
    const request = new Request('https://kooka.test/api/diagnostico', {
      method: 'POST',
      headers: { Origin: 'https://kooka.test' },
      body: dados,
    });
    const resposta = await tratarDiagnostico({ request, env: ENV, waitUntil: () => {} });
    expect(resposta.status).toBe(303);
    expect(resposta.headers.get('location')).toBe('/en/diagnostico/obrigado/');
  });
});

describe('quando os serviços falham', () => {
  it('se o Notion falhar mas o aviso seguir, o pedido conta como recebido', async () => {
    simularServicos({ notion: 500 });
    const { estado } = await enviar(VALIDO);
    expect(estado).toBe(200);
  });

  it('se o Notion e o email falharem, quem preencheu vê um erro', async () => {
    simularServicos({ notion: 500, resend: 500 });
    const { estado, corpo } = await enviar(VALIDO);
    expect(estado).toBe(502);
    expect(corpo.ok).toBe(false);
  });

  it('sem variáveis configuradas, não finge que enviou', async () => {
    simularServicos();
    const { estado } = await enviar(VALIDO, {});
    expect(estado).toBe(502);
  });
});

describe('anti-robôs: tempo e Turnstile', () => {
  const ENV_TS: Env = { ...ENV, TURNSTILE_SECRET: 'segredo-teste' };

  // Notion e Resend respondem 200; o Turnstile responde com `sucesso` (ou falha a rede).
  function simularComTurnstile(sucesso: boolean | 'sem-rede') {
    const chamadas: Chamada[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ url, corpo: JSON.parse(String(init.body)) });
      if (url.includes('challenges.cloudflare.com')) {
        if (sucesso === 'sem-rede') throw new TypeError('fetch failed');
        return new Response(JSON.stringify({ success: sucesso, 'error-codes': sucesso ? [] : ['invalid-input-response'] }));
      }
      return new Response('{}', { status: 200 });
    }));
    return chamadas;
  }

  it('enviado em menos de 3 segundos: responde ok mas não guarda nem envia nada', async () => {
    const chamadas = simularServicos();
    const { estado, corpo } = await enviar({ ...VALIDO, tempo: 1200 });
    expect(estado).toBe(200);
    expect(corpo.ok).toBe(true);
    expect(chamadas).toHaveLength(0);
  });

  it('com tempo normal (ou sem tempo, sem JavaScript) segue como sempre', async () => {
    let chamadas = simularServicos();
    expect((await enviar({ ...VALIDO, tempo: 45000 })).estado).toBe(200);
    expect(chamadas.some((c) => c.url.includes('notion'))).toBe(true);
    vi.unstubAllGlobals();
    chamadas = simularServicos();
    expect((await enviar(VALIDO)).estado).toBe(200);
    expect(chamadas.some((c) => c.url.includes('notion'))).toBe(true);
  });

  it('sem TURNSTILE_SECRET, o Turnstile não é exigido', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar(VALIDO);
    expect(estado).toBe(200);
    expect(chamadas.some((c) => c.url.includes('challenges.cloudflare.com'))).toBe(false);
  });

  it('com TURNSTILE_SECRET e sem token: recusa sem guardar nada', async () => {
    const chamadas = simularComTurnstile(true);
    const { estado, corpo } = await enviar(VALIDO, ENV_TS);
    expect(estado).toBe(403);
    expect(corpo.mensagem).toContain('robô');
    expect(chamadas).toHaveLength(0);
  });

  it('com token válido: confirma na Cloudflare (com o IP) e guarda', async () => {
    const chamadas = simularComTurnstile(true);
    const { estado } = await enviar({ ...VALIDO, 'cf-turnstile-response': 'token-bom' }, ENV_TS, { 'CF-Connecting-IP': '203.0.113.7' });
    expect(estado).toBe(200);
    const ts = chamadas.find((c) => c.url.includes('challenges.cloudflare.com'))!;
    expect(ts.corpo).toEqual({ secret: 'segredo-teste', response: 'token-bom', remoteip: '203.0.113.7' });
    expect(chamadas.some((c) => c.url.includes('notion'))).toBe(true);
  });

  it('com token recusado pela Cloudflare: 403 e nada guardado', async () => {
    const chamadas = simularComTurnstile(false);
    const { estado } = await enviar({ ...VALIDO, 'cf-turnstile-response': 'token-mau' }, ENV_TS);
    expect(estado).toBe(403);
    expect(chamadas.some((c) => c.url.includes('notion') || c.url.includes('resend'))).toBe(false);
  });

  it('se a Cloudflare não responder, o pedido verdadeiro não se perde', async () => {
    const chamadas = simularComTurnstile('sem-rede');
    const { estado } = await enviar({ ...VALIDO, 'cf-turnstile-response': 'token' }, ENV_TS);
    expect(estado).toBe(200);
    expect(chamadas.some((c) => c.url.includes('notion'))).toBe(true);
  });
});

// ---------------------------------------------------------------- automação interna
// O rascunho da primeira resposta (automacoes/resposta-pedidos), ligado ao formulário verdadeiro.
describe('rascunho da primeira resposta', () => {
  const RASCUNHO = 'Olá, Ana,\n\nRecebemos o pedido de diagnóstico para a Contabilidade Ribeiro.\n\nCom os melhores cumprimentos,\nFrancisco e Diogo\nKOOKA';
  const ANALISE = { e_pedido: true, campo_1: 'Contabilidade Ribeiro', campo_2: 'contabilidaderibeiro.pt', campo_3: 'Aparecer no Google', resumo: 'Resumo.', resposta: RASCUNHO };

  function armazem() {
    const dados = new Map<string, string>();
    return {
      kv: { get: async (chave: string) => dados.get(chave) ?? null, put: async (chave: string, valor: string) => void dados.set(chave, valor) },
      registos: () => [...dados.values()].map((v) => JSON.parse(v)),
    };
  }

  function simularComIA(iaEstado = 200) {
    const chamadas: Chamada[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ url, corpo: JSON.parse(String(init.body)) });
      if (url.includes('anthropic')) return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(ANALISE) }] }), { status: iaEstado });
      return new Response('{}', { status: 200 });
    }));
    return {
      ia: () => chamadas.filter((c) => c.url.includes('anthropic')),
      emails: () => chamadas.filter((c) => c.url.includes('resend')),
    };
  }

  const ligado = (kv: unknown): Env => ({ ...ENV, PEDIDOS: kv as Env['PEDIDOS'], ANTHROPIC_API_KEY: 'sk-teste', SEGREDO_LINKS: 'um segredo comprido só para os testes' });

  it('desligado (faltam as variáveis): o formulário funciona como antes e a IA não é chamada', async () => {
    const { kv, registos } = armazem();
    const servicos = simularComIA();
    const { estado } = await enviar(VALIDO, { ...ENV, PEDIDOS: kv as Env['PEDIDOS'] });
    expect(estado).toBe(200);
    expect(servicos.ia()).toHaveLength(0);
    expect(registos()).toHaveLength(0);
    expect(servicos.emails()).toHaveLength(2); // o aviso habitual e a confirmação ao cliente
  });

  it('ligado: guarda o pedido, pede o rascunho e manda-no-lo com o botão de revisão', async () => {
    const { kv, registos } = armazem();
    const servicos = simularComIA();
    const { estado } = await enviar(VALIDO, ligado(kv));
    expect(estado).toBe(200);

    const [registo] = registos();
    expect(registo).toMatchObject({ negocio: 'kooka', estado: 'rascunho', nome: 'Ana Ribeiro', email: 'ana@exemplo.pt' });
    expect(registo.mensagem).toBe(
      'Negócio: Contabilidade Ribeiro\nWebsite atual: https://contabilidaderibeiro.pt/\nQuer melhorar: Aparecer no Google, Poupar tempo com IA\n' +
        'Tarefa que rouba tempo: Passar faturas para o Excel\nDepois do diagnóstico: prefere que liguemos para o explicar',
    );

    const rascunho = servicos.emails().find((e) => String(e.corpo.subject).startsWith('Pedido novo'));
    expect(rascunho?.corpo.to).toBe('nos@kooka.test');
    expect(rascunho?.corpo.reply_to).toBe('ana@exemplo.pt');
    expect(rascunho?.corpo.text).toContain(RASCUNHO);
    expect(rascunho?.corpo.text).toMatch(/https:\/\/kooka\.test\/pedido\/rever\?id=[0-9a-f-]{36}&s=[0-9a-f]{64}/);
    // Para o cliente só seguiu a confirmação de sempre: o rascunho espera pela nossa aprovação.
    expect(servicos.emails().filter((e) => e.corpo.to === 'ana@exemplo.pt')).toHaveLength(1);
  });

  it('para a IA vão só o primeiro nome e o texto do pedido', async () => {
    const { kv } = armazem();
    const servicos = simularComIA();
    await enviar(VALIDO, ligado(kv));
    const [chamada] = servicos.ia();
    const enviado = JSON.stringify(chamada.corpo.messages);
    expect(enviado).toContain('Primeiro nome de quem escreve: Ana');
    expect(enviado).not.toContain('Ribeiro <');
    expect(enviado).not.toContain('ana@exemplo.pt');
    expect(enviado).not.toContain('912');
    expect(String(chamada.corpo.system)).toContain('KOOKA');
  });

  it('sem website e em inglês: o texto diz o que o negócio faz e a língua do formulário', async () => {
    const { kv, registos } = armazem();
    simularComIA();
    await enviar({ ...VALIDO, lang: 'en', sem_site: 'sim', website: '', atividade: 'Guesthouse near Tomar', objetivos: [], tarefa: '', ligar: 'nao', telemovel: '' }, ligado(kv));
    expect(registos()[0].mensagem).toBe(
      'Língua do formulário: inglês\nNegócio: Contabilidade Ribeiro\nWebsite atual: ainda não tem\nO que faz e onde: Guesthouse near Tomar\n' +
        'Quer melhorar: não disse\nTarefa que rouba tempo: não disse\nDepois do diagnóstico: prefere receber só o email',
    );
  });

  it('IA em baixo: o pedido não se perde e recebemos o aviso sem rascunho', async () => {
    const { kv, registos } = armazem();
    const servicos = simularComIA(500);
    const { estado } = await enviar(VALIDO, ligado(kv));
    expect(estado).toBe(200);
    expect(registos()[0].estado).toBe('sem_rascunho');
    expect(servicos.emails().some((e) => String(e.corpo.subject).startsWith('Pedido de diagnóstico'))).toBe(true);
  });

  it('de ponta a ponta: abrimos o link, aprovamos e só então o cliente recebe a resposta', async () => {
    const { kv, registos } = armazem();
    const servicos = simularComIA();
    const env = ligado(kv);
    await enviar(VALIDO, env);
    const link = /https:\/\/kooka\.test\/pedido\/rever\?id=[0-9a-f-]{36}&s=[0-9a-f]{64}/.exec(
      servicos.emails().find((e) => String(e.corpo.subject).startsWith('Pedido novo'))?.corpo.text ?? '',
    )?.[0] ?? '';
    const ambiente = { ...env, ASSETS: { fetch: async () => new Response('ficheiro') } } as never;
    const ctx = { waitUntil() {} };

    const ver = await worker.fetch(new Request(link), ambiente, ctx);
    expect(ver.status).toBe(200);
    expect(await ver.text()).toContain('Recebemos o pedido de diagnóstico para a Contabilidade Ribeiro.');
    expect(servicos.emails().filter((e) => e.corpo.to === 'ana@exemplo.pt')).toHaveLength(1);

    const aprovado = RASCUNHO.replace('Olá, Ana,', 'Olá, Ana, boa tarde,');
    const enviar2 = await worker.fetch(
      new Request(link, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://kooka.test' }, body: JSON.stringify({ resposta: aprovado }) }),
      ambiente,
      ctx,
    );
    expect(enviar2.status).toBe(200);
    const resposta = servicos.emails().find((e) => e.corpo.subject === 'O seu pedido de diagnóstico · KOOKA');
    expect(resposta?.corpo.to).toBe('ana@exemplo.pt');
    expect(resposta?.corpo.reply_to).toBe('nos@kooka.test');
    expect(resposta?.corpo.text).toBe(aprovado);
    expect(registos()[0]).toMatchObject({ estado: 'enviado', editada: true });
  });

  it('robôs não chegam à IA', async () => {
    const { kv, registos } = armazem();
    const servicos = simularComIA();
    await enviar({ ...VALIDO, empresa_site: 'spam' }, ligado(kv));
    expect(servicos.ia()).toHaveLength(0);
    expect(registos()).toHaveLength(0);
  });
});

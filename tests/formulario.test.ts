// Testes do worker do formulário (worker/diagnostico.ts), sem rede:
// o Notion e o Resend são simulados.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tratarDiagnostico, type Env } from '../worker/diagnostico';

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

  it('aceita o objetivo «Organizar o trabalho interno» (software à medida) e leva-o ao Notion e ao aviso', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...VALIDO, objetivos: ['Organizar o trabalho interno', 'Poupar tempo com IA'] });
    expect(estado).toBe(200);
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p['Quer melhorar'].multi_select).toEqual([{ name: 'Organizar o trabalho interno' }, { name: 'Poupar tempo com IA' }]);
    const aviso = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.text).toContain('Quer melhorar: Organizar o trabalho interno, Poupar tempo com IA');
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

// ------------------------------------------------------------------ pedido de proposta
// O mesmo formulário em modo «proposta» (/proposta/): traz o tipo e o pacote, e não traz objetivos.
const PROPOSTA = {
  tipo: 'proposta',
  pacote: 'website',
  negocio: 'Contabilidade Ribeiro',
  website: 'contabilidaderibeiro.pt',
  sem_site: 'nao',
  notas: 'Cinco páginas, em português e inglês.',
  nome: 'Ana Ribeiro',
  email: 'ana@exemplo.pt',
  ligar: 'sim',
  telemovel: '912 345 678',
  empresa_site: '',
};

describe('pedido de proposta', () => {
  it('guarda o tipo e o pacote no Notion, avisa com o pacote no assunto e confirma na terceira pessoa', async () => {
    const chamadas = simularServicos();
    const { estado, corpo } = await enviar(PROPOSTA);
    expect(estado).toBe(200);
    expect(corpo.ok).toBe(true);

    const notion = chamadas.find((c) => c.url.includes('api.notion.com'))!;
    const p = notion.corpo.properties;
    expect(p.Tipo).toEqual({ select: { name: 'Proposta' } });
    expect(p.Pacote).toEqual({ select: { name: 'Website' } });
    expect(p['Negócio'].rich_text[0].text.content).toBe('Contabilidade Ribeiro');
    expect(p['Quer melhorar'].multi_select).toEqual([]);
    // as notas não têm coluna: ficam escritas dentro da página do pedido
    expect(notion.corpo.children[0].paragraph.rich_text[0].text.content).toBe('Notas: Cinco páginas, em português e inglês.');

    const emails = chamadas.filter((c) => c.url.includes('resend'));
    const aviso = emails.find((e) => e.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Website — Contabilidade Ribeiro (ligar)');
    for (const texto of ['Website (a partir de 1.000 €)', 'contabilidaderibeiro.pt', 'Cinco páginas', 'Ana Ribeiro', 'ana@exemplo.pt', '912 345 678']) {
      expect(aviso.corpo.text).toContain(texto);
    }
    expect(aviso.corpo.text).not.toContain('Quer melhorar');

    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.subject).toBe('Pedido de proposta recebido');
    expect(confirmacao.corpo.text).toContain('Recebemos o seu pedido de proposta para o pacote Website.');
    expect(confirmacao.corpo.text).toContain('Respondemos em 1 dia útil para marcar uma conversa de 20 minutos; a proposta com valor fechado segue depois.');
    // nem diagnóstico, nem «tu», nem «você», nem a palavra proibida
    expect(confirmacao.corpo.text).not.toMatch(/diagnóstico|\btu\b|\bteu\b|você|preço/i);
  });

  it('sem chamada: o assunto do aviso não leva «(ligar)»', async () => {
    const chamadas = simularServicos();
    await enviar({ ...PROPOSTA, pacote: 'website-a-medida', ligar: 'nao', telemovel: '' });
    const aviso = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Website à medida — Contabilidade Ribeiro');
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p.Pacote.select.name).toBe('Website à medida');
  });

  it('recusa um pedido sem pacote ou com um pacote que não existe', async () => {
    const chamadas = simularServicos();
    for (const pacote of [undefined, '', 'a-medida', 'pacote-inventado']) {
      const { estado, corpo } = await enviar({ ...PROPOSTA, pacote });
      expect(estado).toBe(400);
      expect(corpo.erros.pacote).toBe('Escolhe um pacote.');
    }
    expect(chamadas).toHaveLength(0);
  });

  it('automações: a tarefa a automatizar é obrigatória e segue no aviso e no Notion', async () => {
    const chamadas = simularServicos();
    const semTarefa = await enviar({ ...PROPOSTA, pacote: 'automacao-simples' });
    expect(semTarefa.estado).toBe(400);
    expect(semTarefa.corpo.erros.tarefa).toBe('Diz-nos que tarefa queres automatizar.');
    expect(chamadas).toHaveLength(0);

    const { estado } = await enviar({ ...PROPOSTA, pacote: 'automacao-simples', tarefa: 'Passar faturas para o Excel' });
    expect(estado).toBe(200);
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p.Pacote.select.name).toBe('Automação simples');
    expect(p['Tarefa que rouba tempo'].rich_text[0].text.content).toBe('Passar faturas para o Excel');
    const aviso = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Automação simples — Contabilidade Ribeiro (ligar)');
    expect(aviso.corpo.text).toContain('Tarefa a automatizar: Passar faturas para o Excel');
    expect(aviso.corpo.text).toContain('montagem a partir de 200 € + 29 €/mês');
  });

  it('software à medida: o que o software deve fazer é obrigatório e segue no aviso e no Notion', async () => {
    const chamadas = simularServicos();
    const semTarefa = await enviar({ ...PROPOSTA, pacote: 'software-ferramenta-interna' });
    expect(semTarefa.estado).toBe(400);
    expect(semTarefa.corpo.erros.tarefa).toBe('Diz-nos o que queres que o software faça.');
    const semTarefaEn = await enviar({ ...PROPOSTA, lang: 'en', pacote: 'software-plataforma-gestao' });
    expect(semTarefaEn.corpo.erros.tarefa).toBe('Tell us what you want the software to do.');
    expect(chamadas).toHaveLength(0);

    const { estado } = await enviar({ ...PROPOSTA, pacote: 'software-ferramenta-interna', tarefa: 'Gerir as encomendas e o stock num só sítio' });
    expect(estado).toBe(200);
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p.Pacote.select.name).toBe('Ferramenta interna');
    expect(p['Tarefa que rouba tempo'].rich_text[0].text.content).toBe('Gerir as encomendas e o stock num só sítio');
    const emails = chamadas.filter((c) => c.url.includes('resend'));
    const aviso = emails.find((e) => e.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Ferramenta interna — Contabilidade Ribeiro (ligar)');
    expect(aviso.corpo.text).toContain('Pacote: Ferramenta interna (a partir de 3.000 € + 120 €/mês)');
    expect(aviso.corpo.text).toContain('O que o software deve fazer: Gerir as encomendas e o stock num só sítio');
    expect(aviso.corpo.text).not.toContain('Tarefa a automatizar');
    // a confirmação ao cliente: terceira pessoa, o nome do pacote, sem a palavra proibida
    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.text).toContain('Recebemos o seu pedido de proposta para o pacote Ferramenta interna.');
    expect(confirmacao.corpo.text).not.toMatch(/diagnóstico|\btu\b|\bteu\b|você|preço/i);
  });

  it('software à medida: o projeto à medida segue com o nome completo e sem valor', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...PROPOSTA, pacote: 'software-projeto-a-medida', tarefa: 'Uma plataforma para a equipa e para os clientes' });
    expect(estado).toBe(200);
    const aviso = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Software: projeto à medida — Contabilidade Ribeiro (ligar)');
    expect(aviso.corpo.text).toContain('Pacote: Software: projeto à medida (orçamentado)');
    expect(chamadas.find((c) => c.url.includes('notion'))!.corpo.properties.Pacote.select.name).toBe('Software: projeto à medida');
  });

  it('em inglês, a confirmação de um pacote de software leva o nome inglês', async () => {
    const chamadas = simularServicos();
    await enviar({ ...PROPOSTA, lang: 'en', pacote: 'software-plataforma-gestao', tarefa: 'Manage orders and stock in one place' });
    const confirmacao = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.text).toContain("We've received your proposal request for the Management platform package.");
    expect(confirmacao.corpo.text).not.toMatch(/audit|price/i);
  });

  it('websites: a tarefa não é pedida e as notas são opcionais', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar({ ...PROPOSTA, notas: '' });
    expect(estado).toBe(200);
    expect(chamadas.find((c) => c.url.includes('notion'))!.corpo.children).toBeUndefined();
  });

  it('em inglês: valida, avisa-nos da língua e confirma em inglês, com o nome inglês do pacote', async () => {
    const chamadas = simularServicos();
    const semPacote = await enviar({ ...PROPOSTA, lang: 'en', pacote: '' });
    expect(semPacote.corpo.erros.pacote).toBe('Choose a package.');

    await enviar({ ...PROPOSTA, lang: 'en', pacote: 'website-completo' });
    const emails = chamadas.filter((c) => c.url.includes('resend'));
    const aviso = emails.find((e) => e.corpo.to === 'nos@kooka.test')!;
    // o aviso é para nós: fica em português, com o nome do pacote como está no Notion
    expect(aviso.corpo.subject).toBe('Pedido de proposta: Website completo — Contabilidade Ribeiro (ligar)');
    expect(aviso.corpo.text).toContain('inglês');
    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.subject).toBe('Proposal request received');
    expect(confirmacao.corpo.text).toContain("We've received your proposal request for the Complete website package.");
    expect(confirmacao.corpo.text).toContain("We'll reply within 1 working day to book a 20-minute call; the proposal with a fixed quote follows after that.");
    expect(confirmacao.corpo.text).not.toMatch(/audit|price/i);
  });

  it('os nomes ingleses dos pacotes são os do dicionário do site', async () => {
    const { readFileSync } = await import('node:fs');
    const { PACOTES_PROPOSTA } = await import('../src/data/pacotes');
    const { PACOTES_EN } = await import('../worker/diagnostico');
    const dicionario = JSON.parse(readFileSync(new URL('../scripts/traducoes.json', import.meta.url), 'utf8'));
    expect(Object.keys(PACOTES_EN).sort()).toEqual(PACOTES_PROPOSTA.map((p) => p.id).sort());
    for (const p of PACOTES_PROPOSTA) expect(PACOTES_EN[p.id]).toBe(dicionario[p.nomeCompleto]);
  });

  it('os ids dos pacotes não se repetem entre os três serviços', async () => {
    const { PACOTES_PROPOSTA } = await import('../src/data/pacotes');
    const ids = PACOTES_PROPOSTA.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'landing-page', 'website', 'website-completo', 'website-a-medida',
      'automacao-simples', 'automacao-varios-passos', 'automacao-a-medida',
      'software-ferramenta-interna', 'software-plataforma-gestao', 'software-projeto-a-medida',
    ]);
  });

  it('sem JavaScript, redireciona para a página de agradecimento da proposta (e para a inglesa)', async () => {
    simularServicos();
    for (const [lang, destino] of [['pt', '/proposta/obrigado/'], ['en', '/en/proposta/obrigado/']]) {
      const dados = new FormData();
      for (const [k, v] of Object.entries({ ...PROPOSTA, lang })) dados.append(k, String(v));
      const request = new Request('https://kooka.test/api/diagnostico', { method: 'POST', headers: { Origin: 'https://kooka.test' }, body: dados });
      const resposta = await tratarDiagnostico({ request, env: ENV, waitUntil: () => {} });
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get('location')).toBe(destino);
    }
  });

  it('sem JavaScript e com erros, a página de erro volta ao formulário da proposta', async () => {
    simularServicos();
    const dados = new FormData();
    for (const [k, v] of Object.entries({ ...PROPOSTA, pacote: '' })) dados.append(k, String(v));
    const request = new Request('https://kooka.test/api/diagnostico', { method: 'POST', headers: { Origin: 'https://kooka.test' }, body: dados });
    const resposta = await tratarDiagnostico({ request, env: ENV, waitUntil: () => {} });
    expect(resposta.status).toBe(400);
    expect(await resposta.text()).toContain('href="/proposta/"');
  });

  it('as mesmas proteções do diagnóstico: armadilha, tempo e outra origem', async () => {
    const chamadas = simularServicos();
    expect((await enviar({ ...PROPOSTA, empresa_site: 'http://spam.test' })).corpo.ok).toBe(true);
    expect((await enviar({ ...PROPOSTA, tempo: 900 })).corpo.ok).toBe(true);
    expect((await enviar(PROPOSTA, ENV, { Origin: 'https://outro.test' })).estado).toBe(403);
    expect(chamadas).toHaveLength(0);
  });

  it('com TURNSTILE_SECRET e sem token: recusa sem guardar nada', async () => {
    const chamadas = simularServicos();
    const { estado } = await enviar(PROPOSTA, { ...ENV, TURNSTILE_SECRET: 'segredo' });
    expect(estado).toBe(403);
    expect(chamadas).toHaveLength(0);
  });
});

describe('as colunas «Tipo» e «Pacote» do Notion', () => {
  // O Notion recusa o pedido inteiro (400) quando uma coluna não existe.
  function notionSemColunasNovas() {
    const chamadas: Chamada[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const corpo = JSON.parse(String(init.body));
      chamadas.push({ url, corpo });
      if (url.includes('notion') && (corpo.properties.Tipo || corpo.properties.Pacote)) {
        return new Response('{"object":"error","status":400,"code":"validation_error","message":"Tipo is not a property that exists."}', { status: 400 });
      }
      return new Response('{}', { status: 200 });
    }));
    return chamadas;
  }

  it('se as colunas não existirem, o pedido guarda-se na mesma, sem elas', async () => {
    const chamadas = notionSemColunasNovas();
    const { estado } = await enviar(PROPOSTA);
    expect(estado).toBe(200);
    const notion = chamadas.filter((c) => c.url.includes('notion'));
    expect(notion).toHaveLength(2);
    expect(notion[0].corpo.properties.Tipo).toBeDefined();
    expect(notion[1].corpo.properties.Tipo).toBeUndefined();
    expect(notion[1].corpo.properties.Pacote).toBeUndefined();
    expect(notion[1].corpo.properties.Nome.title[0].text.content).toBe('Ana Ribeiro');
    // o pacote não se perde: vai no aviso por email
    const aviso = chamadas.find((c) => c.url.includes('resend') && c.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toContain('Pedido de proposta: Website');
  });

  it('o diagnóstico também fica marcado com o tipo, e sem pacote', async () => {
    const chamadas = simularServicos();
    await enviar({ ...VALIDO, pacote: 'website' });
    const p = chamadas.find((c) => c.url.includes('notion'))!.corpo.properties;
    expect(p.Tipo).toEqual({ select: { name: 'Diagnóstico' } });
    expect(p.Pacote).toBeUndefined();
  });
});

describe('os emails do diagnóstico não mudaram', () => {
  it('o aviso e a confirmação saem como antes do pedido de proposta existir', async () => {
    const chamadas = simularServicos();
    await enviar(VALIDO);
    const emails = chamadas.filter((c) => c.url.includes('resend'));
    const aviso = emails.find((e) => e.corpo.to === 'nos@kooka.test')!;
    expect(aviso.corpo.subject).toBe('Pedido de diagnóstico: Contabilidade Ribeiro (ligar)');
    expect(aviso.corpo.text).toBe([
      'Negócio: Contabilidade Ribeiro',
      'Website atual: https://contabilidaderibeiro.pt/',
      'Quer melhorar: Aparecer no Google, Poupar tempo com IA',
      'Tarefa que rouba tempo: Passar faturas para o Excel',
      'Nome: Ana Ribeiro',
      'Email: ana@exemplo.pt',
      'Ligar para explicar: Sim',
      'Telemóvel: 912 345 678',
    ].join('\n'));
    const confirmacao = emails.find((e) => e.corpo.to === 'ana@exemplo.pt')!;
    expect(confirmacao.corpo.subject).toBe('Pedido de diagnóstico recebido');
    expect(confirmacao.corpo.text).toBe([
      'Olá, Ana.',
      'Recebemos o pedido de diagnóstico para Contabilidade Ribeiro.',
      'O diagnóstico chega a este email no máximo em 2 dias úteis: o que está bem, o que falta, o que recomendamos e quanto costuma custar. É gratuito e não obriga a nada.',
      'Depois, se fizer sentido, falamos 20 minutos. Ligamos para o número que nos deixou.',
      'Se quiser acrescentar alguma coisa, basta responder a este email.',
      'Francisco e Diogo\nKOOKA',
    ].join('\n\n'));
    expect(confirmacao.corpo.html).toContain('<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A1B3D;max-width:560px"><p style="margin:0 0 16px">Olá, Ana.</p>');
    expect(aviso.corpo.html).toContain('<table cellpadding="6" style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse"><tr><td style="color:#44546B;vertical-align:top;white-space:nowrap">Negócio</td>');
  });
});

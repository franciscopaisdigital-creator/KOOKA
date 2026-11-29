// Recebe o formulário de diagnóstico (POST /api/diagnostico).
// Corre no Worker da Cloudflare (ver worker/index.ts), não no browser.
// O que faz, por esta ordem:
//   1. valida os campos (e descarta spam óbvio);
//   2. guarda o pedido na base de dados do Notion;
//   3. avisa-nos por email (Resend);
//   4. envia a confirmação a quem preencheu (só com domínio verificado no Resend).
// O pedido conta como recebido se ficar guardado no Notion OU se o aviso por email seguir;
// se nenhum dos dois funcionar, quem preencheu vê um erro e não fica a pensar que enviou.
//
// Variáveis de ambiente (Cloudflare → Worker → Settings → Variables and Secrets):
//   NOTION_TOKEN            segredo da integração do Notion
//   NOTION_DATA_SOURCE_ID   ID da base de dados "KOOKA — Pedidos de diagnóstico"
//   RESEND_API_KEY          chave da API do Resend
//   NOTIFY_EMAIL            para onde vai o aviso de pedido novo
//   EMAIL_FROM              remetente com domínio verificado, ex.: "KOOKA <ola@dominio.pt>".
//                           Enquanto estiver vazio, usa-se o remetente de teste do Resend,
//                           que só entrega no email da própria conta: o aviso funciona,
//                           a confirmação ao cliente fica desligada.

export interface Env {
  NOTION_TOKEN?: string;
  NOTION_DATA_SOURCE_ID?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL?: string;
  EMAIL_FROM?: string;
}

export interface Contexto {
  request: Request;
  env: Env;
  waitUntil(promessa: Promise<unknown>): void;
}

const INTERESSES = ['Website', 'IA', 'Ambos'] as const;
const MELHORIAS = ['Website novo', 'Ser encontrado', 'Redes sociais', 'Automatizar tarefas', 'Outro'] as const;
const REMETENTE_DE_TESTE = 'KOOKA <onboarding@resend.dev>';
const VERSAO_NOTION = '2026-03-11';

interface Pedido {
  interesse: (typeof INTERESSES)[number];
  nome: string;
  email: string;
  telefone: string;
  negocio: string;
  website: string;
  redes: string;
  melhorar: string[];
  mensagem: string;
}

type Erros = Record<string, string>;

// ---------------------------------------------------------------- entrada

async function lerCampos(request: Request): Promise<Record<string, unknown>> {
  const tipo = request.headers.get('content-type') ?? '';
  if (tipo.includes('application/json')) {
    const corpo = await request.json();
    return corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>) : {};
  }
  const dados = await request.formData();
  const campos: Record<string, unknown> = {};
  for (const chave of new Set(dados.keys())) {
    const valores = dados.getAll(chave).filter((v): v is string => typeof v === 'string');
    campos[chave] = chave === 'melhorar' ? valores : (valores[0] ?? '');
  }
  return campos;
}

const texto = (valor: unknown, maximo: number) =>
  (typeof valor === 'string' ? valor : '').trim().slice(0, maximo);

function normalizarUrl(valor: string): string | null {
  if (!valor) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(valor) ? valor : `https://${valor}`);
    return url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

function validar(campos: Record<string, unknown>): { pedido?: Pedido; erros: Erros } {
  const erros: Erros = {};

  const interesse = texto(campos.interesse, 20);
  if (!(INTERESSES as readonly string[]).includes(interesse)) erros.interesse = 'Escolhe uma opção.';

  const nome = texto(campos.nome, 120);
  if (nome.length < 2) erros.nome = 'Diz-nos o teu nome.';

  const email = texto(campos.email, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) erros.email = 'Confirma o email.';

  const negocio = texto(campos.negocio, 160);
  if (negocio.length < 2) erros.negocio = 'Diz-nos o nome do negócio.';

  const website = normalizarUrl(texto(campos.website, 300));
  if (website === null) erros.website = 'Confirma o endereço do website.';

  const lista = Array.isArray(campos.melhorar) ? campos.melhorar : campos.melhorar ? [campos.melhorar] : [];
  const melhorar = lista.filter((m): m is string => (MELHORIAS as readonly string[]).includes(m as string));

  const consentimento = campos.consentimento;
  if (!(consentimento === true || consentimento === 'on' || consentimento === 'true')) {
    erros.consentimento = 'Precisamos da tua autorização para tratar o pedido.';
  }

  if (Object.keys(erros).length > 0) return { erros };
  return {
    erros,
    pedido: {
      interesse: interesse as Pedido['interesse'],
      nome,
      email,
      telefone: texto(campos.telefone, 40),
      negocio,
      website: website ?? '',
      redes: texto(campos.redes, 600),
      melhorar: [...new Set(melhorar)],
      mensagem: texto(campos.mensagem, 4000),
    },
  };
}

// ---------------------------------------------------------------- Notion

// O Notion aceita no máximo 2000 caracteres por bloco de texto.
const richText = (valor: string) =>
  (valor.match(/[\s\S]{1,2000}/g) ?? []).map((parte) => ({ text: { content: parte } }));

async function guardarNoNotion(pedido: Pedido, env: Env): Promise<boolean> {
  if (!env.NOTION_TOKEN || !env.NOTION_DATA_SOURCE_ID) return false;

  const propriedades: Record<string, unknown> = {
    Nome: { title: richText(pedido.nome) },
    Estado: { select: { name: 'Novo' } },
    Interesse: { select: { name: pedido.interesse } },
    Email: { email: pedido.email },
    'Negócio': { rich_text: richText(pedido.negocio) },
    'Quer melhorar': { multi_select: pedido.melhorar.map((name) => ({ name })) },
    'Consentimento RGPD': { checkbox: true },
  };
  if (pedido.telefone) propriedades.Telefone = { phone_number: pedido.telefone };
  if (pedido.website) propriedades['Website atual'] = { url: pedido.website };
  if (pedido.redes) propriedades['Redes e Google Business'] = { rich_text: richText(pedido.redes) };
  if (pedido.mensagem) propriedades.Mensagem = { rich_text: richText(pedido.mensagem) };

  const resposta = await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.NOTION_TOKEN}`,
      'Notion-Version': VERSAO_NOTION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ parent: { data_source_id: env.NOTION_DATA_SOURCE_ID }, properties: propriedades }),
  });
  if (!resposta.ok) {
    console.error('Notion:', resposta.status, await resposta.text());
    return false;
  }
  return true;
}

// ---------------------------------------------------------------- email (Resend)

const escapar = (valor: string) =>
  valor.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

async function enviarEmail(
  env: Env,
  mensagem: { to: string; subject: string; html: string; text: string; reply_to?: string },
): Promise<boolean> {
  if (!env.RESEND_API_KEY) return false;
  const resposta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM || REMETENTE_DE_TESTE, ...mensagem }),
  });
  if (!resposta.ok) {
    console.error('Resend:', resposta.status, await resposta.text());
    return false;
  }
  return true;
}

function avisoInterno(pedido: Pedido) {
  const linhas: [string, string][] = [
    ['Interesse', pedido.interesse],
    ['Nome', pedido.nome],
    ['Email', pedido.email],
    ['Telefone', pedido.telefone || '—'],
    ['Negócio', pedido.negocio],
    ['Website atual', pedido.website || '—'],
    ['Redes e Google Business', pedido.redes || '—'],
    ['Quer melhorar', pedido.melhorar.join(', ') || '—'],
    ['Mensagem', pedido.mensagem || '—'],
  ];
  return {
    subject: `Pedido de diagnóstico: ${pedido.negocio} (${pedido.interesse})`,
    text: linhas.map(([campo, valor]) => `${campo}: ${valor}`).join('\n'),
    html:
      '<table cellpadding="6" style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse">' +
      linhas
        .map(
          ([campo, valor]) =>
            `<tr><td style="color:#44546B;vertical-align:top;white-space:nowrap">${escapar(campo)}</td>` +
            `<td style="color:#0A1B3D;white-space:pre-wrap">${escapar(valor)}</td></tr>`,
        )
        .join('') +
      '</table>',
  };
}

// Copy provisório: rever com o resto do copy do site.
function confirmacao(pedido: Pedido) {
  const primeiroNome = pedido.nome.split(/\s+/)[0];
  const paragrafos = [
    `Olá, ${primeiroNome}.`,
    `Recebemos o teu pedido de diagnóstico para ${pedido.negocio}.`,
    'Vamos analisar o que nos enviaste e respondemos para este email com o diagnóstico: o que encontrámos e o que faríamos a seguir. É gratuito e não te compromete a nada.',
    'Se quiseres acrescentar alguma coisa, basta responderes a este email.',
    'Francisco e Diogo\nKOOKA',
  ];
  return {
    subject: 'Recebemos o teu pedido de diagnóstico',
    text: paragrafos.join('\n\n'),
    html:
      '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A1B3D;max-width:560px">' +
      paragrafos.map((p) => `<p style="margin:0 0 16px">${escapar(p).replace(/\n/g, '<br>')}</p>`).join('') +
      '</div>',
  };
}

// ---------------------------------------------------------------- resposta

function responder(request: Request, estado: number, corpo: { ok: boolean; mensagem?: string; erros?: Erros }) {
  // O formulário envia por fetch e pede JSON. Sem JavaScript, o browser envia o formulário
  // normalmente: aí respondemos com um redirecionamento ou com uma página simples de erro.
  if ((request.headers.get('accept') ?? '').includes('application/json')) {
    return new Response(JSON.stringify(corpo), {
      status: estado,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  if (corpo.ok) {
    return new Response(null, { status: 303, headers: { Location: '/diagnostico/obrigado/' } });
  }
  const detalhes = [corpo.mensagem, ...Object.values(corpo.erros ?? {})].filter(Boolean) as string[];
  return new Response(
    '<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>Não foi possível enviar — KOOKA</title>' +
      '<body style="font-family:Arial,sans-serif;max-width:560px;margin:15vh auto;padding:0 24px;color:#0A1B3D">' +
      '<h1 style="font-size:28px">Não foi possível enviar o pedido.</h1>' +
      `<ul>${detalhes.map((d) => `<li>${escapar(d)}</li>`).join('')}</ul>` +
      '<p><a href="/diagnostico/" style="color:#006ADC">Voltar ao formulário</a></p></body></html>',
    { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

const ERRO_GERAL = 'Não conseguimos registar o teu pedido. Tenta outra vez daqui a pouco.';

// ---------------------------------------------------------------- handler

export async function tratarDiagnostico({ request, env, waitUntil }: Contexto): Promise<Response> {
  // Só aceita pedidos vindos do próprio site.
  const origem = request.headers.get('origin');
  if (origem) {
    let mesmaOrigem = false;
    try {
      mesmaOrigem = new URL(origem).host === new URL(request.url).host;
    } catch {
      // origem inválida (ex.: "null"): fica recusado
    }
    if (!mesmaOrigem) return responder(request, 403, { ok: false, mensagem: 'Pedido recusado.' });
  }

  let campos: Record<string, unknown>;
  try {
    campos = await lerCampos(request);
  } catch {
    return responder(request, 400, { ok: false, mensagem: 'Não conseguimos ler o formulário.' });
  }

  // Campo-armadilha: está escondido, por isso só um robô o preenche.
  // Responde-se como se tivesse corrido bem, mas não se guarda nem se envia nada.
  if (texto(campos.empresa_site, 200) !== '') return responder(request, 200, { ok: true });

  const { pedido, erros } = validar(campos);
  if (!pedido) {
    return responder(request, 400, { ok: false, mensagem: 'Há campos por corrigir.', erros });
  }

  const [guardado, avisado] = await Promise.all([
    guardarNoNotion(pedido, env).catch((erro) => (console.error('Notion:', erro), false)),
    env.NOTIFY_EMAIL
      ? enviarEmail(env, { to: env.NOTIFY_EMAIL, reply_to: pedido.email, ...avisoInterno(pedido) }).catch(
          (erro) => (console.error('Resend:', erro), false),
        )
      : Promise.resolve(false),
  ]);

  if (!guardado && !avisado) {
    console.error('Pedido de diagnóstico perdido: nem Notion nem email funcionaram.');
    return responder(request, 502, { ok: false, mensagem: ERRO_GERAL });
  }

  // Confirmação a quem preencheu: só com remetente de domínio verificado.
  if (env.EMAIL_FROM) {
    waitUntil(
      enviarEmail(env, { to: pedido.email, reply_to: env.NOTIFY_EMAIL, ...confirmacao(pedido) }).catch((erro) =>
        console.error('Resend (confirmação):', erro),
      ),
    );
  }

  return responder(request, 200, { ok: true });
}

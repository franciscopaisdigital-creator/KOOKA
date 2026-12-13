// Recebe o formulário de diagnóstico e o do pedido de proposta (os dois em POST /api/diagnostico).
// É o mesmo formulário em dois modos: o campo «tipo» diz qual é.
// Corre no Worker da Cloudflare (ver worker/index.ts), não no browser.
// O que faz, por esta ordem:
//   1. valida os campos (e descarta spam óbvio);
//   2. guarda o pedido na base de dados do Notion;
//   3. avisa-nos por email (Resend);
//   4. envia a confirmação a quem preencheu (só com domínio verificado no Resend);
//   5. se a automação "resposta rápida a pedidos" estiver ligada (ver abaixo), prepara o rascunho
//      da primeira resposta e manda-no-lo para rever. Nada sai para o cliente sem aprovarmos.
//
// Campos que chegam do formulário (src/components/Formulario.astro):
//   negocio, website | sem_site=sim + atividade, objetivos[], tarefa, nome, email,
//   ligar=sim|nao, telemovel (obrigatório com ligar=sim), empresa_site (armadilha para robôs),
//   tempo (ms desde que a página abriu), cf-turnstile-response (token do Cloudflare Turnstile).
// No pedido de proposta (tipo=proposta) vêm também:
//   pacote (o id de um pacote de src/data/pacotes.ts, obrigatório),
//   tarefa (a tarefa a automatizar: obrigatória nos pacotes de automações) e notas (opcional).
//   Não traz objetivos[].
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
//   TURNSTILE_SECRET        chave secreta do widget Turnstile (segredo). Enquanto não existir,
//                           o Turnstile não é exigido (o resto das proteções continua ativo).
//
// Rascunho da primeira resposta (automacoes/resposta-pedidos). Só fica ligado quando existem as
// três coisas; sem elas, o formulário funciona exatamente como antes:
//   PEDIDOS                 armazém Workers KV (ligação no wrangler.jsonc)
//   ANTHROPIC_API_KEY       chave da API da Anthropic (segredo)
//   SEGREDO_LINKS           segredo com que se assinam os links de "Rever e enviar"
//   IA_MODELO               opcional: outro modelo
// O rascunho vai para o NOTIFY_EMAIL. Para a IA seguem só o primeiro nome e o texto do pedido
// (textoDoDiagnostico ou textoDaProposta): o email e o telemóvel nunca saem daqui.
// Os pedidos de proposta (tipo=proposta) usam as definições KOOKA_PROPOSTA: sem diagnóstico, a
// resposta confirma o pacote e propõe marcar a conversa. Os de diagnóstico não mudam.

import { registarPedido, type Armazem } from '../automacoes/resposta-pedidos/src/pedido';
import { KOOKA, KOOKA_PROPOSTA } from '../automacoes/resposta-pedidos/src/negocios';

import { PACOTES_PROPOSTA, type PacoteProposta } from '../src/data/pacotes';

export interface Env {
  NOTION_TOKEN?: string;
  NOTION_DATA_SOURCE_ID?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL?: string;
  EMAIL_FROM?: string;
  TURNSTILE_SECRET?: string;
  PEDIDOS?: Armazem;
  ANTHROPIC_API_KEY?: string;
  IA_MODELO?: string;
  SEGREDO_LINKS?: string;
}

/** Chave das definições da KOOKA em automacoes/resposta-pedidos/src/negocios.ts. */
export const NEGOCIO_KOOKA = 'kooka';
/** Chave das definições dos pedidos de proposta da KOOKA (o mesmo ficheiro). */
export const NEGOCIO_KOOKA_PROPOSTA = 'kooka-proposta';

/** A automação só corre com o armazém, a chave da IA e o segredo dos links. */
export const rascunhoLigado = (env: Env): env is Env & { PEDIDOS: Armazem } =>
  Boolean(env.PEDIDOS && env.ANTHROPIC_API_KEY && env.SEGREDO_LINKS && env.NOTIFY_EMAIL);

export interface Contexto {
  request: Request;
  env: Env;
  waitUntil(promessa: Promise<unknown>): void;
}

const OBJETIVOS = [
  'Ter mais clientes',
  'Aparecer no Google',
  'Aparecer nas respostas da IA',
  'Um design mais atual',
  'Poupar tempo com IA',
  'Ainda não sei',
] as const;
// Envios mais rápidos do que isto (desde que a página abriu) são quase de certeza robôs.
const TEMPO_MINIMO_MS = 3000;
const REMETENTE_DE_TESTE = 'KOOKA <onboarding@resend.dev>';
const VERSAO_NOTION = '2026-03-11';

type Lang = 'pt' | 'en';
type Tipo = 'diagnostico' | 'proposta';

// Os nomes dos pacotes em inglês, para os emails a quem pediu a proposta numa página inglesa.
// São os do dicionário do site (scripts/traducoes.json); um teste confirma que não se afastam.
export const PACOTES_EN: Record<string, string> = {
  'landing-page': 'Landing page',
  website: 'Website',
  'website-que-capta-clientes': 'Website that wins clients',
  'website-a-medida': 'Custom website',
  'automacao-simples': 'Simple automation',
  'automacao-varios-passos': 'Multi-step automation',
  'automacao-a-medida': 'Custom system',
};

// Mensagens para quem preenche o formulário, na língua da página de onde veio.
const MSG = {
  pt: {
    negocio: 'Diz-nos o nome do negócio.',
    atividade: 'Diz-nos o que faz o teu negócio, e onde.',
    website: 'Confirma o endereço do website.',
    nome: 'Diz-nos o teu nome.',
    email: 'Confirma o email.',
    telemovel: 'Falta o teu número. Se preferires só o email, desliga a opção da chamada.',
    pacote: 'Escolhe um pacote.',
    tarefa: 'Diz-nos que tarefa queres automatizar.',
    recusado: 'Pedido recusado.',
    lerFormulario: 'Não conseguimos ler o formulário.',
    porCorrigir: 'Há campos por corrigir.',
    robo: 'Não conseguimos confirmar que não és um robô. Atualiza a página e tenta outra vez.',
    geral: 'Não conseguimos registar o teu pedido. Tenta outra vez daqui a pouco.',
    falhaTitulo: 'Não foi possível enviar o pedido.',
    falhaVoltar: 'Voltar ao formulário',
  },
  en: {
    negocio: 'Tell us the name of your business.',
    atividade: 'Tell us what your business does, and where.',
    website: 'Please check the website address.',
    nome: 'Tell us your name.',
    email: 'Please check the email address.',
    telemovel: "Your number is missing. If you'd rather stick to email, turn off the call option.",
    pacote: 'Choose a package.',
    tarefa: 'Tell us which task you want to automate.',
    recusado: 'Request refused.',
    lerFormulario: "We couldn't read the form.",
    porCorrigir: 'Some fields need fixing.',
    robo: "We couldn't confirm you're not a robot. Refresh the page and try again.",
    geral: "We couldn't register your request. Please try again in a moment.",
    falhaTitulo: "We couldn't send your request.",
    falhaVoltar: 'Back to the form',
  },
} as const;

interface Pedido {
  lang: Lang;
  tipo: Tipo;
  /** Só no pedido de proposta: o pacote pedido. */
  pacote: PacoteProposta | null;
  /** Só no pedido de proposta: o que mais devemos saber (opcional). */
  notas: string;
  negocio: string;
  semSite: boolean;
  website: string;
  atividade: string;
  objetivos: string[];
  tarefa: string;
  nome: string;
  email: string;
  ligar: boolean;
  telemovel: string;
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
    campos[chave] = chave === 'objetivos' ? valores : (valores[0] ?? '');
  }
  return campos;
}

const texto = (valor: unknown, maximo: number) =>
  (typeof valor === 'string' ? valor : '').trim().slice(0, maximo);

const sim = (valor: unknown) => valor === true || valor === 'sim' || valor === 'on' || valor === 'true';

function normalizarUrl(valor: string): string | null {
  if (!valor) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(valor) ? valor : `https://${valor}`);
    return url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

function validar(campos: Record<string, unknown>, lang: Lang, tipo: Tipo): { pedido?: Pedido; erros: Erros } {
  const erros: Erros = {};
  const m = MSG[lang];

  // Pedido de proposta: o pacote tem de ser um dos que existem; nas automações, a tarefa é obrigatória.
  // No diagnóstico não há pacote: se vier algum, ignora-se.
  let pacote: PacoteProposta | null = null;
  const tarefa = texto(campos.tarefa, 4000);
  if (tipo === 'proposta') {
    pacote = PACOTES_PROPOSTA.find((p) => p.id === campos.pacote) ?? null;
    if (!pacote) erros.pacote = m.pacote;
    else if (pacote.servico === 'automacoes' && tarefa.length < 2) erros.tarefa = m.tarefa;
  }

  const negocio = texto(campos.negocio, 160);
  if (negocio.length < 2) erros.negocio = m.negocio;

  // Com website, precisamos do endereço; sem website, do que faz o negócio e onde.
  const semSite = sim(campos.sem_site);
  let website = '';
  let atividade = '';
  if (semSite) {
    atividade = texto(campos.atividade, 300);
    if (atividade.length < 2) erros.atividade = m.atividade;
  } else {
    const url = normalizarUrl(texto(campos.website, 300));
    if (!url) erros.website = m.website;
    website = url ?? '';
  }

  const lista = Array.isArray(campos.objetivos) ? campos.objetivos : campos.objetivos ? [campos.objetivos] : [];
  const objetivos = lista.filter((o): o is string => (OBJETIVOS as readonly string[]).includes(o as string));

  const nome = texto(campos.nome, 120);
  if (nome.length < 2) erros.nome = m.nome;

  const email = texto(campos.email, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) erros.email = m.email;

  // A chamada vem ligada por omissão: com ela, o telemóvel é obrigatório.
  const ligar = sim(campos.ligar);
  const telemovel = texto(campos.telemovel, 40);
  if (ligar && telemovel.replace(/\D/g, '').length < 9) {
    erros.telemovel = m.telemovel;
  }

  if (Object.keys(erros).length > 0) return { erros };
  return {
    erros,
    pedido: {
      lang,
      tipo,
      pacote,
      notas: tipo === 'proposta' ? texto(campos.notas, 4000) : '',
      negocio,
      semSite,
      website,
      atividade,
      objetivos: tipo === 'proposta' ? [] : [...new Set(objetivos)],
      tarefa,
      nome,
      email,
      ligar,
      telemovel: ligar ? telemovel : texto(campos.telemovel, 40),
    },
  };
}

// ---------------------------------------------------------------- Turnstile

// Confirma o token do Cloudflare Turnstile. Se a própria Cloudflare não responder,
// deixa passar (e regista): perder um pedido verdadeiro custa mais do que um robô ocasional.
async function turnstileValido(token: string, ip: string | null, segredo: string): Promise<boolean> {
  try {
    const resposta = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: segredo, response: token, ...(ip ? { remoteip: ip } : {}) }),
    });
    const corpo = (await resposta.json().catch(() => ({}))) as { success?: boolean; 'error-codes'?: string[] };
    if (corpo.success === true) return true;
    console.warn('Turnstile recusou o pedido:', corpo['error-codes'] ?? resposta.status);
    return false;
  } catch (erro) {
    console.error('Turnstile indisponível, o pedido segue sem confirmação:', erro);
    return true;
  }
}

// ---------------------------------------------------------------- Notion

// O Notion aceita no máximo 2000 caracteres por bloco de texto.
const richText = (valor: string) =>
  (valor.match(/[\s\S]{1,2000}/g) ?? []).map((parte) => ({ text: { content: parte } }));

// As duas colunas do pedido de proposta («Tipo» e «Pacote», as duas de escolha única).
// Vão à parte porque são mais novas do que a base de dados: se alguém as apagar ou lhes mudar o nome,
// o pedido guarda-se na mesma, sem elas (ver guardarNoNotion).
function colunasDaProposta(pedido: Pedido): Record<string, unknown> {
  return {
    Tipo: { select: { name: pedido.tipo === 'proposta' ? 'Proposta' : 'Diagnóstico' } },
    ...(pedido.pacote ? { Pacote: { select: { name: pedido.pacote.nomeCompleto } } } : {}),
  };
}

async function guardarNoNotion(pedido: Pedido, env: Env): Promise<boolean> {
  if (!env.NOTION_TOKEN || !env.NOTION_DATA_SOURCE_ID) return false;

  // Nomes das colunas da base de dados "KOOKA — Pedidos de diagnóstico".
  const propriedades: Record<string, unknown> = {
    Nome: { title: richText(pedido.nome) },
    Estado: { select: { name: 'Novo' } },
    Email: { email: pedido.email },
    'Negócio': { rich_text: richText(pedido.negocio) },
    'Quer melhorar': { multi_select: pedido.objetivos.map((name) => ({ name })) },
    Ligar: { checkbox: pedido.ligar },
  };
  if (pedido.telemovel) propriedades.Telefone = { phone_number: pedido.telemovel };
  if (pedido.website) propriedades['Website atual'] = { url: pedido.website };
  if (pedido.atividade) propriedades['O que faz e onde'] = { rich_text: richText(pedido.atividade) };
  if (pedido.tarefa) propriedades['Tarefa que rouba tempo'] = { rich_text: richText(pedido.tarefa) };

  // As notas do pedido de proposta não têm coluna: ficam escritas dentro da página do pedido.
  const corpo = pedido.notas
    ? { children: [{ object: 'block', type: 'paragraph', paragraph: { rich_text: richText(`Notas: ${pedido.notas}`) } }] }
    : {};

  const criar = (properties: Record<string, unknown>) =>
    fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.NOTION_TOKEN}`,
        'Notion-Version': VERSAO_NOTION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ parent: { data_source_id: env.NOTION_DATA_SOURCE_ID }, properties, ...corpo }),
    });

  let resposta = await criar({ ...propriedades, ...colunasDaProposta(pedido) });
  if (resposta.status === 400) {
    // O Notion recusa o pedido inteiro se uma coluna não existir. Para não perder o pedido por causa
    // das duas colunas novas, tenta-se outra vez sem elas (um 400 não chega a criar nada, por isso
    // não há pedidos em duplicado).
    console.error('Notion recusou o pedido; segunda tentativa sem «Tipo» e «Pacote»:', await resposta.text());
    resposta = await criar(propriedades);
  }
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

const tabela = (linhas: [string, string][]) =>
  '<table cellpadding="6" style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse">' +
  linhas
    .map(
      ([campo, valor]) =>
        `<tr><td style="color:#44546B;vertical-align:top;white-space:nowrap">${escapar(campo)}</td>` +
        `<td style="color:#0A1B3D;white-space:pre-wrap">${escapar(valor)}</td></tr>`,
    )
    .join('') +
  '</table>';

// Aviso de um pedido de proposta: o pacote à cabeça, e sem as perguntas que só o diagnóstico faz.
function avisoDeProposta(pedido: Pedido, pacote: PacoteProposta) {
  const linhas: [string, string][] = [
    ['Pacote', `${pacote.nomeCompleto} (${pacote.investimento})`],
    ['Negócio', pedido.negocio],
    ['Website atual', pedido.semSite ? 'Ainda não tem website' : pedido.website],
    ...(pedido.semSite ? [['O que faz e onde', pedido.atividade] as [string, string]] : []),
    ...(pacote.servico === 'automacoes' ? [['Tarefa a automatizar', pedido.tarefa] as [string, string]] : []),
    ['Notas', pedido.notas || '—'],
    ...(pedido.lang === 'en' ? [['Língua', 'inglês (respondam em inglês)'] as [string, string]] : []),
    ['Nome', pedido.nome],
    ['Email', pedido.email],
    ['Ligar para marcar a conversa', pedido.ligar ? 'Sim' : 'Não, só email'],
    ['Telemóvel', pedido.telemovel || '—'],
  ];
  return {
    subject: `Pedido de proposta: ${pacote.nomeCompleto} — ${pedido.negocio}${pedido.ligar ? ' (ligar)' : ''}`,
    text: linhas.map(([campo, valor]) => `${campo}: ${valor}`).join('\n'),
    html: tabela(linhas),
  };
}

function avisoInterno(pedido: Pedido) {
  if (pedido.pacote) return avisoDeProposta(pedido, pedido.pacote);
  const linhas: [string, string][] = [
    ['Negócio', pedido.negocio],
    ['Website atual', pedido.semSite ? 'Ainda não tem website' : pedido.website],
    ...(pedido.semSite ? [['O que faz e onde', pedido.atividade] as [string, string]] : []),
    ['Quer melhorar', pedido.objetivos.join(', ') || '—'],
    ['Tarefa que rouba tempo', pedido.tarefa || '—'],
    ...(pedido.lang === 'en' ? [['Língua', 'inglês (respondam em inglês)'] as [string, string]] : []),
    ['Nome', pedido.nome],
    ['Email', pedido.email],
    ['Ligar para explicar', pedido.ligar ? 'Sim' : 'Não, só email'],
    ['Telemóvel', pedido.telemovel || '—'],
  ];
  return {
    subject: `Pedido de diagnóstico: ${pedido.negocio}${pedido.ligar ? ' (ligar)' : ''}`,
    text: linhas.map(([campo, valor]) => `${campo}: ${valor}`).join('\n'),
    html: tabela(linhas),
  };
}

const corpoDoEmail = (paragrafos: string[]) => ({
  text: paragrafos.join('\n\n'),
  html:
    '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A1B3D;max-width:560px">' +
    paragrafos.map((p) => `<p style="margin:0 0 16px">${escapar(p).replace(/\n/g, '<br>')}</p>`).join('') +
    '</div>',
});

// Confirmação de um pedido de proposta. Em português, na terceira pessoa (sem «tu» nem «você»).
function confirmacaoDeProposta(pedido: Pedido, pacote: PacoteProposta) {
  const primeiroNome = pedido.nome.split(/\s+/)[0];
  const paragrafos = pedido.lang === 'en' ? [
    `Hello, ${primeiroNome}.`,
    `We've received your proposal request for the ${PACOTES_EN[pacote.id] ?? pacote.nomeCompleto} package.`,
    "We'll reply within 1 working day to book a 20-minute call; the proposal with a fixed quote follows after that." +
      (pedido.ligar ? " We'll call the number you left us." : ''),
    "If you'd like to add anything, just reply to this email.",
    'Francisco and Diogo\nKOOKA',
  ] : [
    `Olá, ${primeiroNome}.`,
    `Recebemos o seu pedido de proposta para o pacote ${pacote.nomeCompleto}.`,
    'Respondemos em 1 dia útil para marcar uma conversa de 20 minutos; a proposta com valor fechado segue depois.' +
      (pedido.ligar ? ' Ligamos para o número que nos deixou.' : ''),
    'Se quiser acrescentar alguma coisa, basta responder a este email.',
    'Francisco e Diogo\nKOOKA',
  ];
  return {
    subject: pedido.lang === 'en' ? 'Proposal request received' : 'Pedido de proposta recebido',
    ...corpoDoEmail(paragrafos),
  };
}

/**
 * O pedido num só texto, uma linha por campo: é o que a IA lê para preparar o rascunho.
 * Não leva o nome, o email nem o telemóvel. O formato é o dos pedidos de teste
 * (automacoes/resposta-pedidos/experiencia/pedidos.json): mudar aqui é mudar lá.
 */
export function textoDoDiagnostico(pedido: Pedido): string {
  const numaLinha = (valor: string) => valor.replace(/\s+/g, ' ').trim();
  return [
    ...(pedido.lang === 'en' ? ['Língua do formulário: inglês'] : []),
    `Negócio: ${numaLinha(pedido.negocio)}`,
    `Website atual: ${pedido.semSite ? 'ainda não tem' : pedido.website}`,
    ...(pedido.semSite ? [`O que faz e onde: ${numaLinha(pedido.atividade)}`] : []),
    `Quer melhorar: ${pedido.objetivos.join(', ') || 'não disse'}`,
    `Tarefa que rouba tempo: ${numaLinha(pedido.tarefa) || 'não disse'}`,
    `Depois do diagnóstico: ${pedido.ligar ? 'prefere que liguemos para o explicar' : 'prefere receber só o email'}`,
  ].join('\n');
}

/**
 * O pedido de proposta num só texto, uma linha por campo, para a IA (definições KOOKA_PROPOSTA).
 * Tal como no diagnóstico, não leva o nome, o email nem o telemóvel. O formato é o dos pedidos de
 * teste p1 a p8 (automacoes/resposta-pedidos/experiencia/pedidos.json): mudar aqui é mudar lá.
 */
export function textoDaProposta(pedido: Pedido & { pacote: PacoteProposta }): string {
  const numaLinha = (valor: string) => valor.replace(/\s+/g, ' ').trim();
  const { pacote } = pedido;
  return [
    ...(pedido.lang === 'en' ? ['Língua do formulário: inglês'] : []),
    `Pacote: ${pedido.lang === 'en' ? (PACOTES_EN[pacote.id] ?? pacote.nomeCompleto) : pacote.nomeCompleto}`,
    `Serviço: ${pacote.servico === 'automacoes' ? 'automações' : 'websites'}`,
    `Negócio: ${numaLinha(pedido.negocio)}`,
    `Website atual: ${pedido.semSite ? 'ainda não tem' : pedido.website}`,
    ...(pedido.semSite ? [`O que faz e onde: ${numaLinha(pedido.atividade)}`] : []),
    ...(pacote.servico === 'automacoes' ? [`Tarefa a automatizar: ${numaLinha(pedido.tarefa) || 'não disse'}`] : []),
    `O que devemos saber: ${numaLinha(pedido.notas) || 'não disse'}`,
    `Para marcar a conversa: ${pedido.ligar ? 'prefere que liguemos' : 'prefere tratar por email'}`,
  ].join('\n');
}

// Confirmação para quem preencheu (só sai com domínio verificado no Resend).
function confirmacao(pedido: Pedido) {
  if (pedido.pacote) return confirmacaoDeProposta(pedido, pedido.pacote);
  const primeiroNome = pedido.nome.split(/\s+/)[0];
  const paragrafos = pedido.lang === 'en' ? [
    `Hello, ${primeiroNome}.`,
    `We've received the audit request for ${pedido.negocio}.`,
    "The audit lands in this inbox within 2 working days: what's working, what's missing, what we recommend and what it usually costs. It's free and commits you to nothing.",
    'Then, if it makes sense, we talk for 20 minutes.' + (pedido.ligar ? ' We\'ll call the number you left us.' : ''),
    "If you'd like to add anything, just reply to this email.",
    'Francisco and Diogo\nKOOKA',
  ] : [
    `Olá, ${primeiroNome}.`,
    `Recebemos o pedido de diagnóstico para ${pedido.negocio}.`,
    'O diagnóstico chega a este email em até 2 dias úteis: o que está bem, o que falta, o que recomendamos e quanto costuma custar. É gratuito e não obriga a nada.',
    'Depois, se fizer sentido, falamos 20 minutos.' + (pedido.ligar ? ' Ligamos para o número que nos deixou.' : ''),
    'Se quiser acrescentar alguma coisa, basta responder a este email.',
    'Francisco e Diogo\nKOOKA',
  ];
  return {
    subject: pedido.lang === 'en' ? 'Audit request received' : 'Pedido de diagnóstico recebido',
    ...corpoDoEmail(paragrafos),
  };
}

// ---------------------------------------------------------------- resposta

function responder(
  request: Request,
  estado: number,
  corpo: { ok: boolean; mensagem?: string; erros?: Erros },
  lang: Lang = 'pt',
  tipo: Tipo = 'diagnostico',
) {
  // A página de onde veio o pedido: /diagnostico/ ou /proposta/ (em inglês, com /en à frente).
  const pagina = `${lang === 'en' ? '/en' : ''}/${tipo === 'proposta' ? 'proposta' : 'diagnostico'}/`;
  // O formulário envia por fetch e pede JSON. Sem JavaScript, o browser envia o formulário
  // normalmente: aí respondemos com um redirecionamento ou com uma página simples de erro.
  if ((request.headers.get('accept') ?? '').includes('application/json')) {
    return new Response(JSON.stringify(corpo), {
      status: estado,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  if (corpo.ok) {
    return new Response(null, { status: 303, headers: { Location: `${pagina}obrigado/` } });
  }
  const detalhes = [corpo.mensagem, ...Object.values(corpo.erros ?? {})].filter(Boolean) as string[];
  return new Response(
    `<!doctype html><html lang="${lang === 'en' ? 'en' : 'pt-PT'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
      `<title>${MSG[lang].falhaTitulo} — KOOKA</title>` +
      '<body style="font-family:Arial,sans-serif;max-width:560px;margin:15vh auto;padding:0 24px;color:#0A1B3D">' +
      `<h1 style="font-size:28px">${MSG[lang].falhaTitulo}</h1>` +
      `<ul>${detalhes.map((d) => `<li>${escapar(d)}</li>`).join('')}</ul>` +
      `<p><a href="${pagina}" style="color:#006ADC">${MSG[lang].falhaVoltar}</a></p></body></html>`,
    { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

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
    if (!mesmaOrigem) return responder(request, 403, { ok: false, mensagem: MSG.pt.recusado });
  }

  let campos: Record<string, unknown>;
  try {
    campos = await lerCampos(request);
  } catch {
    return responder(request, 400, { ok: false, mensagem: MSG.pt.lerFormulario });
  }

  // A língua da página de onde veio o pedido decide a língua das respostas e dos emails.
  const lang: Lang = campos.lang === 'en' ? 'en' : 'pt';
  // O modo do formulário: diagnóstico (por omissão) ou pedido de proposta.
  const tipo: Tipo = campos.tipo === 'proposta' ? 'proposta' : 'diagnostico';

  // Campo-armadilha: está escondido, por isso só um robô o preenche.
  // Responde-se como se tivesse corrido bem, mas não se guarda nem se envia nada.
  if (texto(campos.empresa_site, 200) !== '') return responder(request, 200, { ok: true }, lang, tipo);

  // Preenchido depressa demais para ser uma pessoa: mesmo tratamento que a armadilha.
  const tempo = Number(campos.tempo);
  if (Number.isFinite(tempo) && tempo > 0 && tempo < TEMPO_MINIMO_MS) return responder(request, 200, { ok: true }, lang, tipo);

  const { pedido, erros } = validar(campos, lang, tipo);
  if (!pedido) {
    return responder(request, 400, { ok: false, mensagem: MSG[lang].porCorrigir, erros }, lang, tipo);
  }

  // Cloudflare Turnstile: só é exigido quando a chave secreta está configurada.
  if (env.TURNSTILE_SECRET) {
    const token = texto(campos['cf-turnstile-response'], 2048);
    const ip = request.headers.get('cf-connecting-ip');
    if (!token || !(await turnstileValido(token, ip, env.TURNSTILE_SECRET))) {
      return responder(request, 403, { ok: false, mensagem: MSG[lang].robo }, lang, tipo);
    }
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
    console.error(`Pedido de ${tipo === 'proposta' ? 'proposta' : 'diagnóstico'} perdido: nem Notion nem email funcionaram.`);
    return responder(request, 502, { ok: false, mensagem: MSG[lang].geral }, lang, tipo);
  }

  // Confirmação a quem preencheu: só com remetente de domínio verificado.
  if (env.EMAIL_FROM) {
    waitUntil(
      enviarEmail(env, { to: pedido.email, reply_to: env.NOTIFY_EMAIL, ...confirmacao(pedido) }).catch((erro) =>
        console.error('Resend (confirmação):', erro),
      ),
    );
  }

  // Automação interna: o rascunho da primeira resposta chega-nos por email, com o botão para
  // rever e enviar. Corre depois de responder a quem preencheu e nunca estraga o pedido.
  // O pedido de proposta tem as suas próprias definições: sem diagnóstico, a resposta confirma o
  // pacote e propõe a conversa. O diagnóstico segue exatamente como antes.
  if (rascunhoLigado(env)) {
    const proposta = pedido.pacote ? { ...pedido, pacote: pedido.pacote } : null;
    waitUntil(
      registarPedido(
        {
          nome: pedido.nome,
          email: pedido.email,
          telemovel: pedido.telemovel,
          mensagem: proposta ? textoDaProposta(proposta) : textoDoDiagnostico(pedido),
        },
        new URL(request.url).origin,
        { ...env, DONO_EMAIL: env.NOTIFY_EMAIL },
        proposta ? KOOKA_PROPOSTA : KOOKA,
        proposta ? NEGOCIO_KOOKA_PROPOSTA : NEGOCIO_KOOKA,
      )
        .then((guardado) => {
          if (!guardado) console.error('Rascunho da resposta: o armazém falhou, fica só o aviso habitual.');
        })
        .catch((erro) => console.error('Rascunho da resposta:', erro)),
    );
  }

  return responder(request, 200, { ok: true }, lang, tipo);
}

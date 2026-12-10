// Resposta rápida a novos pedidos, versão 1.
//
// O que faz, por esta ordem:
//   1. recebe o formulário do site do atelier (POST /api/pedido), valida e descarta spam óbvio;
//   2. guarda o pedido (Workers KV, 12 meses);
//   3. a IA lê o pedido e escreve o rascunho da resposta (src/ia.ts);
//   4. o dono recebe um email com o resumo, o rascunho e um botão para rever;
//   5. na página de revisão (GET /pedido/rever) o dono lê, corrige se quiser e carrega em
//      "Enviar resposta" (POST /pedido/rever): só aí sai o email para o cliente.
// Nada chega ao cliente sem uma pessoa a ver.
//
// O pedido conta como recebido se ficar guardado OU se o aviso ao dono seguir; se nenhum dos
// dois funcionar, quem preencheu vê um erro. Se a IA falhar, o dono recebe o pedido na mesma,
// sem rascunho. A validação, as proteções e o envio vêm de worker/diagnostico.ts.
//
// Variáveis (ver .dev.vars.example): ANTHROPIC_API_KEY, IA_MODELO, RESEND_API_KEY, DONO_EMAIL,
// EMAIL_FROM, SEGREDO_LINKS, TURNSTILE_SECRET. Ligação KV: PEDIDOS.
import { ATELIER, type Atelier } from './atelier';
import { analisarPedido, type Analise, type EnvIA } from './ia';

/** A parte do Workers KV que usamos. */
export interface Armazem {
  get(chave: string): Promise<string | null>;
  put(chave: string, valor: string, opcoes?: { expirationTtl?: number }): Promise<void>;
}

export interface Env extends EnvIA {
  PEDIDOS: Armazem;
  RESEND_API_KEY?: string;
  /** Para onde vai o aviso de pedido novo: o email do arquiteto. */
  DONO_EMAIL?: string;
  /** Remetente com domínio verificado no Resend, ex.: "Atelier Exemplo <geral@atelier.pt>". */
  EMAIL_FROM?: string;
  /** Segredo com que se assinam os links de revisão. Sem ele, o email ao dono não leva botão. */
  SEGREDO_LINKS?: string;
  /** Chave secreta do Cloudflare Turnstile. Enquanto não existir, o Turnstile não é exigido. */
  TURNSTILE_SECRET?: string;
  /** Chave pública do widget do Turnstile. Só é usada quando também há TURNSTILE_SECRET. */
  TURNSTILE_SITEKEY?: string;
}

export interface Contexto {
  request: Request;
  env: Env;
  waitUntil(promessa: Promise<unknown>): void;
  /** O negócio do formulário de onde veio o pedido. Por omissão, a demonstração base. */
  atelier?: Atelier;
  /** A chave desse negócio (ver negocios.ts): fica guardada com o pedido. */
  negocio?: string;
  /** Todos os negócios deste Worker, para a página de revisão encontrar o de cada pedido. */
  negocios?: Record<string, Atelier>;
}

export interface Registo {
  id: string;
  criado: string;
  /** Chave do negócio a que o pedido pertence. Vazio: a demonstração base. */
  negocio?: string;
  nome: string;
  email: string;
  telemovel: string;
  mensagem: string;
  estado: 'novo' | 'rascunho' | 'sem_rascunho' | 'nao_e_pedido' | 'enviado';
  analise?: Analise;
  enviadoEm?: string;
  respostaEnviada?: string;
  /** true quando o dono alterou o rascunho antes de enviar. */
  editada?: boolean;
}

// Envios mais rápidos do que isto (desde que a página abriu) são quase de certeza robôs.
const TEMPO_MINIMO_MS = 3000;
const REMETENTE_DE_TESTE = 'Pedidos <onboarding@resend.dev>';
const DOZE_MESES_S = 60 * 60 * 24 * 365;

type Erros = Record<string, string>;

const texto = (valor: unknown, maximo: number) =>
  (typeof valor === 'string' ? valor : '').trim().slice(0, maximo);

const escapar = (valor: string) =>
  valor.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

const primeiroNome = (nome: string) => nome.split(/\s+/)[0] ?? nome;

// ---------------------------------------------------------------- entrada

async function lerCampos(request: Request): Promise<Record<string, unknown>> {
  const tipo = request.headers.get('content-type') ?? '';
  if (tipo.includes('application/json')) {
    const corpo = await request.json();
    return corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>) : {};
  }
  const dados = await request.formData();
  const campos: Record<string, unknown> = {};
  for (const [chave, valor] of dados.entries()) if (typeof valor === 'string') campos[chave] = valor;
  return campos;
}

function validar(campos: Record<string, unknown>): { pedido?: Pick<Registo, 'nome' | 'email' | 'telemovel' | 'mensagem'>; erros: Erros } {
  const erros: Erros = {};
  const nome = texto(campos.nome, 120);
  if (nome.length < 2) erros.nome = 'Falta o nome.';
  const email = texto(campos.email, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) erros.email = 'Confirme o email.';
  const mensagem = texto(campos.mensagem, 4000);
  if (mensagem.length < 10) erros.mensagem = 'Conte-nos em poucas palavras o que procura.';
  const telemovel = texto(campos.telemovel, 40);
  if (Object.keys(erros).length > 0) return { erros };
  return { erros, pedido: { nome, email, telemovel, mensagem } };
}

function mesmaOrigem(request: Request): boolean {
  const origem = request.headers.get('origin');
  if (!origem) return true;
  try {
    return new URL(origem).host === new URL(request.url).host;
  } catch {
    return false; // origem inválida (ex.: "null")
  }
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

// ---------------------------------------------------------------- links assinados

async function assinar(id: string, segredo: string): Promise<string> {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(id));
  return [...new Uint8Array(assinatura)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function assinaturaValida(id: string, recebida: string, segredo: string): Promise<boolean> {
  const esperada = await assinar(id, segredo);
  if (recebida.length !== esperada.length) return false;
  let diferenca = 0;
  for (let i = 0; i < esperada.length; i++) diferenca |= esperada.charCodeAt(i) ^ recebida.charCodeAt(i);
  return diferenca === 0;
}

// ---------------------------------------------------------------- armazém

const chaveDe = (id: string) => `pedido:${id}`;

async function guardar(registo: Registo, env: Env): Promise<boolean> {
  try {
    await env.PEDIDOS.put(chaveDe(registo.id), JSON.stringify(registo), { expirationTtl: DOZE_MESES_S });
    return true;
  } catch (erro) {
    console.error('KV:', erro);
    return false;
  }
}

async function ler(id: string, env: Env): Promise<Registo | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  try {
    const valor = await env.PEDIDOS.get(chaveDe(id));
    return valor ? (JSON.parse(valor) as Registo) : null;
  } catch (erro) {
    console.error('KV:', erro);
    return null;
  }
}

// ---------------------------------------------------------------- email (Resend)

async function enviarEmail(
  env: Env,
  mensagem: { to: string; subject: string; html: string; text: string; reply_to?: string },
): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    console.warn('Resend: falta a RESEND_API_KEY, o email não foi enviado.');
    return false;
  }
  try {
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
  } catch (erro) {
    console.error('Resend:', erro);
    return false;
  }
}

const paragrafos = (valor: string) =>
  valor
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${escapar(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** Corta um texto no fim de uma palavra, para o assunto do email caber no telemóvel. */
function encurtar(valor: string, maximo: number): string {
  if (valor.length <= maximo) return valor;
  const corte = valor.slice(0, maximo);
  const espaco = corte.lastIndexOf(' ');
  return `${(espaco > maximo / 2 ? corte.slice(0, espaco) : corte).replace(/[\s,;:(]+$/, '')}…`;
}

function avisoAoDono(registo: Registo, atelier: Atelier, linkRever: string | null) {
  const a = registo.analise;
  const cabecalho: [string, string][] = [
    ['De', `${registo.nome} <${registo.email}>${registo.telemovel ? ` · ${registo.telemovel}` : ''}`],
    ...(a?.campos ? atelier.campos.map((rotulo, i): [string, string] => [rotulo, a.campos[i] ?? 'não diz']) : []),
  ];
  const estado =
    registo.estado === 'nao_e_pedido'
      ? 'Não parece um pedido, por isso não há rascunho de resposta.'
      : registo.estado === 'sem_rascunho'
        ? 'Não foi possível preparar o rascunho desta vez. Pode responder diretamente a este email.'
        : '';
  const assunto =
    registo.estado === 'nao_e_pedido'
      ? `Mensagem pelo site (não parece um pedido): ${registo.nome}`
      : `Pedido novo: ${registo.nome}${a?.campos && a.campos[0] !== 'não diz' ? ` · ${encurtar(a.campos[0], 60)}` : ''}`;

  const textoPlano = [
    cabecalho.map(([campo, valor]) => `${campo}: ${valor}`).join('\n'),
    a?.resumo ? `Resumo\n${a.resumo}` : '',
    `Pedido\n${registo.mensagem}`,
    estado,
    a?.resposta ? `Rascunho da resposta\n${a.resposta}` : '',
    a?.resposta && linkRever ? `Rever e enviar: ${linkRever}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const bloco = (titulo: string, corpo: string) =>
    `<p style="margin:24px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#64738C">${escapar(titulo)}</p>${corpo}`;
  const html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#0A1B3D;max-width:600px">' +
    '<table cellpadding="4" style="border-collapse:collapse;font-size:15px">' +
    cabecalho
      .map(([campo, valor]) => `<tr><td style="color:#64738C;vertical-align:top;white-space:nowrap;padding-right:14px">${escapar(campo)}</td><td>${escapar(valor)}</td></tr>`)
      .join('') +
    '</table>' +
    (a?.resumo ? bloco('Resumo', paragrafos(a.resumo)) : '') +
    bloco('Pedido', paragrafos(registo.mensagem)) +
    (estado ? `<p style="margin:20px 0 0;color:#44546B">${escapar(estado)}</p>` : '') +
    (a?.resposta ? bloco('Rascunho da resposta', `<div style="border-left:3px solid #006ADC;padding-left:14px">${paragrafos(a.resposta)}</div>`) : '') +
    (a?.resposta && linkRever
      ? `<p style="margin:26px 0 0"><a href="${escapar(linkRever)}" style="display:inline-block;background:#006ADC;color:#FFFFFF;text-decoration:none;padding:13px 22px;font-weight:bold">Rever e enviar</a></p>` +
        `<p style="margin:12px 0 0;font-size:13px;color:#64738C">Nada é enviado a ${escapar(primeiroNome(registo.nome))} até carregar em "Enviar resposta" na página seguinte. Pode corrigir o texto antes.</p>`
      : '') +
    `<p style="margin:28px 0 0;font-size:12px;color:#64738C">${escapar(atelier.nome)} · resposta preparada com ajuda de um assistente automático${atelier.demonstracao ? ' · demonstração da KOOKA' : ''}</p>` +
    '</div>';
  return { subject: assunto, text: textoPlano, html };
}

// ---------------------------------------------------------------- páginas

function pagina(titulo: string, corpo: string, estado = 200): Response {
  return new Response(
    '<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      `<meta name="robots" content="noindex"><title>${escapar(titulo)}</title>` +
      '<body style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#0A1B3D;background:#FFFFFF">' +
      `<main style="max-width:640px;margin:0 auto;padding:48px 24px 72px">${corpo}</main></body></html>`,
    { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
  );
}

const h1 = (valor: string) => `<h1 style="margin:0 0 12px;font-size:28px;line-height:1.15">${escapar(valor)}</h1>`;
const nota = (valor: string) => `<p style="margin:0 0 20px;color:#44546B">${escapar(valor)}</p>`;

function responderA(request: Request, estado: number, corpo: { ok: boolean; mensagem?: string; erros?: Erros }, negocio = '') {
  // Cada demonstração tem a sua pasta em public/: a base está na raiz.
  const pasta = /^[a-z0-9-]+$/.test(negocio) ? `/${negocio}/` : '/';
  if ((request.headers.get('accept') ?? '').includes('application/json')) {
    return new Response(JSON.stringify(corpo), {
      status: estado,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  if (corpo.ok) return new Response(null, { status: 303, headers: { Location: `${pasta}obrigado.html` } });
  const detalhes = [corpo.mensagem, ...Object.values(corpo.erros ?? {})].filter(Boolean) as string[];
  return pagina(
    'Não foi possível enviar o pedido',
    h1('Não foi possível enviar o pedido.') + `<ul>${detalhes.map((d) => `<li>${escapar(d)}</li>`).join('')}</ul><p><a href="${pasta}" style="color:#006ADC">Voltar ao formulário</a></p>`,
    estado,
  );
}

// ---------------------------------------------------------------- 1. receber o pedido

export async function tratarPedido({ request, env, waitUntil, atelier = ATELIER, negocio = '' }: Contexto): Promise<Response> {
  const responder = (pedido: Request, estado: number, corpo: { ok: boolean; mensagem?: string; erros?: Erros }) =>
    responderA(pedido, estado, corpo, negocio);
  if (!mesmaOrigem(request)) return responder(request, 403, { ok: false, mensagem: 'Pedido recusado.' });

  let campos: Record<string, unknown>;
  try {
    campos = await lerCampos(request);
  } catch {
    return responder(request, 400, { ok: false, mensagem: 'Não conseguimos ler o formulário.' });
  }

  // Campo-armadilha e tempo mínimo: responde-se como se tivesse corrido bem, sem guardar nada.
  if (texto(campos.empresa_site, 200) !== '') {
    console.warn('Pedido ignorado: o campo-armadilha veio preenchido (robô ou preenchimento automático do browser).');
    return responder(request, 200, { ok: true });
  }
  const tempo = Number(campos.tempo);
  if (Number.isFinite(tempo) && tempo > 0 && tempo < TEMPO_MINIMO_MS) {
    console.warn(`Pedido ignorado: enviado ${Math.round(tempo)} ms depois de abrir a página (mínimo ${TEMPO_MINIMO_MS} ms).`);
    return responder(request, 200, { ok: true });
  }

  const { pedido, erros } = validar(campos);
  if (!pedido) return responder(request, 400, { ok: false, mensagem: 'Há campos por corrigir.', erros });

  // Cloudflare Turnstile: só é exigido quando a chave secreta está configurada.
  if (env.TURNSTILE_SECRET) {
    const token = texto(campos['cf-turnstile-response'], 2048);
    const ip = request.headers.get('cf-connecting-ip');
    if (!token || !(await turnstileValido(token, ip, env.TURNSTILE_SECRET))) {
      return responder(request, 403, { ok: false, mensagem: 'Não conseguimos confirmar que não é um robô. Atualize a página e tente outra vez.' });
    }
  }

  const registo: Registo = { id: crypto.randomUUID(), criado: new Date().toISOString(), estado: 'novo', ...(negocio ? { negocio } : {}), ...pedido };
  const guardado = await guardar(registo, env);

  // Sem armazém não há página de revisão: o dono recebe já o pedido, para não se perder.
  if (!guardado) {
    registo.estado = 'sem_rascunho';
    const avisado = env.DONO_EMAIL
      ? await enviarEmail(env, { to: env.DONO_EMAIL, reply_to: registo.email, ...avisoAoDono(registo, atelier, null) })
      : false;
    if (!avisado) {
      console.error('Pedido perdido: nem o armazém nem o email funcionaram.');
      return responder(request, 502, { ok: false, mensagem: 'Não conseguimos registar o pedido. Tente outra vez daqui a pouco.' });
    }
    return responder(request, 200, { ok: true });
  }

  // A IA e o aviso ao dono correm depois de responder a quem preencheu: não espera por eles.
  waitUntil(prepararRascunho(registo, new URL(request.url).origin, env, atelier));
  return responder(request, 200, { ok: true });
}

/**
 * Para um formulário que já tem o seu próprio tratamento (o de diagnóstico da KOOKA, em
 * worker/diagnostico.ts): guarda o pedido e prepara o rascunho, sem validar nem responder a
 * quem preencheu. Devolve false se não foi possível guardar: sem armazém não há página de revisão.
 */
export async function registarPedido(
  dados: Pick<Registo, 'nome' | 'email' | 'telemovel' | 'mensagem'>,
  origem: string,
  env: Env,
  atelier: Atelier,
  negocio: string,
): Promise<boolean> {
  const registo: Registo = { id: crypto.randomUUID(), criado: new Date().toISOString(), estado: 'novo', ...(negocio ? { negocio } : {}), ...dados };
  if (!(await guardar(registo, env))) return false;
  await prepararRascunho(registo, origem, env, atelier);
  return true;
}

async function prepararRascunho(registo: Registo, origem: string, env: Env, atelier: Atelier): Promise<void> {
  const analise = await analisarPedido(primeiroNome(registo.nome), registo.mensagem, atelier, env).catch((erro) => {
    console.error('IA:', erro);
    return null;
  });
  registo.analise = analise ?? undefined;
  registo.estado = !analise ? 'sem_rascunho' : analise.ePedido ? 'rascunho' : 'nao_e_pedido';
  await guardar(registo, env);

  if (!env.DONO_EMAIL) {
    console.warn(`Falta o DONO_EMAIL: o pedido ${registo.id} ficou guardado, mas ninguém foi avisado.`);
    return;
  }
  const link =
    registo.estado === 'rascunho' && env.SEGREDO_LINKS
      ? `${origem}/pedido/rever?id=${registo.id}&s=${await assinar(registo.id, env.SEGREDO_LINKS)}`
      : null;
  const avisado = await enviarEmail(env, { to: env.DONO_EMAIL, reply_to: registo.email, ...avisoAoDono(registo, atelier, link) });
  if (!avisado) console.error(`Aviso ao dono não seguiu (pedido ${registo.id} ficou guardado).`);
  else console.log(`Aviso ao dono enviado (pedido ${registo.id}, estado ${registo.estado}).`);
}

// ---------------------------------------------------------------- 2. rever e enviar

export async function tratarRevisao({ request, env, atelier: porOmissao = ATELIER, negocios }: Contexto): Promise<Response> {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') ?? '';
  const assinatura = url.searchParams.get('s') ?? '';
  const recusado = () => pagina('Link inválido', h1('Este link não é válido.') + nota('Abra o link a partir do email do pedido.'), 403);

  if (!env.SEGREDO_LINKS || !(await assinaturaValida(id, assinatura, env.SEGREDO_LINKS))) return recusado();
  const registo = await ler(id, env);
  if (!registo) return pagina('Pedido não encontrado', h1('Este pedido já não existe.') + nota('Os pedidos são apagados ao fim de 12 meses.'), 404);

  // Cada pedido é revisto com as definições do negócio de onde veio.
  const atelier = negocios?.[registo.negocio ?? ''] ?? porOmissao;
  const aviso = atelier.demonstracao
    ? `<p style="margin:0 0 24px;padding:10px 14px;border:1px solid #C9D2DF;font-size:14px;color:#44546B">${escapar(atelier.demonstracao)}</p>`
    : '';
  const quem = `${escapar(registo.nome)} &lt;${escapar(registo.email)}&gt;`;
  const jaEnviada = () =>
    pagina(
      'Resposta enviada',
      h1('Resposta enviada.') +
        `<p style="margin:0 0 20px;color:#44546B">Para ${quem}, a ${escapar(new Date(registo.enviadoEm ?? registo.criado).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' }))}.</p>` +
        `<div style="border-left:3px solid #006ADC;padding-left:14px">${paragrafos(registo.respostaEnviada ?? '')}</div>`,
    );
  if (registo.estado === 'enviado') return jaEnviada();
  if (registo.estado !== 'rascunho' || !registo.analise) {
    return pagina('Sem rascunho', h1('Este pedido não tem rascunho.') + nota('Responda diretamente ao email do pedido.'), 409);
  }

  // GET só mostra. Os filtros de email abrem os links sozinhos: se o GET enviasse, a resposta
  // saía sem ninguém a ver.
  if (request.method === 'GET') {
    return pagina(
      `Rever a resposta a ${registo.nome}`,
      aviso +
        `<p style="margin:0 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#006ADC">${escapar(atelier.nome)} · pedido novo</p>` +
        h1(`Resposta a ${primeiroNome(registo.nome)}`) +
        `<p style="margin:0 0 24px;color:#44546B">Para ${quem}</p>` +
        (registo.analise.resumo ? `<p style="margin:0 0 6px;font-weight:bold">Resumo</p>${paragrafos(registo.analise.resumo)}` : '') +
        `<p style="margin:20px 0 6px;font-weight:bold">O que a pessoa escreveu</p><div style="color:#44546B">${paragrafos(registo.mensagem)}</div>` +
        '<form method="post" style="margin-top:28px">' +
        '<label for="resposta" style="display:block;margin:0 0 6px;font-weight:bold">A resposta</label>' +
        `<textarea id="resposta" name="resposta" required rows="18" style="box-sizing:border-box;width:100%;padding:14px;border:1px solid #C9D2DF;font:inherit;line-height:1.5;color:#0A1B3D">${escapar(registo.analise.resposta)}</textarea>` +
        `<p style="margin:10px 0 20px;font-size:14px;color:#64738C">Pode corrigir o texto. Sai em nome de ${escapar(atelier.nome)}, e as respostas do cliente vêm para a sua caixa.</p>` +
        '<button type="submit" style="background:#006ADC;color:#FFFFFF;border:0;padding:15px 26px;font:inherit;font-weight:bold;cursor:pointer">Enviar resposta</button>' +
        '</form>',
    );
  }

  if (!mesmaOrigem(request)) return recusado();
  let campos: Record<string, unknown>;
  try {
    campos = await lerCampos(request);
  } catch {
    campos = {};
  }
  const resposta = texto(campos.resposta, 6000);
  if (resposta.length < 20) return pagina('Resposta vazia', h1('A resposta está vazia.') + nota('Volte atrás e escreva a resposta antes de enviar.'), 400);
  // O rascunho pode trazer um espaço para o dono completar (num hotel, a disponibilidade e o valor).
  // Enquanto lá estiver, a resposta não sai.
  const porPreencher = /\[[^\]]*preenche[^\]]*\]/i.exec(resposta);
  if (porPreencher) {
    return pagina('Falta preencher', h1('Falta preencher uma parte da resposta.') + nota(`Volte atrás e troque "${porPreencher[0]}" pelo que quer dizer ao cliente.`), 400);
  }

  const enviada = await enviarEmail(env, {
    to: registo.email,
    reply_to: env.DONO_EMAIL,
    subject: atelier.assuntoResposta,
    text: atelier.demonstracao ? `${atelier.demonstracao}\n\n${resposta}` : resposta,
    html:
      '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A1B3D;max-width:560px">' +
      (atelier.demonstracao ? `<p style="margin:0 0 20px;padding:10px 14px;border:1px solid #C9D2DF;font-size:13px;color:#44546B">${escapar(atelier.demonstracao)}</p>` : '') +
      `${paragrafos(resposta)}</div>`,
  });
  if (!enviada) {
    return pagina('Não foi possível enviar', h1('Não foi possível enviar.') + nota('A resposta não saiu. Volte atrás e tente outra vez daqui a pouco, ou responda diretamente ao email do pedido.'), 502);
  }

  registo.editada = resposta !== registo.analise.resposta;
  registo.estado = 'enviado';
  registo.enviadoEm = new Date().toISOString();
  registo.respostaEnviada = resposta;
  await guardar(registo, env);
  return jaEnviada();
}

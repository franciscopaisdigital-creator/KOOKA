// Worker da demonstração: serve o formulário de exemplo (public/) e encaminha os dois endereços
// da automação. Num cliente, estes dois endereços juntam-se ao Worker do site dele.
import { NEGOCIOS } from './negocios';
import { tratarPedido, tratarRevisao, type Env as EnvPedido } from './pedido';

interface Env extends EnvPedido {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Execucao {
  waitUntil(promessa: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: Execucao): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    const contexto = { request, env, waitUntil: (promessa: Promise<unknown>) => ctx.waitUntil(promessa) };

    // O formulário pergunta aqui se deve mostrar o Turnstile. Só há widget quando as duas chaves
    // existem: com a pública sozinha, o widget apareceria sem o servidor o confirmar.
    if (pathname === '/api/config') {
      const turnstile = env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY ? env.TURNSTILE_SITEKEY : '';
      return new Response(JSON.stringify({ turnstile }), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (pathname === '/api/pedido') {
      if (request.method !== 'POST') return new Response('Método não permitido.', { status: 405, headers: { Allow: 'POST' } });
      // Cada formulário diz de que negócio é com ?n=<chave> (ver negocios.ts).
      const negocio = searchParams.get('n') ?? '';
      const atelier = Object.hasOwn(NEGOCIOS, negocio) ? NEGOCIOS[negocio] : undefined;
      if (!atelier) return new Response('Formulário desconhecido.', { status: 404 });
      return tratarPedido({ ...contexto, atelier, negocio });
    }
    if (pathname === '/pedido/rever') {
      if (request.method !== 'GET' && request.method !== 'POST') {
        return new Response('Método não permitido.', { status: 405, headers: { Allow: 'GET, POST' } });
      }
      return tratarRevisao({ ...contexto, negocios: NEGOCIOS });
    }
    return env.ASSETS.fetch(request);
  },
};

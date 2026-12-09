// Worker da demonstração: serve o formulário de exemplo (public/) e encaminha os dois endereços
// da automação. Num cliente, estes dois endereços juntam-se ao Worker do site dele.
import { tratarPedido, tratarRevisao, type Env as EnvPedido } from './pedido';

interface Env extends EnvPedido {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Execucao {
  waitUntil(promessa: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: Execucao): Promise<Response> {
    const { pathname } = new URL(request.url);
    const contexto = { request, env, waitUntil: (promessa: Promise<unknown>) => ctx.waitUntil(promessa) };

    if (pathname === '/api/pedido') {
      if (request.method !== 'POST') return new Response('Método não permitido.', { status: 405, headers: { Allow: 'POST' } });
      return tratarPedido(contexto);
    }
    if (pathname === '/pedido/rever') {
      if (request.method !== 'GET' && request.method !== 'POST') {
        return new Response('Método não permitido.', { status: 405, headers: { Allow: 'GET, POST' } });
      }
      return tratarRevisao(contexto);
    }
    return env.ASSETS.fetch(request);
  },
};

// Worker da Cloudflare que serve o site.
//
// Os ficheiros do site (a pasta dist/, gerada pelo Astro) são servidos diretamente pela
// Cloudflare. Este código só corre quando o endereço pedido não corresponde a nenhum
// ficheiro: é o caso de /api/diagnostico, para onde o formulário envia os dados.
// Tudo o resto é devolvido aos ficheiros estáticos, que respondem com a página 404.
import { tratarDiagnostico, type Env as EnvDiagnostico } from './diagnostico';

interface Env extends EnvDiagnostico {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Execucao {
  waitUntil(promessa: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: Execucao): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/diagnostico') {
      if (request.method !== 'POST') {
        return new Response('Método não permitido.', { status: 405, headers: { Allow: 'POST' } });
      }
      return tratarDiagnostico({ request, env, waitUntil: (promessa) => ctx.waitUntil(promessa) });
    }

    return env.ASSETS.fetch(request);
  },
};

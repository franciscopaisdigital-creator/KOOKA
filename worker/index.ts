// Worker da Cloudflare que serve o site.
//
// Os ficheiros do site (a pasta dist/, gerada pelo Astro) são servidos diretamente pela
// Cloudflare. Este código só corre quando o endereço pedido não corresponde a nenhum
// ficheiro: é o caso de /api/diagnostico, para onde o formulário envia os dados, e de
// /api/teste-hero, o Teste dos 3 segundos (worker/teste-hero.ts).
// Tudo o resto é devolvido aos ficheiros estáticos, que respondem com a página 404
// (a inglesa, se o endereço começar por /en/).
import { tratarDiagnostico, type Env as EnvDiagnostico } from './diagnostico';
import { tratarTesteHero, type EnvTesteHero } from './teste-hero';

interface Env extends EnvDiagnostico, EnvTesteHero {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Execucao {
  waitUntil(promessa: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: Execucao): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // www.kookadigital.com → kookadigital.com (um só endereço para o Google)
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    if (pathname === '/api/diagnostico') {
      if (request.method !== 'POST') {
        return new Response('Método não permitido.', { status: 405, headers: { Allow: 'POST' } });
      }
      return tratarDiagnostico({ request, env, waitUntil: (promessa) => ctx.waitUntil(promessa) });
    }

    if (pathname === '/api/teste-hero') {
      if (request.method !== 'POST') {
        return new Response('Método não permitido.', { status: 405, headers: { Allow: 'POST' } });
      }
      return tratarTesteHero({ request, env, waitUntil: (promessa) => ctx.waitUntil(promessa) });
    }

    const resposta = await env.ASSETS.fetch(request);
    // Endereço inexistente na versão inglesa: a 404 em inglês, em vez da portuguesa
    if (resposta.status === 404 && (pathname === '/en' || pathname.startsWith('/en/'))) {
      const en = await env.ASSETS.fetch(new Request(new URL('/en/404', url), request));
      if (en.ok) return new Response(en.body, { status: 404, headers: en.headers });
    }
    return resposta;
  },
};

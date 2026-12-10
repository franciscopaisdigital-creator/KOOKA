// Testes ao encaminhamento do worker (worker/index.ts).
import { describe, expect, it } from 'vitest';
import worker from '../worker/index';

const ASSETS = { fetch: async (r: Request) => new Response('ficheiro: ' + new URL(r.url).pathname) };
const env = { ASSETS } as any;
const ctx = { waitUntil() {} };

describe('worker', () => {
  it('manda o www para o domínio principal, mantendo o caminho', async () => {
    const r = await worker.fetch(new Request('https://www.kookadigital.com/diagnostico/?x=1'), env, ctx);
    expect(r.status).toBe(301);
    expect(r.headers.get('location')).toBe('https://kookadigital.com/diagnostico/?x=1');
  });

  it('serve as páginas do site', async () => {
    const r = await worker.fetch(new Request('https://kookadigital.com/'), env, ctx);
    expect(await r.text()).toBe('ficheiro: /');
  });

  it('o formulário só aceita POST', async () => {
    const r = await worker.fetch(new Request('https://kookadigital.com/api/diagnostico'), env, ctx);
    expect(r.status).toBe(405);
  });
});

describe('página de revisão do rascunho (/pedido/rever)', () => {
  it('com a automação desligada não existe: vai para os ficheiros do site', async () => {
    const r = await worker.fetch(new Request('https://kookadigital.com/pedido/rever?id=x&s=y'), env, ctx);
    expect(await r.text()).toBe('ficheiro: /pedido/rever');
  });

  it('com a automação ligada, um link sem assinatura válida é recusado', async () => {
    const ligado = {
      ASSETS,
      NOTIFY_EMAIL: 'nos@kooka.test',
      ANTHROPIC_API_KEY: 'sk-teste',
      SEGREDO_LINKS: 'um segredo comprido só para os testes',
      PEDIDOS: { get: async () => null, put: async () => {} },
    } as any;
    const r = await worker.fetch(new Request('https://kookadigital.com/pedido/rever?id=x&s=y'), ligado, ctx);
    expect(r.status).toBe(403);
  });
});

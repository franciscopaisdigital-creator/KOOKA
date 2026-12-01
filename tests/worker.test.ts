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

// Experiência do Teste dos 3 segundos com sites e IA a sério. Corre no GitHub
// (.github/workflows/experiencia-teste-hero.yml) e escreve o relatório no resumo da execução.
// O repositório é público: só sites nossos, autorizados (Giritt, 08/12/2026) ou de grandes marcas.
import { appendFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { tratarTesteHero } from '../worker/teste-hero';

const SITES: { url: string; lang: 'pt' | 'en' }[] = [
  { url: 'kookadigital.com', lang: 'pt' },
  { url: 'giritt.com', lang: 'pt' },
  { url: 'worten.pt', lang: 'pt' },
  { url: 'ikea.com/pt/pt/', lang: 'pt' },
  { url: 'stripe.com', lang: 'en' },
];

it('passa os sites pelo teste e escreve o relatório', async () => {
  const env = { ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY, IA_MODELO: process.env.IA_MODELO || undefined };
  const linhas = ['# Teste dos 3 segundos: experiência com sites a sério', ''];
  let respondidos = 0;
  for (const { url, lang } of SITES) {
    const inicio = Date.now();
    const pedido = new Request('https://kookadigital.com/api/teste-hero', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://kookadigital.com' },
      body: JSON.stringify({ url, lang }),
    });
    const resposta = await tratarTesteHero({ request: pedido, env, waitUntil() {} });
    const corpo = (await resposta.json()) as Record<string, any>;
    const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
    linhas.push(`## ${url} (${lang}) · ${segundos} s`, '');
    if (!corpo.ok) {
      linhas.push(`Erro: \`${corpo.erro}\` (HTTP ${resposta.status})`, '');
      continue;
    }
    respondidos++;
    const r = corpo.resultado;
    linhas.push(
      `**Veredicto:** ${corpo.veredicto}`,
      '',
      `> ${r.percebe}`,
      '',
      `- O que fazes: ${r.oque.nota}/10 · ${r.oque.porque}`,
      `- Para quem: ${r.paraQuem.nota}/10 · ${r.paraQuem.porque}`,
      `- Porquê tu: ${r.porque.nota}/10 · ${r.porque.porque}`,
      '',
      `**Proposta:** ${r.titulo}`,
      '',
      `${r.subtitulo}`,
      '',
    );
    // As regras que se conseguem medir
    const tudo = [r.percebe, r.oque.porque, r.paraQuem.porque, r.porque.porque].join(' ');
    if (lang === 'pt') expect(tudo, url).not.toMatch(/\bpreços?\b|\bvocê\b|\bhero\b|\bCTA\b|\bcopy\b/i);
    expect(r.titulo.split(/\s+/).length, url).toBeLessThanOrEqual(14);
  }
  const relatorio = linhas.join('\n');
  console.log(relatorio);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, relatorio + '\n');
  expect(respondidos).toBeGreaterThanOrEqual(3);
});

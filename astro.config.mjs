// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Domínio do site.
// É usado no canonical, nas meta tags Open Graph, no sitemap e no robots.txt.
// Também pode vir do ambiente: SITE_URL=https://kookadigital.com npm run build
const SITE_URL = process.env.SITE_URL ?? 'https://kookadigital.com';

export default defineConfig({
  site: SITE_URL,
  // O HTML sai tal como está escrito: há ilustrações (o editor de código da peça
  // "Desenvolvimento") em que os espaços e as quebras de linha fazem parte do desenho.
  // A Cloudflare comprime a resposta (gzip/brotli), por isso o custo é mínimo.
  compressHTML: false,
  // As páginas de agradecimento (/diagnostico/obrigado/ e /proposta/obrigado/) não entram no sitemap.
  integrations: [
    sitemap({
      filter: (pagina) => !pagina.includes('/obrigado/'),
      // As páginas inglesas são geradas depois do build (scripts/traduzir.mjs),
      // por isso entram aqui à mão.
      customPages: ['/en/', '/en/servicos/', '/en/websites/', '/en/automacoes/', '/en/software-a-medida/', '/en/diagnostico/', '/en/proposta/', '/en/privacidade/'].map((p) => SITE_URL + p),
    }),
  ],
});

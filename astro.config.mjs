// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// TODO (antes de publicar): trocar pelo domínio final, ex.: 'https://kookaconsulting.pt'.
// É usado no canonical, nas meta tags Open Graph, no sitemap e no robots.txt.
// Também pode vir do ambiente: SITE_URL=https://kookaconsulting.pt npm run build
const SITE_URL = process.env.SITE_URL ?? 'https://kooka.example';

export default defineConfig({
  site: SITE_URL,
  // O HTML sai tal como está escrito: há ilustrações (o editor de código da peça
  // "Desenvolvimento") em que os espaços e as quebras de linha fazem parte do desenho.
  // A Cloudflare comprime a resposta (gzip/brotli), por isso o custo é mínimo.
  compressHTML: false,
  // A página de agradecimento não entra no sitemap.
  integrations: [sitemap({ filter: (pagina) => !pagina.includes('/obrigado/') })],
});

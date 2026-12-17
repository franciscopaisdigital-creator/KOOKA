// Gera uma imagem a partir de um HTML desta pasta, com as fontes do próprio site (node_modules/@fontsource).
// Uso, na raiz do repositório:
//   node design/og/render.mjs design/og/og.html public/og.png 1200 630 .og
//   node design/og/render.mjs design/og/icon.html public/apple-touch-icon.png 180 180 .ic
// Usa o Chrome do computador (o mesmo dos testes): PW_CHROME aponta para o executável, se não estiver no sítio habitual.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const [src, out, w, h, sel] = process.argv.slice(2);
if (!sel) {
  console.error('Uso: node design/og/render.mjs <html> <png> <largura> <altura> <seletor>');
  process.exit(1);
}
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fontes = pathToFileURL(resolve(raiz, 'node_modules', '@fontsource')).href;
const tmp = resolve(src).replace(/\.html$/, '.render.html');
writeFileSync(tmp, readFileSync(src, 'utf8').replaceAll('FONTS', fontes));
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : { channel: 'chrome' });
try {
  const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 })).newPage();
  await page.goto(pathToFileURL(tmp).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.locator(sel).screenshot({ path: out });
  console.log('gerado', out);
} finally {
  await browser.close();
  rmSync(tmp, { force: true });
}

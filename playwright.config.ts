// Testes no browser (Chromium), em computador e telemóvel, contra o site construído, servido
// pelo próprio worker (`wrangler dev`), como na Cloudflare.
// O envio do formulário é simulado: não chega ao Notion nem ao Resend.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:8787',
    trace: 'retain-on-failure',
    // No computador sem o Chromium do Playwright, pode usar-se outro: PW_CHROME=/caminho/para/chrome
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'telemovel', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npx wrangler dev --port 8787 --ip 127.0.0.1',
    url: 'http://127.0.0.1:8787',
    env: { WRANGLER_SEND_METRICS: 'false' },
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});

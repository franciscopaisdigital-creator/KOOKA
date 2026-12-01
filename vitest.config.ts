import { defineConfig } from 'vitest/config';

// Testes rápidos (sem browser): o worker do formulário e o site gerado em dist/.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });

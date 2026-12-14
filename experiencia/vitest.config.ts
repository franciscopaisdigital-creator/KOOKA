import { defineConfig } from 'vitest/config';

// Só para a experiência do Teste dos 3 segundos com a IA a sério (não corre no `npm test`).
export default defineConfig({ test: { include: ['experiencia/**/*.exp.ts'], testTimeout: 300_000 } });

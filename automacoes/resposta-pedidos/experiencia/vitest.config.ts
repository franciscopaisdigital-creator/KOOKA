import { defineConfig } from 'vitest/config';

// Só a experiência com a IA a sério. Não corre com `npm test`.
export default defineConfig({ test: { include: ['automacoes/resposta-pedidos/experiencia/correr.test.ts'], testTimeout: 300_000 } });

// Content collections do site. Cada coleção lê ficheiros de src/content/<coleção>/
// e valida o frontmatter com o esquema abaixo: um campo em falta ou mal escrito
// dá erro no build, com o nome do ficheiro e do campo.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const corHex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Cor em hexadecimal, ex.: "#006ADC"');

// Projetos: um ficheiro Markdown por projeto em src/content/projetos/.
// Os campos são os do sitemap (páginas de caso), para a passagem ao Sanity ser direta.
const projetos = defineCollection({
  loader: glob({ base: './src/content/projetos', pattern: '*.md' }),
  schema: ({ image }) =>
    z.object({
      nome: z.string(),
      // O slug vem do nome do ficheiro (abodom.md → "abodom"); escrito no frontmatter, substitui-o.
      slug: z.string().optional(),
      setor: z.string(),
      resumo: z.string(),
      // Caminho relativo à pasta do ficheiro, ex.: ./abodom/capa.jpg
      capa: image(),
      servicos: z.array(z.string()).min(1),
      // Texto das páginas de caso (v2). Opcionais até haver copy.
      desafio: z.string().optional(),
      solucao: z.string().optional(),
      resultado: z.string().optional(),
      galeria: z.array(image()).default([]),
      link: z.url(),
      estado: z.enum(['Concluído', 'Em curso']).default('Concluído'),
      area: z.enum(['Web', 'IA']).default('Web'),

      // --- Só para os painéis da home ---
      destaque: z.boolean().default(false),
      ordem: z.number().int().default(99),
      // topo/base: as duas versões da cor da marca no gradiente do painel;
      // suave: texto secundário; botao: texto do botão "Ver site".
      cores: z.object({ topo: corHex, base: corHex, suave: corHex, botao: corHex }).optional(),
      parceria: z.object({ nome: z.string(), url: z.url() }).optional(),
    }),
});

export const collections = { projetos };

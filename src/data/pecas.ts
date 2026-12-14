// As oito peças de um website KOOKA: o nome e a frase de cada uma.
// Usam esta lista o «Peça a peça» da página inicial (components/PecaAPeca.astro) e o «O que entra em cada
// pacote» da página de websites (components/WebsitesPecas.astro): o texto escreve-se uma vez, aqui.
// Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.
export const PECAS = [
  { id: 'estrategia', nome: 'Estratégia', texto: 'Definimos contigo o objetivo do teu website. O resto, incluindo os textos, nasce daí.' },
  { id: 'design', nome: 'Design', texto: 'Feito à medida: acompanhas as decisões ou dás-nos mais liberdade criativa. Tu é que escolhes.' },
  { id: 'desenvolvimento', nome: 'Desenvolvimento', texto: 'Uma abordagem personalizada, com código próprio, rápido e leve. Ajustado a todos os ecrãs.' },
  { id: 'google-business', nome: 'Google Business Profile', texto: 'O teu perfil no Google completo, coerente e atualizado.' },
  { id: 'seo', nome: 'SEO', texto: 'Um website construído de raiz para ser encontrado nos motores de busca e trabalhado ao longo do tempo para subir posições.' },
  { id: 'geo', nome: 'GEO', texto: 'Vai para além do SEO: preparamos o teu website para ser citado e recomendado nas respostas de IA.' },
  { id: 'kit-visual', nome: 'Kit Visual', texto: 'Todos os elementos visuais do teu website, organizados e prontos a usar onde quiseres.' },
  { id: 'automacoes', nome: 'Automações com IA', texto: 'Tarefas repetitivas a correr sozinhas, ligadas ao teu website. Só se fizer sentido para o teu negócio.' },
] as const;

export type IdPeca = (typeof PECAS)[number]['id'];

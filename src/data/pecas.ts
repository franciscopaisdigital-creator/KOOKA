// As sete peças da secção "Peça a peça". A ordem aqui é a ordem do scroll;
// a ilustração de cada uma está em src/components/pecas/.

export interface Peca {
  nome: string;
  descricao: string;
}

export const pecas: Peca[] = [
  {
    nome: 'Design',
    descricao:
      'Feito à medida: acompanhas as decisões ou dás-nos mais liberdade criativa. Tu é que escolhes.',
  },
  {
    nome: 'Copy',
    descricao:
      'Textos objetivos para transformar visitantes em clientes.',
  },
  {
    nome: 'Desenvolvimento',
    descricao:
      'Uma abordagem personalizada, com código próprio, rápido e leve. Ajustado a todos os ecrãs.',
  },
  {
    nome: 'Google Business Profile',
    descricao:
      'O teu perfil no Google completo, coerente e atualizado.',
  },
  {
    nome: 'SEO',
    descricao:
      'Um website construído de raiz para ser encontrado nos motores de busca e trabalhado ao longo do tempo para subir posições.',
  },
  {
    nome: 'GEO',
    descricao:
      'Vai para além do SEO: preparamos o teu website para ser citado e recomendado nas respostas de IA.',
  },
  {
    nome: 'Kit Visual',
    descricao:
      'Todos os elementos visuais do teu website, organizados e prontos a usar onde quiseres.',
  },
];

// Faixa de serviços do hero. Cada serviço tem o seu ícone (conteúdo de um <svg viewBox="0 0 18 18">).
// Maiúscula no início de cada palavra; o "e" de "Automações e IA" fica em minúscula.

export interface Servico {
  nome: string;
  icone: string;
}

export const servicos: Servico[] = [
  { nome: 'Design', icone: '<path d="M3 15l1-4 8-8 3 3-8 8z"></path><path d="M10.5 4.5l3 3"></path>' },
  { nome: 'Copywriting', icone: '<path d="M4 4h10M9 4v10.5M6.5 14.5h5"></path>' },
  { nome: 'Soluções Personalizadas', icone: '<path d="M6.5 5L2.5 9l4 4M11.5 5l4 4-4 4"></path>' },
  {
    nome: 'Google Business',
    icone: '<path d="M9 16s5-4.6 5-8.5a5 5 0 00-10 0C4 11.4 9 16 9 16z"></path><circle cx="9" cy="7.5" r="1.8"></circle>',
  },
  { nome: 'SEO', icone: '<circle cx="8" cy="8" r="4.8"></circle><path d="M11.6 11.6l3.9 3.9"></path>' },
  {
    nome: 'GEO',
    icone: '<path d="M8 2.5l1.5 4L13.5 8l-4 1.5L8 13.5l-1.5-4L2.5 8l4-1.5z"></path><path d="M14 12v3.5M12.2 13.8h3.6"></path>',
  },
  {
    nome: 'Kit Visual',
    icone: '<circle cx="6.5" cy="6.8" r="3.6"></circle><circle cx="11.5" cy="6.8" r="3.6"></circle><circle cx="9" cy="11.4" r="3.6"></circle>',
  },
  {
    nome: 'Domínio',
    icone: '<circle cx="9" cy="9" r="6.5"></circle><path d="M2.5 9h13M9 2.5c2.4 2 2.4 11 0 13M9 2.5c-2.4 2-2.4 11 0 13"></path>',
  },
  {
    nome: 'Email',
    icone: '<rect x="2.5" y="4" width="13" height="10" rx="2"></rect><path d="M3.2 5.6L9 10l5.8-4.4"></path>',
  },
  {
    nome: 'Alojamento',
    icone: '<rect x="3" y="3" width="12" height="5" rx="1.5"></rect><rect x="3" y="10" width="12" height="5" rx="1.5"></rect><path d="M6 5.5h.01M6 12.5h.01"></path>',
  },
  {
    nome: 'Manutenção',
    icone: '<path d="M11.4 2.6a4 4 0 00-4.7 5.2L2.6 12a1.8 1.8 0 002.6 2.5l4.1-4.2a4 4 0 005.2-4.6l-2.3 2.2-2.1-.5-.6-2.1z"></path>',
  },
  { nome: 'Analytics', icone: '<path d="M4 15V9.5M9 15V3M14 15v-4"></path>' },
  { nome: 'Automações e IA', icone: '<path d="M10 2L4 10h4.5L8 16l6-8H9.5z"></path>' },
];

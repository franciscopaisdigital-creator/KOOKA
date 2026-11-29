// Dados gerais do site, num só sítio.
// Os campos marcados com TODO ainda estão por preencher (no design aparecem entre parênteses retos).

export const SITE = {
  nome: 'KOOKA',
  // Title e meta description provisórios (confirmar as palavras-chave com o Diogo).
  titulo: 'KOOKA — Websites à medida, SEO e GEO em Portugal',
  descricao:
    'Websites completos para negócios ambiciosos. Design, copy, código, Google e IA, tudo na mesma equipa.',
  idioma: 'pt-PT',
  locale: 'pt_PT',
  corTema: '#006ADC',
};

// Ligações internas. Quando existir a página do diagnóstico (formulário),
// basta trocar `diagnostico` por '/diagnostico' e todos os botões passam a apontar para lá.
// O mesmo para `sobre` quando existir o modal / a página /sobre.
export const LINKS = {
  topo: '/#topo',
  projetos: '/#projetos',
  ia: '/#ia',
  sobre: '/#sobre',
  diagnostico: '/#diagnostico',
};

export const NAV = [
  { texto: 'Projetos', href: LINKS.projetos },
  { texto: 'IA', href: LINKS.ia },
  { texto: 'Sobre', href: LINKS.sobre },
];

// TODO: preencher. Enquanto estiverem vazios, o rodapé mostra o marcador do design ([EMAIL], etc.).
export const CONTACTOS = {
  email: '', // ex.: 'ola@dominio.pt'
  whatsapp: '', // só algarismos, com indicativo. ex.: '351912345678'
  instagram: '', // URL completo do perfil
  linkedin: '', // URL completo da página
};

// TODO: criar as páginas legais e pôr aqui os caminhos (ex.: '/privacidade').
export const LEGAL = {
  privacidade: '',
  cookies: '',
  // Confirmar se o Livro de Reclamações Eletrónico se aplica; se sim: 'https://www.livroreclamacoes.pt/'
  livroReclamacoes: '',
};

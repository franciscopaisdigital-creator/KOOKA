// Dados gerais do site, num só sítio. Os campos com TODO ainda estão por preencher.

export const SITE = {
  nome: 'KOOKA',
  titulo: 'Criação de websites para empresas em Lisboa · KOOKA Digital',
  descricao:
    'Criação de websites para empresas, em Lisboa e em todo o Portugal. Estratégia, design, código, Google e IA, tudo com a mesma equipa. Pede o teu diagnóstico gratuito.',
  idioma: 'pt-PT',
  locale: 'pt_PT',
  corTema: '#FFFFFF',
};

// As páginas de serviços: as três linhas de produto da KOOKA, pela ordem em que aparecem em todo o lado.
// Na navegação, «Serviços» abre um menu com uma ligação por página (ver components/Nav.astro);
// no telemóvel e no rodapé, as ligações estão todas à vista.
export const SERVICOS = [
  { id: 'websites', nome: 'Websites', href: '/websites/' },
  { id: 'automacoes', nome: 'Automações com IA', href: '/automacoes/' },
  { id: 'software', nome: 'Software à medida', href: '/software-a-medida/' },
] as const;

// A página que junta os três serviços (/servicos/): fecha o menu «Serviços» e aparece no rodapé.
export const TODOS_OS_SERVICOS = { id: 'servicos', nome: 'Todos os serviços', href: '/servicos/' } as const;

// Contactos e redes do rodapé. Enquanto um campo estiver vazio, a ligação não aparece.
export const CONTACTOS = {
  email: 'ola@kookadigital.com', // reencaminha para o Gmail (Cloudflare → Email Routing)
  whatsapp: '351938422237', // só algarismos, com indicativo
  // Mensagem que já aparece escrita quando alguém abre a conversa pelo site.
  whatsappMensagem: 'Olá! Vi o site da KOOKA e gostava de saber mais.',
  instagram: 'https://www.instagram.com/franciscopaiis/', // por agora o do Francisco; trocar quando a KOOKA tiver conta
  linkedinDiogo: 'https://www.linkedin.com/in/diogo-santos-77b214353/',
  github: 'https://github.com/franciscopaisdigital-creator', // GitHub conjunto
};

// Link do WhatsApp com a mensagem já escrita. Vazio se não houver número.
export const WHATSAPP_URL = CONTACTOS.whatsapp
  ? `https://wa.me/${CONTACTOS.whatsapp}?text=${encodeURIComponent(CONTACTOS.whatsappMensagem)}`
  : '';

// Links de cada um na secção "Quem somos". Vazio: a ligação não aparece.
export const EQUIPA = {
  francisco: {
    instagram: 'https://www.instagram.com/franciscopaiis/',
    github: 'https://github.com/franciscopaisdigital-creator',
  },
  diogo: {
    linkedin: 'https://www.linkedin.com/in/diogo-santos-77b214353/',
    github: 'https://github.com/diogosantos25426',
  },
};

// Páginas legais. Enquanto estiverem vazias, as ligações do rodapé não aparecem.
// Sem cookies de análise nem de publicidade, não é preciso página de cookies (está explicado na de privacidade).
export const LEGAL = {
  privacidade: '/privacidade/',
  cookies: '', // ex.: '/cookies/'
};

export const RODAPE = {
  // Medido no PageSpeed Insights (telemóvel) a 02/12/2026: desempenho 100, LCP 1,0 s, 977 KiB.
  // Voltar a medir quando a página mudar muito. Vazio: a linha do rodapé não aparece.
  medicao: '977 KiB · abre em 1,0 s no telemóvel · 100 / 100',
};

// Cloudflare Turnstile (anti-robôs do formulário). A chave do site é pública e pode estar aqui;
// a chave secreta fica só na Cloudflare, no Worker, como segredo TURNSTILE_SECRET.
// Vazio: o widget não aparece (e o worker só exige o Turnstile se TURNSTILE_SECRET existir).
export const TURNSTILE = {
  siteKey: '0x4AAAAAAGchPnn0_l6U-yDW',
};

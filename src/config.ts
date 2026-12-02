// Dados gerais do site, num só sítio. Os campos com TODO ainda estão por preencher.

export const SITE = {
  nome: 'KOOKA',
  titulo: 'KOOKA — Websites completos para negócios ambiciosos',
  descricao:
    'Websites completos para negócios ambiciosos. Design, copy, código, Google e IA, tudo na mesma equipa. Pede o teu diagnóstico gratuito.',
  idioma: 'pt-PT',
  locale: 'pt_PT',
  corTema: '#FFFFFF',
};

// Contactos e redes do rodapé. Enquanto um campo estiver vazio, a ligação não aparece.
export const CONTACTOS = {
  email: 'ola@kookadigital.com', // reencaminha para o Gmail (Cloudflare → Email Routing)
  whatsapp: '351938422237', // só algarismos, com indicativo
  // Mensagem que já aparece escrita quando alguém abre a conversa pelo site.
  whatsappMensagem: 'Olá! Vi o site da KOOKA e gostava de saber mais.',
  instagram: '', // TODO: Instagram da KOOKA (o do Francisco está em EQUIPA)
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

// Páginas legais. Enquanto estiverem vazias, as ligações do rodapé não aparecem
// e a do formulário fica sem destino. TODO: criar antes de lançar.
export const LEGAL = {
  privacidade: '', // ex.: '/privacidade/'
  cookies: '', // ex.: '/cookies/'
};

export const RODAPE = {
  // TODO: medir depois de publicar (pagespeed.web.dev) e preencher, ex.: '180 kB · abre em 0,8 s · 99 / 100'.
  // Vazio: a linha "Esta página passa no nosso próprio diagnóstico" não aparece.
  medicao: '',
};

// Cloudflare Turnstile (anti-robôs do formulário). A chave do site é pública e pode estar aqui;
// a chave secreta fica só na Cloudflare, no Worker, como segredo TURNSTILE_SECRET.
// Vazio: o widget não aparece (e o worker só exige o Turnstile se TURNSTILE_SECRET existir).
export const TURNSTILE = {
  siteKey: '0x4AAAAAAGchPnn0_l6U-yDW',
};

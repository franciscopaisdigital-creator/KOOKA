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
  email: 'franciscopais.digital@gmail.com', // TODO: trocar pelo email do domínio (ex.: ola@kookadigital.com)
  whatsapp: '', // TODO: só algarismos, com indicativo. Ex.: '351912345678'
  instagram: '', // TODO: URL completo do perfil, depois do 1.º post
  linkedinDiogo: '', // TODO: URL completo do perfil do Diogo
  github: '', // TODO: URL completo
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

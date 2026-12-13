// Dados estruturados (schema.org) em JSON-LD: dizem ao Google e aos assistentes de IA quem é a KOOKA Digital
// (empresa portuguesa, em Lisboa) e evitam a confusão com outras empresas de nome parecido.
//
// Sai um só @graph por página, no <head> (layouts/Base.astro). Está escrito em português; a versão inglesa
// é gerada no build por scripts/traduzir.mjs, com o mesmo dicionário do resto do site.
import { CONTACTOS, EQUIPA } from '../config';
import type { Pergunta } from './perguntas';
import { PACOTES, PLANOS } from './websites';
import { PACOTES_AUTOMACOES } from './automacoes';

const ID_ORGANIZACAO = '#organization';
const ID_SITE = '#website';

/**
 * `site` é o domínio (Astro.site); `perguntas` só nas páginas que mostram perguntas frequentes;
 * `extra` são nós próprios de uma página (ex.: `servicoWebsites`, na página de websites).
 */
export function dadosEstruturados(site: URL | string, perguntas: Pergunta[] = [], extra: Record<string, unknown>[] = []) {
  const url = (caminho: string) => new URL(caminho, site).href;
  const organizacao = { '@id': url('/' + ID_ORGANIZACAO) };

  const grafo: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      ...organizacao,
      name: 'KOOKA Digital',
      alternateName: 'KOOKA',
      url: url('/'),
      description:
        'Websites completos para pequenas e médias empresas: estratégia, design, código, Google e IA, tudo com a mesma equipa.',
      disambiguatingDescription: 'Empresa portuguesa de websites e IA para PME, com base em Lisboa, Portugal.',
      image: url('/og.png'),
      // O ícone da marca (o K), 180 × 180. Trocar pelo logótipo completo quando houver um ficheiro em public/.
      logo: url('/apple-touch-icon.png'),
      email: CONTACTOS.email,
      // Sem rua: a morada é privada.
      address: { '@type': 'PostalAddress', addressLocality: 'Lisboa', addressCountry: 'PT' },
      areaServed: [
        { '@type': 'Country', name: 'Portugal' },
        { '@type': 'Place', name: 'União Europeia' },
      ],
      knowsLanguage: ['pt-PT', 'en'],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        email: CONTACTOS.email,
        telephone: '+' + CONTACTOS.whatsapp,
        availableLanguage: ['pt-PT', 'en'],
      },
      founder: [
        {
          '@type': 'Person',
          name: 'Francisco Pais',
          jobTitle: 'Designer e gestor de projeto',
          sameAs: [EQUIPA.francisco.instagram, EQUIPA.francisco.github],
        },
        {
          '@type': 'Person',
          name: 'Diogo Barbosa dos Santos',
          jobTitle: 'Engenheiro informático',
          sameAs: [EQUIPA.diogo.linkedin, EQUIPA.diogo.github],
        },
      ],
      makesOffer: [
        {
          '@type': 'Offer',
          name: 'Website completo',
          itemOffered: { '@type': 'Service', name: 'Website completo' },
          priceSpecification: { '@type': 'PriceSpecification', minPrice: 1000, priceCurrency: 'EUR' },
        },
        {
          '@type': 'Offer',
          name: 'Acompanhamento mensal (alojamento e manutenção)',
          itemOffered: { '@type': 'Service', name: 'Acompanhamento mensal (alojamento e manutenção)' },
          priceSpecification: { '@type': 'UnitPriceSpecification', minPrice: 80, priceCurrency: 'EUR', unitText: 'mês' },
        },
        {
          '@type': 'Offer',
          name: 'Diagnóstico gratuito',
          itemOffered: { '@type': 'Service', name: 'Diagnóstico gratuito' },
          price: 0,
          priceCurrency: 'EUR',
        },
      ],
      // sameAs: [] — os perfis da empresa (Instagram, LinkedIn, Google Business…) entram aqui quando existirem.
      // Por agora a KOOKA não tem perfis próprios; os dos fundadores estão em `founder`.
    },
    {
      '@type': 'WebSite',
      '@id': url('/' + ID_SITE),
      url: url('/'),
      name: 'KOOKA Digital',
      inLanguage: 'pt-PT',
      publisher: organizacao,
    },
  ];

  grafo.push(...extra);

  if (perguntas.length > 0) {
    grafo.push({
      '@type': 'FAQPage',
      mainEntity: perguntas.map((p) => ({
        '@type': 'Question',
        name: p.pergunta,
        acceptedAnswer: { '@type': 'Answer', text: p.resposta },
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': grafo };
}

/**
 * O serviço da página /websites/: um Service com um catálogo (OfferCatalog) e uma Offer por pacote
 * (investimento mínimo em EUR; o pacote à medida não tem valor) e por plano mensal (valor por mês e por ano).
 * Os nomes e os valores vêm de data/websites.ts, os mesmos que estão à vista na página.
 */
export function servicoWebsites(site: URL | string): Record<string, unknown>[] {
  const url = (caminho: string) => new URL(caminho, site).href;
  const pacotes = PACOTES.map((p) => ({
    '@type': 'Offer',
    name: p.nome,
    description: p.quem,
    ...(p.valor && { priceSpecification: { '@type': 'PriceSpecification', minPrice: p.valor, priceCurrency: 'EUR' } }),
  }));
  const planos = PLANOS.map((p) => ({
    '@type': 'Offer',
    name: `Plano ${p.nome}`,
    priceSpecification: [
      { '@type': 'UnitPriceSpecification', price: p.mes, priceCurrency: 'EUR', unitCode: 'MON', unitText: 'mês' },
      { '@type': 'UnitPriceSpecification', price: p.ano, priceCurrency: 'EUR', unitCode: 'ANN', unitText: 'ano' },
    ],
  }));
  return [
    {
      '@type': 'Service',
      '@id': url('/websites/#service'),
      name: 'Criação de websites',
      serviceType: 'Criação de websites',
      description:
        'Criação de websites para pequenas e médias empresas, em quatro pacotes com o investimento definido à partida, e dois planos mensais de alojamento, manutenção, SEO e GEO.',
      url: url('/websites/'),
      provider: { '@id': url('/' + ID_ORGANIZACAO) },
      areaServed: [
        { '@type': 'Country', name: 'Portugal' },
        { '@type': 'Place', name: 'União Europeia' },
      ],
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Pacotes de websites e planos mensais',
        itemListElement: [...pacotes, ...planos],
      },
    },
  ];
}

/**
 * O serviço da página /automacoes/: um Service com um catálogo (OfferCatalog) e uma Offer por pacote,
 * com o investimento mínimo da montagem e a mensalidade mínima, em EUR.
 * Os nomes e os valores vêm de data/automacoes.ts, os mesmos que estão à vista na página.
 */
export function servicoAutomacoes(site: URL | string): Record<string, unknown>[] {
  const url = (caminho: string) => new URL(caminho, site).href;
  return [
    {
      '@type': 'Service',
      '@id': url('/automacoes/#service'),
      name: 'Automações com IA',
      serviceType: 'Automações com IA',
      description:
        'Automações com inteligência artificial para pequenas e médias empresas, feitas à medida, em três pacotes com o investimento definido à partida. Cada cliente escolhe o que a IA faz sozinha e o que espera pela sua aprovação.',
      url: url('/automacoes/'),
      provider: { '@id': url('/' + ID_ORGANIZACAO) },
      areaServed: [
        { '@type': 'Country', name: 'Portugal' },
        { '@type': 'Place', name: 'União Europeia' },
      ],
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Pacotes de automações',
        itemListElement: PACOTES_AUTOMACOES.map((p) => ({
          '@type': 'Offer',
          name: p.nome,
          description: p.quem,
          priceSpecification: [
            { '@type': 'PriceSpecification', name: 'Montagem', minPrice: p.montagem, priceCurrency: 'EUR' },
            { '@type': 'UnitPriceSpecification', name: 'Mensalidade', minPrice: p.mes, priceCurrency: 'EUR', unitCode: 'MON', unitText: 'mês' },
          ],
        })),
      },
    },
  ];
}

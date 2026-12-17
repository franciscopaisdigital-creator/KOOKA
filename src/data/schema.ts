// Dados estruturados (schema.org) em JSON-LD: dizem ao Google e aos assistentes de IA quem é a KOOKA Digital
// (empresa portuguesa, em Lisboa) e evitam a confusão com outras empresas de nome parecido.
//
// Sai um só @graph por página, no <head> (layouts/Base.astro). Está escrito em português; a versão inglesa
// é gerada no build por scripts/traduzir.mjs, com o mesmo dicionário do resto do site.
import { CONTACTOS, EQUIPA } from '../config';
import type { Pergunta } from './perguntas';
import { PACOTES, PLANOS } from './websites';
import { PACOTES_AUTOMACOES } from './automacoes';
import { PACOTES_SOFTWARE } from './software';

const ID_ORGANIZACAO = '#organization';
const ID_SITE = '#website';
/** O valor mais baixo de uma lista (os pacotes orçamentados caso a caso não têm valor e ficam de fora). */
const minimo = (valores: (number | undefined)[]) => Math.min(...valores.filter((v): v is number => typeof v === 'number'));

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
        'Modernizamos pequenas e médias empresas para a era da IA: websites, automações com IA e software à medida, tudo com a mesma equipa.',
      disambiguatingDescription:
        'Empresa portuguesa de websites, automações com IA e software à medida para PME, com base em Lisboa, Portugal.',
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
      // Os três serviços (o investimento mínimo de cada um, tirado dos pacotes), o acompanhamento mensal dos
      // websites e o diagnóstico. O pormenor de cada serviço está no Service da sua página.
      makesOffer: [
        {
          '@type': 'Offer',
          name: 'Websites',
          itemOffered: { '@type': 'Service', name: 'Websites' },
          priceSpecification: { '@type': 'PriceSpecification', minPrice: minimo(PACOTES.map((p) => p.valor)), priceCurrency: 'EUR' },
        },
        {
          '@type': 'Offer',
          name: 'Acompanhamento mensal (alojamento e manutenção)',
          itemOffered: { '@type': 'Service', name: 'Acompanhamento mensal (alojamento e manutenção)' },
          priceSpecification: { '@type': 'UnitPriceSpecification', minPrice: minimo(PLANOS.map((p) => p.mes)), priceCurrency: 'EUR', unitText: 'mês' },
        },
        {
          '@type': 'Offer',
          name: 'Automações com IA',
          itemOffered: { '@type': 'Service', name: 'Automações com IA' },
          priceSpecification: { '@type': 'PriceSpecification', minPrice: minimo(PACOTES_AUTOMACOES.map((p) => p.montagem)), priceCurrency: 'EUR' },
        },
        {
          '@type': 'Offer',
          name: 'Software à medida',
          itemOffered: { '@type': 'Service', name: 'Software à medida' },
          priceSpecification: { '@type': 'PriceSpecification', minPrice: minimo(PACOTES_SOFTWARE.map((p) => p.valor)), priceCurrency: 'EUR' },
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

/**
 * O serviço da página /software-a-medida/: um Service com um catálogo (OfferCatalog) e uma Offer por pacote,
 * com o investimento mínimo e o plano mensal mínimo, em EUR (o projeto à medida não tem valor).
 * Os nomes e os valores vêm de data/software.ts, os mesmos que estão à vista na página.
 */
export function servicoSoftware(site: URL | string): Record<string, unknown>[] {
  const url = (caminho: string) => new URL(caminho, site).href;
  return [
    {
      '@type': 'Service',
      '@id': url('/software-a-medida/#service'),
      name: 'Software à medida',
      serviceType: 'Software à medida',
      description:
        'Software à medida para pequenas e médias empresas: ferramentas internas e plataformas de gestão feitas em volta da forma como cada empresa trabalha, em pacotes com o investimento definido à partida e um plano mensal.',
      url: url('/software-a-medida/'),
      provider: { '@id': url('/' + ID_ORGANIZACAO) },
      areaServed: [
        { '@type': 'Country', name: 'Portugal' },
        { '@type': 'Place', name: 'União Europeia' },
      ],
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Pacotes de software à medida',
        itemListElement: PACOTES_SOFTWARE.map((p) => ({
          '@type': 'Offer',
          name: p.nome,
          description: p.quem,
          ...(p.valor && p.mes && {
            priceSpecification: [
              { '@type': 'PriceSpecification', name: 'Investimento', minPrice: p.valor, priceCurrency: 'EUR' },
              { '@type': 'UnitPriceSpecification', name: 'Plano mensal', minPrice: p.mes, priceCurrency: 'EUR', unitCode: 'MON', unitText: 'mês' },
            ],
          }),
        })),
      },
    },
  ];
}

/** A página /servicos/ mostra os pacotes dos três serviços: leva os três Service, tal como nas páginas deles. */
export function todosOsServicos(site: URL | string): Record<string, unknown>[] {
  return [...servicoWebsites(site), ...servicoAutomacoes(site), ...servicoSoftware(site)];
}

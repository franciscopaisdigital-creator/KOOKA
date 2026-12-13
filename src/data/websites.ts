// A página /websites/: pacotes, planos mensais, passos, o que é igual em todos e as perguntas.
// Fica tudo aqui, num só sítio: as secções (components/Websites*.astro) e os dados estruturados
// (data/schema.ts) saem destas listas, por isso o Google lê os mesmos valores que estão à vista.
//
// Regra de texto (12/12/2026): nunca a palavra «preço» no site. Usa-se «investimento» ou «valor».
// Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.
import type { Pergunta } from './perguntas';

/** 1000 → «1.000 €», como no resto do site (em inglês passa a «€1,000» pelo dicionário). */
export const euros = (valor: number) => String(valor).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';

export interface Pacote {
  /** Único entre os dois serviços: é o que vai no endereço do pedido de proposta (/proposta/?pacote=<id>). */
  id: string;
  nome: string;
  /** O nome fora da página de websites (pedido de proposta, emails, Notion), quando o nome sozinho não chega. */
  nomeCompleto?: string;
  /** Investimento mínimo, em euros. Sem valor: o pacote é orçamentado caso a caso. */
  valor?: number;
  /** O produto principal: fica em destaque. */
  destaque?: boolean;
  /** Para quem é, numa frase. */
  quem: string;
  factos?: { paginas: string; prazo: string; revisoes: string };
  /** Frase que abre a lista do «O que inclui» (ex.: «Tudo do Website, e:»). */
  incluiAntes?: string;
  inclui?: string[];
  /** Só no pacote à medida: em vez de factos, o caminho (começa por um levantamento) e a nota. */
  caminho?: { quando: string; oque: string }[];
  nota?: string;
  /** Uma ligação discreta no fim do «O que inclui» (ex.: para a página de automações). */
  ligacao?: { texto: string; href: string };
}

export const PACOTES: Pacote[] = [
  {
    id: 'landing-page',
    nome: 'Landing page',
    valor: 500,
    quem: 'Para uma campanha, um serviço, um evento, ou para quem está a começar.',
    factos: { paginas: '1', prazo: '1 semana', revisoes: '1 ronda' },
    inclui: [
      'Texto e estrutura, a partir de uma conversa',
      'Design e versão para telemóvel',
      'Formulário ou botão de WhatsApp',
      'Bases de SEO e Google Business ligado',
      'Domínio e lançamento',
    ],
  },
  {
    id: 'website',
    nome: 'Website',
    valor: 1000,
    destaque: true,
    quem: 'O website completo de uma PME: apresenta o negócio, convence e traz pedidos de contacto.',
    factos: { paginas: 'até 5', prazo: '2 semanas', revisoes: '2 rondas' },
    inclui: [
      'Estratégia: o objetivo do site e o texto',
      'Design à medida e versão para telemóvel',
      'Um site rápido, feito à medida',
      'Preparado para aparecer no Google e nas respostas de IA (SEO e GEO)',
      'Google Business Profile criado ou afinado',
      'Formulário com aviso imediato',
      'Análise de visitas sem aviso de cookies',
      'Domínio, email e lançamento',
    ],
  },
  {
    id: 'website-que-capta-clientes',
    nome: 'Website que capta clientes',
    valor: 2000,
    quem: 'O Website, e o que acontece depois de alguém deixar o contacto: ninguém fica sem resposta.',
    factos: { paginas: 'até 8', prazo: '3 a 4 semanas', revisoes: '2 rondas' },
    incluiAntes: 'Tudo do Website, e:',
    inclui: [
      'Uma página para uma oferta ou um guia gratuito',
      'Resposta aos pedidos em minutos, com IA',
      'Emails automáticos de seguimento',
      'Todos os contactos num só sítio',
      'Resumo mensal dos pedidos',
    ],
    ligacao: { texto: 'Ver como funciona', href: '/automacoes/#exemplo-pedidos' },
  },
  {
    id: 'website-a-medida',
    nome: 'À medida',
    nomeCompleto: 'Website à medida',
    quem: 'Para sites grandes, em várias línguas, software interno ou várias automações juntas.',
    caminho: [
      { quando: 'Começa por', oque: 'Levantamento' },
      { quando: 'Depois', oque: 'Solução proposta' },
      { quando: 'No fim', oque: 'Orçamento fechado' },
    ],
    nota: 'O valor do levantamento é descontado se o projeto avançar.',
  },
];

export interface Plano {
  id: string;
  nome: string;
  /** Em euros. O ano custa dez meses: dois são oferecidos. */
  mes: number;
  ano: number;
  /** Linha por cima do nome (texto, não etiqueta). */
  etiqueta?: string;
  inclui: string[];
}

export const PLANOS: Plano[] = [
  {
    id: 'essencial',
    nome: 'Essencial',
    mes: 80,
    ano: 800,
    inclui: [
      'Alojamento, proteção e cópias de segurança',
      'Pequenas alterações, até 1 hora por mês',
      'Domínio e email a funcionar',
      'Resposta em 2 dias úteis',
    ],
  },
  {
    id: 'crescimento',
    nome: 'Crescimento',
    mes: 200,
    ano: 2000,
    etiqueta: 'Recomendado para aparecer no Google',
    inclui: [
      'Tudo do Essencial',
      'Trabalho todos os meses para subires no Google e nas respostas de IA',
      'Perfil no Google com publicações e resposta às avaliações',
      'Relatório mensal com o que mudou',
    ],
  },
];

/** Como funciona, do pedido ao plano mensal: o passo e, por baixo, uma frase a explicá-lo.
    Dois grupos, como no «Processo» da página inicial: até à proposta e depois de a aprovares. */
export interface Passo { passo: string; texto: string }
export const PASSOS_ANTES: Passo[] = [
  { passo: 'Pedes o diagnóstico gratuito', texto: 'Um formulário curto. A resposta chega ao teu email em 2 dias úteis, no máximo.' },
  { passo: 'Conversa de 20 minutos', texto: 'Se quiseres, falamos do teu negócio e recomendamos-te um pacote.' },
  { passo: 'Proposta com valor fechado', texto: 'O valor, o prazo e o que está incluído ficam escritos.' },
];
export const PASSOS_DEPOIS: Passo[] = [
  { passo: 'Arranque', texto: 'Envias-nos os teus materiais e começamos a trabalhar.' },
  { passo: 'Aprovas três momentos', texto: 'A estrutura, o design e a versão final. Dás os teus apontamentos.' },
  { passo: 'Lançamento', texto: 'O site fica no ar, no teu domínio.' },
  { passo: 'Plano mensal', texto: 'Começa no dia do lançamento e mantém o site seguro e atualizado.' },
];

export const IGUAL_EM_TODOS: string[] = [
  'O site e o código são teus.',
  'Três aprovações; em cada uma, os apontamentos chegam todos de uma vez.',
  'O prazo depende de recebermos os materiais a tempo.',
  'Valores sem IVA: estamos isentos (art. 53.º do CIVA).',
];

export const PERGUNTAS_WEBSITES: Pergunta[] = [
  {
    pergunta: 'Os valores incluem IVA?',
    resposta:
      'Não se aplica: estamos isentos de IVA, ao abrigo do artigo 53.º do CIVA. Ao valor da proposta não se soma mais nada.',
  },
  {
    pergunta: 'Posso começar pela landing page e crescer depois?',
    resposta:
      'Podes. É uma boa forma de começar: lanças uma página, vês como corre e, quando fizer sentido, crescemos para o Website a partir do que já está feito.',
  },
  {
    pergunta: 'O que acontece se precisar de mais páginas?',
    resposta:
      'O valor sobe com o número de páginas. Dizemos-te quanto antes de começarmos, e fica escrito na proposta.',
  },
  {
    pergunta: 'O plano mensal é obrigatório?',
    resposta:
      'Sim, a partir do lançamento. É o que mantém o site no ar, seguro e atualizado. Escolhes entre o Essencial e o Crescimento.',
  },
  {
    pergunta: 'Quanto tempo demora?',
    resposta:
      'A landing page fica pronta em cerca de uma semana, o Website em cerca de duas e o Website que capta clientes em três a quatro. O prazo depende de recebermos os teus materiais a tempo.',
  },
];

// Os três serviços da KOOKA, resumidos: o que cada um trata e a partir de que investimento.
// Usam esta lista a secção «Três serviços» da página inicial (components/TresServicos.astro) e a página
// /servicos/ (components/Servicos*.astro). Os valores não se escrevem aqui: vêm dos pacotes de cada serviço
// (data/websites.ts, data/automacoes.ts, data/software.ts), por isso nunca ficam diferentes dos das páginas.
//
// Regras de texto: nunca a palavra «preço» (usa-se «investimento» ou «valor»); sem jargão.
// Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.
import { SERVICOS } from '../config';
import { PACOTES, PLANOS, euros } from './websites';
import { PACOTES_AUTOMACOES } from './automacoes';
import { PACOTES_SOFTWARE } from './software';
import type { Pergunta } from './perguntas';
import type { Servico } from './pacotes';

/** Uma linha da lista de pacotes de um serviço, em /servicos/. */
export interface LinhaDePacote {
  nome: string;
  /** «a partir de 500 €», «orçamentado». */
  investimento: string;
  /** «+ 29 €/mês»; vazio quando o serviço tem planos mensais à parte (websites) ou é orçamentado. */
  mes: string;
  destaque: boolean;
}

export interface ResumoDeServico {
  id: Servico;
  nome: string;
  href: string;
  /** Para que serve, numa frase. */
  frase: string;
  /** O que trata, do mais importante para o menos (a página inicial mostra só os primeiros quatro). */
  trata: string[];
  /** Só nas automações: a regra da aprovação, por baixo da lista. */
  nota?: string;
  /** O investimento mínimo, por extenso: «Investimento a partir de 500 €». */
  investimento: string;
  /** O que se paga todos os meses, por extenso: «Planos mensais a partir de 80 €». */
  mensal: string;
  /** O texto da ligação para a página do serviço. */
  ligacao: string;
  pacotes: LinhaDePacote[];
}

const servico = (id: Servico) => SERVICOS.find((s) => s.id === id)!;
const minimo = (valores: number[]) => Math.min(...valores);

export const RESUMO_DOS_SERVICOS: ResumoDeServico[] = [
  {
    id: 'websites',
    nome: servico('websites').nome,
    href: servico('websites').href,
    frase: 'Para seres encontrado e receberes pedidos de contacto.',
    trata: [
      'Estratégia e estrutura',
      'Design e desenvolvimento',
      'SEO e pesquisa local',
      'GEO: aparecer nas respostas de IA',
      'Kit Visual',
      'Visitas transformadas em pedidos',
    ],
    investimento: `Investimento a partir de ${euros(minimo(PACOTES.flatMap((p) => (p.valor ? [p.valor] : []))))}`,
    mensal: `Planos mensais a partir de ${euros(minimo(PLANOS.map((p) => p.mes)))}`,
    ligacao: 'Ver websites e pacotes',
    pacotes: PACOTES.map((p) => ({
      nome: p.nomeCompleto ?? p.nome,
      investimento: p.valor ? `a partir de ${euros(p.valor)}` : 'orçamentado',
      mes: '',
      destaque: !!p.destaque,
    })),
  },
  {
    id: 'automacoes',
    nome: servico('automacoes').nome,
    href: servico('automacoes').href,
    frase: 'Para as tarefas repetidas deixarem de passar pelas tuas mãos.',
    trata: [
      'Resposta e seguimento de pedidos',
      'Documentos e dados, sem copiar à mão',
      'Marcações e tarefas administrativas',
      'Assistentes que conhecem o teu negócio',
      'Comunicação com clientes',
      'Fichas de cliente sempre atualizadas',
      'Ligação entre as ferramentas que já usas',
    ],
    nota: 'Nada sai sem a tua aprovação, a não ser que escolhas o contrário.',
    investimento: `Montagem a partir de ${euros(minimo(PACOTES_AUTOMACOES.map((p) => p.montagem)))}`,
    mensal: `Mensalidade a partir de ${euros(minimo(PACOTES_AUTOMACOES.map((p) => p.mes)))}`,
    ligacao: 'Ver automações e pacotes',
    pacotes: PACOTES_AUTOMACOES.map((p) => ({
      nome: p.nome,
      investimento: `a partir de ${euros(p.montagem)}`,
      mes: `+ ${euros(p.mes)}/mês`,
      destaque: !!p.destaque,
    })),
  },
  {
    id: 'software',
    nome: servico('software').nome,
    href: servico('software').href,
    frase: 'Para a tua empresa trabalhar num só sítio, à sua maneira.',
    trata: [
      'Plataformas de gestão interna',
      'Encomendas e stock',
      'Áreas de cliente e de equipa',
      'Painéis com os teus números',
      'Gestão de clientes',
      'Projetos e tarefas',
      'Ligações entre as ferramentas que já usas',
    ],
    investimento: `Investimento a partir de ${euros(minimo(PACOTES_SOFTWARE.flatMap((p) => (p.valor ? [p.valor] : []))))}`,
    mensal: `Plano mensal a partir de ${euros(minimo(PACOTES_SOFTWARE.flatMap((p) => (p.mes ? [p.mes] : []))))}`,
    ligacao: 'Ver software à medida e pacotes',
    // por baixo do título «Software à medida» basta o nome curto («Projeto à medida»)
    pacotes: PACOTES_SOFTWARE.map((p) => ({
      nome: p.nome,
      investimento: p.valor ? `a partir de ${euros(p.valor)}` : 'orçamentado',
      mes: p.mes ? `+ ${euros(p.mes)}/mês` : '',
      destaque: !!p.destaque,
    })),
  },
];

/** A linha das combinações (components/Combinar.astro). Sem percentagem: o valor do conjunto fica acertado
    na proposta. Em /servicos/ e na página inicial diz-se por inteiro (COMBINAR); nas páginas de cada serviço,
    começa pelos outros dois, com ligação («Podes juntar automações e software à medida.»), e acaba em COMBINAR_VALOR. */
export const COMBINAR = 'Os três serviços combinam-se. Em conjunto, ficam por um valor mais baixo do que a soma, acertado na proposta.';
export const COMBINAR_VALOR = 'Em conjunto, os serviços ficam por um valor mais baixo do que a soma, acertado na proposta.';
/** Como se diz cada serviço a meio da frase «Podes juntar … e …». */
export const COMBINAR_COM: Record<Servico, string> = {
  websites: 'um website',
  automacoes: 'automações',
  software: 'software à medida',
};

/** /servicos/: como decidimos o que construir. O passo e, por baixo, uma frase a explicá-lo. */
export const PASSOS_SERVICOS: { passo: string; texto: string }[] = [
  { passo: 'Pedes o diagnóstico gratuito', texto: 'Um formulário curto. A resposta chega ao teu email em 2 dias úteis, no máximo.' },
  { passo: 'Percebemos o teu negócio', texto: 'Vemos o teu website, como apareces no Google e onde se perde tempo no dia a dia.' },
  { passo: 'Dizemos-te o\u00A0que\u00A0faz\u00A0sentido', texto: 'Um serviço, vários, ou nenhum por agora. A decisão é sempre tua.' },
  { passo: 'Proposta com valor fechado', texto: 'O investimento, o prazo e o que está incluído ficam escritos.' },
];

export const PERGUNTAS_SERVICOS: Pergunta[] = [
  {
    pergunta: 'Tenho de contratar os três serviços?',
    resposta:
      'Não. Cada serviço funciona sozinho, e a maior parte das empresas começa por um. No diagnóstico dizemos-te o que faz sentido para o teu caso, e também o que não faz.',
  },
  {
    pergunta: 'Por onde devo começar?',
    resposta:
      'Pelo diagnóstico gratuito. Olhamos para o teu negócio, para o website que já tens e para as tarefas que te tiram tempo, e dizemos-te por onde começar.',
    ligacao: { texto: 'diagnóstico gratuito', href: '/diagnostico/' },
  },
  {
    pergunta: 'Posso começar por um serviço e juntar outro mais tarde?',
    resposta:
      'Podes. Construímos a partir do que já está feito, para o website, as automações e o software ficarem ligados entre si.',
  },
  {
    pergunta: 'O que ganho em juntar serviços?',
    resposta:
      'Um valor mais baixo do que a soma dos serviços em separado, acertado na proposta. E uma só equipa a tratar de tudo, sem teres de explicar o teu negócio duas vezes.',
  },
  {
    pergunta: 'Trabalham com empresas fora de Lisboa?',
    resposta:
      'Sim. Estamos em Lisboa e trabalhamos com empresas de todo o país. Nas automações e no software à medida, pode fazer sentido passarmos um ou dois dias contigo, para vermos como a tua equipa trabalha.',
  },
  {
    pergunta: 'Os valores incluem IVA?',
    resposta:
      'Não se aplica: estamos isentos de IVA, ao abrigo do artigo 53.º do CIVA. Ao valor da proposta não se soma mais nada.',
  },
];

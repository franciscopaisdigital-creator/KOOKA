// A página /software-a-medida/: o que construímos, os pacotes, o plano mensal, os passos e as perguntas.
// Fica tudo aqui, num só sítio: as secções (components/Software*.astro) e os dados estruturados
// (data/schema.ts) saem destas listas, por isso o Google lê os mesmos valores que estão à vista.
//
// Regras de texto: nunca a palavra «preço» (usa-se «investimento» ou «valor»); sem jargão.
// Até haver um projeto de software entregue a um cliente, NENHUM exemplo se apresenta como trabalho feito:
// são exemplos do que se pode construir («Por exemplo», «Exemplo»). Nada de «os nossos clientes», «já fizemos»
// ou «costuma». Os valores são um rascunho (17/12/2026), por confirmar pelo Francisco.
// Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.
import type { Pergunta } from './perguntas';

/** O que construímos: o nome e uma frase. São tipos de software, não projetos feitos. */
export interface TipoDeSoftware { id: string; nome: string; texto: string }
export const TIPOS_DE_SOFTWARE: TipoDeSoftware[] = [
  { id: 'gestao', nome: 'Gestão interna', texto: 'O dia a dia da empresa num só sítio, em vez de espalhado por folhas de Excel, emails e papéis.' },
  { id: 'encomendas', nome: 'Encomendas e stock', texto: 'Cada encomenda com o seu estado, e o stock a atualizar-se sozinho quando entra ou sai mercadoria.' },
  { id: 'clientes', nome: 'Gestão de clientes', texto: 'O histórico de cada cliente à vista: os contactos, as propostas e o que ficou combinado.' },
  { id: 'projetos', nome: 'Projetos e tarefas', texto: 'Quem faz o quê e até quando, organizado da forma como a tua equipa já trabalha.' },
  { id: 'areas', nome: 'Áreas de cliente e de equipa', texto: 'Os teus clientes consultam pedidos e documentos sem te telefonarem. A tua equipa trata do resto no mesmo sistema.' },
  { id: 'paineis', nome: 'Painéis com os teus números', texto: 'As vendas, os prazos e o que está em atraso num só ecrã, sempre atualizado.' },
  { id: 'ligacoes', nome: 'Ligações entre ferramentas', texto: 'A faturação, o email e as folhas de cálculo que já usas passam a trocar dados, sem ninguém copiar à mão.' },
];

/** Hoje e depois: as mesmas três coisas, antes e depois do software (a secção com o interruptor).
    «hoje» é onde a informação vive agora; «depois» é o mesmo, num só ecrã. */
export const HOJE_E_DEPOIS: { hoje: string; depois: string }[] = [
  { hoje: 'As encomendas num email', depois: 'Cada encomenda com o seu estado' },
  { hoje: 'O stock numa folha de Excel', depois: 'O stock atualiza-se sozinho' },
  { hoje: 'O resto na cabeça de alguém', depois: 'Toda a equipa vê o mesmo' },
];

export interface PacoteSoftware {
  /** Único entre os três serviços: é o que vai no endereço do pedido de proposta (/proposta/?pacote=<id>). */
  id: string;
  nome: string;
  /** O nome fora da página de software (pedido de proposta, emails, Notion), quando o nome sozinho não chega. */
  nomeCompleto?: string;
  /** Investimento mínimo, em euros, pago uma vez. Sem valor: o pacote é orçamentado caso a caso. */
  valor?: number;
  /** Plano mensal mínimo, em euros por mês. */
  mes?: number;
  /** O pacote por onde recomendamos começar: fica em destaque. */
  destaque?: boolean;
  /** Linha por cima do cartão em destaque (texto, não etiqueta). */
  etiqueta?: string;
  /** Para quem é, numa frase, e os exemplos. */
  quem: string;
  exemplos?: string;
  factos?: { processos: string; prazo: string };
  /** Frase que abre a lista do «O que inclui» (ex.: «Tudo da Ferramenta interna, e:»). */
  incluiAntes?: string;
  inclui?: string[];
  /** Só no projeto à medida: em vez de factos, o caminho (começa por um levantamento) e a nota. */
  caminho?: { quando: string; oque: string }[];
  nota?: string;
}

/** Igual nos dois pacotes com valor: o que o plano mensal inclui (a secção do plano mensal diz o resto). */
export const NO_PLANO_MENSAL = 'No plano mensal: alojamento, cópias de segurança, correções e apoio à equipa';

export const PACOTES_SOFTWARE: PacoteSoftware[] = [
  {
    id: 'software-ferramenta-interna',
    nome: 'Ferramenta interna',
    valor: 3000,
    mes: 120,
    destaque: true,
    etiqueta: 'O melhor ponto de partida',
    quem: 'Um processo da tua empresa, num sistema feito à medida de quem o usa todos os dias.',
    exemplos: 'Por exemplo: o registo de encomendas, o controlo de stock ou uma área para os teus clientes.',
    factos: { processos: '1', prazo: '6 a 8 semanas' },
    inclui: [
      'Levantamento do processo, com quem o faz todos os dias',
      'Design dos ecrãs, aprovado por ti antes de construirmos',
      'Contas individuais, até 10 pessoas',
      'Funciona no computador e no telemóvel',
      'Os dados que já tens em Excel, passados para o sistema novo',
      'Testes com a tua equipa e uma sessão para aprender a usar',
      NO_PLANO_MENSAL,
    ],
  },
  {
    id: 'software-plataforma-gestao',
    nome: 'Plataforma de gestão',
    valor: 7500,
    mes: 250,
    quem: 'Vários processos no mesmo sistema, ligados às ferramentas que já usas.',
    exemplos: 'Por exemplo: clientes, encomendas e stock juntos, com os números do mês num só ecrã.',
    factos: { processos: '3 ou mais', prazo: '3 a 4 meses' },
    incluiAntes: 'Tudo da Ferramenta interna, e:',
    inclui: [
      'Três ou mais módulos, um por processo',
      'Perfis de acesso: cada pessoa vê só o que lhe diz respeito',
      'Um painel com os números que acompanhas todos os meses',
      'Até duas ligações a ferramentas que já usas, como a faturação ou o email',
      'Entrega por fases: o primeiro módulo entra em uso antes de os outros estarem prontos',
      'Contas individuais, até 30 pessoas',
    ],
  },
  {
    id: 'software-projeto-a-medida',
    nome: 'Projeto à medida',
    nomeCompleto: 'Software: projeto à medida',
    quem: 'Para projetos maiores: muitos processos, muitas pessoas, regras próprias ou ligações a vários sistemas.',
    caminho: [
      { quando: 'Começa por', oque: 'Levantamento' },
      { quando: 'Depois', oque: 'Solução proposta' },
      { quando: 'No fim', oque: 'Orçamento fechado' },
    ],
    nota: 'O valor do levantamento é descontado se o projeto avançar.',
  },
];

/** O plano mensal: igual nos dois pacotes, menos as horas de melhorias. */
export const PLANO_SOFTWARE_INCLUI: string[] = [
  'Alojamento e proteção',
  'Cópias de segurança dos teus dados, todos os dias',
  'Atualizações de segurança e correções',
  'Apoio a quem usa, com resposta em 1 dia útil',
];
/** Por pacote (o id de PACOTES_SOFTWARE): a linha que muda no plano. */
export const PLANO_SOFTWARE_MELHORIAS: Record<string, string> = {
  'software-ferramenta-interna': 'Pequenas melhorias, até 2 horas por mês',
  'software-plataforma-gestao': 'Pequenas melhorias, até 5 horas por mês',
};

/** Como funciona, do pedido ao plano mensal: o passo e, por baixo, uma frase a explicá-lo.
    Dois grupos, como na página de websites: até à proposta e depois de a aprovares. */
export interface PassoSoftware { passo: string; texto: string }
export const PASSOS_SOFTWARE_ANTES: PassoSoftware[] = [
  { passo: 'Pedes o diagnóstico gratuito', texto: 'Um formulário curto. A resposta chega ao teu email em 2 dias úteis, no máximo.' },
  { passo: 'Conhecemos o\u00A0teu\u00A0processo', texto: 'Falamos com quem faz o trabalho todos os dias e vemos onde se perde tempo.' },
  { passo: 'Proposta com valor fechado', texto: 'O que o software faz, o valor, o prazo e o plano mensal ficam escritos.' },
];
export const PASSOS_SOFTWARE_DEPOIS: PassoSoftware[] = [
  { passo: 'Desenhamos os ecrãs', texto: 'Vês e aprovas como vai funcionar antes de escrevermos uma linha de código.' },
  { passo: 'Construímos por fases', texto: 'Mostramos-te o que já funciona ao longo do caminho, e dizes o que mudar.' },
  { passo: 'A\u00A0tua\u00A0equipa experimenta', texto: 'Testamos com casos verdadeiros e ensinamos toda a gente a usar.' },
  { passo: 'Entra em uso', texto: 'O software passa a ser a forma de trabalhar, com os dados que já tinhas.' },
  { passo: 'Plano mensal', texto: 'Mantemos tudo seguro e a funcionar, com pequenas melhorias todos os meses.' },
];

export const IGUAL_NO_SOFTWARE: string[] = [
  'O software, o código e os dados são teus.',
  'Aprovas os ecrãs antes de construirmos.',
  'O prazo depende de termos acesso à tua equipa e aos teus dados a tempo.',
  'Valores sem IVA: estamos isentos (art. 53.º do CIVA).',
];

export const PERGUNTAS_SOFTWARE: Pergunta[] = [
  {
    pergunta: 'O que é software à medida?',
    resposta:
      'É um sistema feito só para a tua empresa: os ecrãs, os campos e as regras seguem a forma como já trabalhas. Em vez de a equipa se adaptar a um programa genérico, é o programa que se adapta à equipa.',
  },
  {
    pergunta: 'Quando compensa, em vez de um programa já feito?',
    resposta:
      'Quando nenhum programa faz aquilo de que precisas sem remendos: pagas funções que não usas, falta sempre uma que é essencial, ou a equipa acaba a fazer contas à parte no Excel. Se um programa já feito resolver o teu caso, dizemos-te no diagnóstico.',
  },
  {
    pergunta: 'Porquê começar por um processo só?',
    resposta:
      'Porque é mais seguro para ti: vês o software a funcionar com a tua equipa antes de investires em mais. Depois, acrescentamos os outros processos a partir do que já está feito.',
  },
  {
    pergunta: 'De quem é o software? E os dados?',
    resposta:
      'São teus. O código e os dados ficam em teu nome, e podes pedir uma cópia quando quiseres. Se um dia quiseres continuar com outra equipa, entregamos-te tudo.',
  },
  {
    pergunta: 'O plano mensal é obrigatório?',
    resposta:
      'Sim, enquanto usares o software. É o que mantém o alojamento, as cópias de segurança, as correções e o apoio à tua equipa.',
  },
  {
    pergunta: 'Liga-se às ferramentas que já usamos?',
    resposta:
      'Na maior parte dos casos, sim: faturação, email, folhas de cálculo, agenda. No levantamento vemos o que cada ferramenta permite, e fica escrito na proposta.',
  },
  {
    pergunta: 'E a inteligência artificial, onde entra?',
    resposta:
      'Onde ajuda: a ler documentos, a preencher campos, a responder a perguntas sobre os teus dados. Onde não ajuda, não a pomos. E nada sai em teu nome sem a tua aprovação, a não ser que escolhas o contrário.',
  },
  {
    pergunta: 'Quanto tempo demora?',
    resposta:
      'Uma ferramenta interna fica pronta em seis a oito semanas. Uma plataforma com vários módulos demora três a quatro meses e entregamo-la por fases. O prazo fica escrito na proposta.',
  },
  {
    pergunta: 'Os valores incluem IVA?',
    resposta:
      'Não se aplica: estamos isentos de IVA, ao abrigo do artigo 53.º do CIVA. Ao valor da proposta não se soma mais nada.',
  },
];

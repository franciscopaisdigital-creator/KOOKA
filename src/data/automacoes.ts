// A página /automacoes/: os níveis de controlo, os quatro exemplos, os pacotes, os passos e as perguntas.
// Fica tudo aqui, num só sítio: as secções (components/Automacoes*.astro) e os dados estruturados
// (data/schema.ts) saem destas listas, por isso o Google lê os mesmos valores que estão à vista.
//
// É a secção de IA da página inicial (components/IA.astro), desenvolvida: os mesmos quatro exemplos,
// com os mesmos títulos. Os factos do exemplo dos pedidos vêm da ficha da automação que já construímos.
//
// Regras de texto: nunca a palavra «preço» (usa-se «investimento» ou «valor»); sem jargão
// («workflow», «prompt», «agente»); não se diz que uma automação já está a funcionar num cliente.
// Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.
import type { Pergunta } from './perguntas';

/** Os três níveis de controlo. Escolhe-se em cada automação; começamos sempre pelo primeiro.
    «texto» é a linha que está sempre à vista; «detalhe» é a explicação que aparece por baixo quando se escolhe o nível. */
export interface Nivel { nome: string; texto: string; detalhe: string; inicio?: boolean }
export const NIVEIS: Nivel[] = [
  {
    nome: 'Aprovas tudo',
    texto: 'Nada sai sem o teu sim. É assim que começamos.',
    detalhe:
      'A IA prepara tudo e deixa à tua espera: a resposta fica em rascunho no teu email, as linhas novas ficam por confirmar. Abres, alteras o que quiseres e és tu que dás o sim. Começamos sempre aqui, para veres como a IA trabalha antes de lhe dares mais espaço.',
    inicio: true,
  },
  {
    nome: 'Aprovas o que importa',
    texto: 'O que é de rotina segue sozinho. O que tem valores, reclamações ou dúvidas espera por ti.',
    detalhe:
      'Dizes-nos o que é rotina no teu negócio, e isso passa a seguir sozinho: a resposta a uma boa avaliação, uma marcação na agenda. O que mexe com valores, uma reclamação ou um caso em que a IA tem dúvidas continua à espera do teu sim.',
  },
  {
    nome: 'A IA trata de tudo e avisa-te',
    texto: 'Faz tudo sozinha e manda-te um resumo.',
    detalhe:
      'Para as tarefas em que já confias no resultado. A IA faz o trabalho do princípio ao fim e manda-te um resumo, para saberes sempre o que saiu em teu nome. Há coisas que continuam a esperar por ti, como a resposta a uma avaliação negativa. E voltas a aprovar tudo quando quiseres.',
  },
];

/** O exemplo ao lado dos níveis: três coisas do dia a dia e a partir de que nível (1, 2 ou 3) cada uma segue
    sozinha. São casos dos exemplos desta página (avaliações, assistente, pedidos de orçamento). */
export const NIVEIS_EXEMPLO: { tarefa: string; sozinhaNoNivel: 2 | 3 }[] = [
  { tarefa: 'Resposta a uma avaliação de 5 estrelas', sozinhaNoNivel: 2 },
  { tarefa: 'Marcação na tua agenda', sozinhaNoNivel: 2 },
  { tarefa: 'Resposta a um pedido com valores', sozinhaNoNivel: 3 },
];

export interface Exemplo {
  /** Âncora do bloco (#exemplo-…) e número do desenho (components/ExemploDesenho.astro). */
  id: string;
  /** O mesmo título da página inicial. */
  titulo: string;
  /** Já não aparece na página (saiu de baixo do título em 13/12/2026); fica aqui para o caso de voltar. */
  problema: string;
  /** Como funciona: o que entra → o que a IA faz → o que tu aprovas (ou segue sozinho) → o que sai. */
  passos: { entra: string; ia: string; tu: string; sai: string };
  /** O que fica de fora, de propósito. */
  fora: string[];
  /** Só no exemplo já construído: a frase de prova e o estudo (com fonte e contexto). */
  prova?: string;
  estudo?: string;
  /** O id do pacote em que se encaixa (PACOTES_AUTOMACOES). */
  pacote: string;
}

export const EXEMPLOS: Exemplo[] = [
  {
    id: 'pedidos',
    titulo: 'Pedidos de orçamento respondidos na hora, mesmo fora de horas',
    problema: 'Quem pede um orçamento raramente diz tudo o que precisas para responder, e a resposta fica para quando houver tempo.',
    passos: {
      entra: 'O pedido chega pelo formulário do teu site.',
      ia: 'Em menos de um minuto, prepara a resposta com as perguntas que faltam. Se nos deres a tua tabela de serviços e valores, junta também uma proposta.',
      tu: 'A resposta fica como rascunho no teu email: abres no telemóvel, alteras o que quiseres e envias. Ou segue sozinha, se for esse o nível que escolheste.',
      sai: 'A resposta chega ao cliente em teu nome. O que ele responder vai para o teu email.',
    },
    fora: [
      'Não dá valores, prazos nem disponibilidade que não lhe tenhas dado.',
      'Não confirma serviços que não fazes.',
      'O que não é um pedido (fornecedores, candidaturas, reclamações) chega-te assinalado, sem resposta preparada.',
    ],
    prova: 'Construímos e testámos esta automação com os pedidos de diagnóstico da própria KOOKA.',
    estudo:
      'Num estudo de 2011 com 2.241 empresas dos EUA (Harvard Business Review), as empresas que respondiam na primeira hora tinham quase 7 vezes mais hipóteses de chegar à conversa com o cliente.',
    pacote: 'automacao-varios-passos',
  },
  {
    id: 'pdf-excel',
    titulo: 'Dados em PDF passados para o Excel, sem ninguém os escrever à mão',
    problema: 'Recebes faturas ou encomendas em PDF e passas os valores à mão para o Excel, linha a linha.',
    passos: {
      entra: 'Chega uma fatura ou uma encomenda em PDF ao teu email.',
      ia: 'Lê o PDF e preenche a tua folha, uma linha por documento.',
      tu: 'Confirmas as linhas novas antes de entrarem nas tuas contas. Ou entram sozinhas, e recebes um resumo.',
      sai: 'A folha fica atualizada, e as tuas fórmulas fazem as contas.',
    },
    fora: [
      'Não mexe nas tuas fórmulas nem nas linhas que já lá estão.',
      'Quando não consegue ler um valor, não adivinha: deixa a linha assinalada para veres.',
      'A folha tem de estar no OneDrive ou no Google Sheets, não só no teu computador.',
    ],
    pacote: 'automacao-simples',
  },
  {
    id: 'avaliacoes',
    titulo: 'Mais avaliações no Google, sem teres de pedir',
    problema: 'Os clientes ficam satisfeitos, mas poucos se lembram de deixar uma avaliação, e pedir uma a uma dá trabalho.',
    passos: {
      entra: 'Marcas o serviço como concluído, ou acaba a marcação na tua agenda.',
      ia: 'Envia ao cliente uma mensagem a pedir a avaliação. Quando a avaliação chega, escreve a resposta no teu tom.',
      tu: 'Aprovas a resposta, tal como está ou com alterações. Ou é publicada sozinha, se for esse o nível que escolheste.',
      sai: 'A resposta fica publicada no teu perfil do Google.',
    },
    fora: [
      'Não responde sozinha a uma avaliação negativa: essa espera sempre por ti.',
      'Não escreve avaliações, nem as pede a quem não foi teu cliente.',
      'Não pede avaliações só a quem ficou satisfeito: o Google não permite.',
    ],
    pacote: 'automacao-simples',
  },
  {
    id: 'assistente',
    titulo: 'Um assistente que conhece o teu negócio',
    problema: 'As mesmas perguntas chegam a qualquer hora, e quem fica sem resposta marca noutro lado.',
    passos: {
      entra: 'Um cliente faz uma pergunta no WhatsApp ou no chat do teu site, a qualquer hora.',
      ia: 'Responde com os teus serviços, valores e disponibilidade, e propõe logo um horário.',
      tu: 'Vês as conversas e as marcações. Se preferires, cada marcação espera pelo teu sim.',
      sai: 'A marcação fica na tua agenda, e o cliente recebe a confirmação.',
    },
    fora: [
      'Não dá valores nem prazos que não lhe tenhas dado.',
      'Quando não sabe, passa-te a conversa.',
    ],
    pacote: 'automacao-a-medida',
  },
];

export interface PacoteAutomacao {
  /** Único entre os dois serviços: é o que vai no endereço do pedido de proposta (/proposta/?pacote=<id>). */
  id: string;
  nome: string;
  /** Montagem: investimento mínimo, em euros, pago uma vez. */
  montagem: number;
  /** Mensalidade mínima, em euros por mês. */
  mes: number;
  /** O pacote principal: fica em destaque. */
  destaque?: boolean;
  /** Linha por cima do cartão em destaque (texto, não etiqueta). */
  etiqueta?: string;
  /** Para quem é, numa frase, e os exemplos. */
  quem: string;
  exemplos: string;
  /** Por onde começa. */
  comeca: string;
  inclui: string[];
}

/** Igual nos três pacotes: o que a mensalidade inclui. */
export const NA_MENSALIDADE = 'Na mensalidade: alojamento, custos da IA, email, acompanhamento e correções';

export const PACOTES_AUTOMACOES: PacoteAutomacao[] = [
  {
    id: 'automacao-simples',
    nome: 'Automação simples',
    montagem: 200,
    mes: 29,
    quem: 'Uma tarefa, numa ferramenta que já usas.',
    exemplos: 'Por exemplo: pedir e responder a avaliações no Google, ou passar dados de PDF para o Excel.',
    comeca: 'Diagnóstico gratuito',
    inclui: [
      'Uma automação, ligada a uma ferramenta que já usas',
      'Os textos no teu tom, aprovados por ti',
      'Testes com exemplos antes de pôr a funcionar',
      'O nível de controlo que escolheres',
      NA_MENSALIDADE,
    ],
  },
  {
    id: 'automacao-varios-passos',
    nome: 'Automação com vários passos',
    montagem: 400,
    mes: 49,
    destaque: true,
    etiqueta: 'Com um exemplo já testado',
    quem: 'Liga várias ferramentas, com a tua aprovação onde quiseres.',
    exemplos: 'Por exemplo: pedidos de orçamento respondidos na hora.',
    comeca: 'Diagnóstico gratuito',
    inclui: [
      'Várias ferramentas ligadas entre si',
      'A tua aprovação nos passos que escolheres',
      'Os textos no teu tom, aprovados por ti',
      'Testes com exemplos antes de pôr a funcionar',
      NA_MENSALIDADE,
    ],
  },
  {
    id: 'automacao-a-medida',
    nome: 'Sistema à medida',
    montagem: 800,
    mes: 99,
    quem: 'Várias automações juntas, um assistente que conhece o teu negócio e faz marcações, ou software interno.',
    exemplos: 'Por exemplo: um assistente que responde aos teus clientes e marca na tua agenda.',
    comeca: 'Levantamento',
    inclui: [
      'Um levantamento de como trabalhas hoje',
      'Várias automações a trabalhar juntas',
      'A tua aprovação nos passos que escolheres',
      'Testes com exemplos antes de pôr a funcionar',
      NA_MENSALIDADE,
    ],
  },
];

/** Como começamos: o passo e, por baixo, uma frase a explicá-lo. */
export interface PassoAutomacao { passo: string; texto: string }
export const PASSOS_AUTOMACOES: PassoAutomacao[] = [
  { passo: 'Pedes o diagnóstico gratuito', texto: 'Um formulário curto. A resposta chega ao teu email em 2 dias úteis, no máximo.' },
  { passo: 'Mapeamos o processo contigo', texto: 'Vemos como fazes a tarefa hoje, passo a passo, e onde a IA ajuda.' },
  { passo: 'Montamos e testamos', texto: 'Antes de a pôr a funcionar, testamos a automação com exemplos como os teus.' },
  { passo: 'Escolhes o nível de controlo', texto: 'Decides o que passa por ti e aprovas os textos, para saírem no teu tom.' },
  { passo: 'Pomos a funcionar', texto: 'A automação começa a trabalhar no teu negócio.' },
  { passo: 'Acompanhamos todos os meses', texto: 'Vemos como corre, corrigimos e afinamos. Está incluído na mensalidade.' },
];

export const PERGUNTAS_AUTOMACOES: Pergunta[] = [
  {
    pergunta: 'A IA responde sozinha aos meus clientes?',
    resposta:
      'Só se quiseres. Começamos com tudo a passar por ti: nada sai sem o teu sim. Depois, escolhes o que passa a seguir sozinho e mudas quando quiseres.',
  },
  {
    pergunta: 'O que acontece aos dados dos meus clientes?',
    resposta:
      'Servem só para a tarefa da automação e ficam guardados 12 meses. O que é tratado, por quem e durante quanto tempo fica descrito na proposta.',
  },
  {
    pergunta: 'Preciso de ter um website feito por vocês?',
    resposta:
      'Não. Ligamos a automação às ferramentas que já usas. Se ainda não tens site, o pacote Website que capta clientes já inclui a automação de pedidos.',
    ligacao: { texto: 'Website que capta clientes', href: '/websites/#pacotes' },
  },
  {
    pergunta: 'E se a IA se enganar?',
    resposta:
      'No início, vês tudo antes de sair: corriges e envias. E nós corrigimos a automação para o erro não se repetir. Está incluído na mensalidade.',
  },
  {
    pergunta: 'Quanto tempo demora a montar?',
    resposta:
      'Depende do processo: uma tarefa simples monta-se mais depressa do que um sistema com várias ferramentas. O prazo fica escrito na proposta.',
  },
];

// O que muda de negócio para negócio. Na instalação num cliente, só um ficheiro como este
// (e as variáveis do Worker) precisam de ser preenchidos.
//
// "Atelier Exemplo" é inventado: serve para a demonstração e para os testes.

export interface Atelier {
  /** Nome que aparece nos emails e na página de revisão. */
  nome: string;
  /** O que é o negócio, dito à IA ("um atelier de arquitetura em Portugal"). */
  descricao: string;
  /** Quem lê e aprova o rascunho ("o arquiteto", "a receção"). */
  quemAprova: string;
  /** Assinatura da resposta ao cliente (linhas separadas por \n). */
  assinatura: string;
  /** A mesma assinatura quando a resposta vai em inglês, se for diferente ("and" em vez de "e"). */
  assinaturaEn?: string;
  /** O que o negócio faz ou oferece. A IA só confirma o que estiver aqui: convém ser explícito. */
  faz: string[];
  /** O que a IA pode explicar se perguntarem (como se trabalha, horários), sem valores nem prazos. */
  processo: string;
  /** O que é um pedido para este negócio ("um pedido de projeto ou de orçamento"). */
  pedidoE: string;
  /** Exemplos do que não é um pedido: chega ao dono marcado como tal, sem rascunho. */
  naoEPedido: string;
  /** Os três campos que a IA tira do pedido para o cabeçalho do aviso. O primeiro vai para o assunto. */
  campos: [string, string, string];
  /** O que é preciso saber antes de responder a sério. Pergunta-se só o que faltar. */
  obrigatorias: string[];
  /** Usadas quando as obrigatórias já vêm no pedido e sobram perguntas. */
  seSobrar: string[];
  /** Regras só deste negócio: quem fala, línguas, o que nunca se diz. */
  regras: string[];
  /** Frase fixa com que a resposta propõe o passo seguinte (a IA não inventa horários). */
  passoSeguinte: string;
  /** Assunto do email que o cliente recebe. */
  assuntoResposta: string;
  /** Um pedido e a resposta que o negócio daria: é a referência de tom e de tamanho. */
  exemplo: { pedido: string; resposta: string };
  /**
   * Só nas demonstrações com o nome de um negócio verdadeiro: aviso que vai no topo de cada
   * email ao cliente e na página de revisão, para ninguém o tomar por uma mensagem do negócio.
   */
  demonstracao?: string;
}

export const ATELIER: Atelier = {
  nome: 'Atelier Exemplo',
  descricao: 'um atelier de arquitetura em Portugal',
  quemAprova: 'o arquiteto',
  assinatura: 'Ana Ferreira\nAtelier Exemplo',
  faz: [
    'Habitação: construção nova, remodelação e ampliação',
    'Espaços comerciais (lojas, restauração e escritórios), incluindo o licenciamento na câmara',
  ],
  processo:
    'Começamos por uma conversa e uma visita ao local. Segue-se o estudo prévio, em que mostramos a proposta e a ajustamos convosco, e só depois o projeto para entregar na câmara e o projeto de execução para a obra.',
  pedidoE: 'um pedido de projeto ou de orçamento',
  naoEPedido: 'um fornecedor, uma candidatura, publicidade',
  campos: ['Tipo de obra', 'Localização', 'Terreno ou imóvel'],
  obrigatorias: [
    'Tipo de obra: construção nova, remodelação ou ampliação; habitação ou comercial',
    'Localização: concelho e freguesia',
    'Se já há terreno ou imóvel',
  ],
  seSobrar: [
    'Área aproximada e programa (quartos, pisos)',
    'Quando gostariam de começar a obra',
  ],
  regras: [
    'Quem escreve é a pessoa da assinatura: faz a concordância com o nome dela (por exemplo "Obrigada" se for uma mulher).',
    'Se o pedido vier noutra língua, responde em inglês: traduz também a frase do passo seguinte e a despedida, e mantém a assinatura.',
    'Se a pessoa perguntou o preço, explica com honestidade porque ainda não se pode dar um número; nunca dês valores nem prazos.',
    'Nunca perguntes o orçamento nem peças documentos.',
    'Não dês pareceres técnicos nem legais (estrutura, regras da câmara, prazos de licenciamento). Podes dizer que é um ponto a ver na conversa.',
  ],
  passoSeguinte:
    'Se preferir, falamos 20 minutos por telefone: diga-me o dia e a hora que lhe dão mais jeito e para que número ligo.',
  assuntoResposta: 'O seu pedido ao Atelier Exemplo',
  exemplo: {
    pedido:
      'Boa noite. Eu e a minha mulher comprámos um terreno perto de Leiria e queríamos construir uma moradia. Quanto custa um projeto convosco? Obrigado, Rui Martins',
    resposta: [
      'Boa noite, Rui,',
      'Obrigada pelo contacto, e parabéns pelo terreno.',
      'O valor de um projeto depende sobretudo da área da casa e do que o terreno permite construir, por isso prefiro não lhe dar um número às cegas. Com três respostas consigo dizer-lhe um intervalo realista:',
      '1. Em que freguesia fica o terreno, e que área tem?\n2. Que casa imaginam: quantos quartos, um piso ou dois?\n3. Quando gostariam de começar a obra?',
      'Se preferir, falamos 20 minutos por telefone: diga-me o dia e a hora que lhe dão mais jeito e para que número ligo.',
      'Com os melhores cumprimentos,\nAna Ferreira\nAtelier Exemplo',
    ].join('\n\n'),
  },
};

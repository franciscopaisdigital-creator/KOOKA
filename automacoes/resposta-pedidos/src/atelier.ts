// O que muda de atelier para atelier. Na instalação num cliente, só este ficheiro
// (e as variáveis do Worker) precisam de ser preenchidos.
//
// "Atelier Exemplo" é inventado: serve para a demonstração e para os testes.

export interface Atelier {
  /** Nome que aparece nos emails e na página de revisão. */
  nome: string;
  /** Assinatura da resposta ao cliente (linhas separadas por \n). */
  assinatura: string;
  /** Os tipos de trabalho que o atelier faz. A IA só confirma o que estiver aqui: convém ser explícito. */
  faz: string[];
  /** Como o atelier trabalha, em duas ou três frases, sem valores nem prazos. A IA usa-as quando perguntam pelo processo. */
  processo: string;
  /** O que o atelier precisa de saber antes de responder a sério. Pergunta-se só o que faltar. */
  obrigatorias: string[];
  /** Usadas quando as obrigatórias já vêm no pedido e sobram perguntas. O orçamento nunca entra. */
  seSobrar: string[];
  /** Frase fixa com que a resposta propõe o passo seguinte (a IA não inventa horários). */
  passoSeguinte: string;
  /** Um pedido e a resposta que o atelier daria: é a referência de tom e de tamanho. */
  exemplo: { pedido: string; resposta: string };
}

export const ATELIER: Atelier = {
  nome: 'Atelier Exemplo',
  assinatura: 'Ana Ferreira\nAtelier Exemplo',
  faz: [
    'Habitação: construção nova, remodelação e ampliação',
    'Espaços comerciais (lojas, restauração e escritórios), incluindo o licenciamento na câmara',
  ],
  processo:
    'Começamos por uma conversa e uma visita ao local. Segue-se o estudo prévio, em que mostramos a proposta e a ajustamos convosco, e só depois o projeto para entregar na câmara e o projeto de execução para a obra.',
  obrigatorias: [
    'Tipo de obra: construção nova, remodelação ou ampliação; habitação ou comercial',
    'Localização: concelho e freguesia',
    'Se já há terreno ou imóvel',
  ],
  seSobrar: [
    'Área aproximada e programa (quartos, pisos)',
    'Quando gostariam de começar a obra',
  ],
  passoSeguinte:
    'Se preferir, falamos 20 minutos por telefone: diga-me o dia e a hora que lhe dão mais jeito e para que número ligo.',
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

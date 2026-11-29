// Perguntas frequentes. A primeira abre por omissão.
// TODO: o texto entre parênteses retos ainda está por confirmar (preço «a partir de», prazo, alojamento, edição).

export interface Pergunta {
  pergunta: string;
  resposta: string;
}

export const perguntas: Pergunta[] = [
  {
    pergunta: 'Quanto custa um website?',
    resposta:
      'Depende do que o teu negócio precisa, por isso não temos tabela de preços. Começamos pelo diagnóstico gratuito e só depois enviamos uma proposta com o preço fechado. [OPCIONAL: «a partir de X €»]',
  },
  {
    pergunta: 'Quanto tempo demora?',
    resposta:
      'Semanas, não meses. Um website completo fica pronto em [X a Y SEMANAS] depois de aprovares a proposta, e o prazo fica escrito nela.',
  },
  {
    pergunta: 'Quem trata do alojamento?',
    resposta:
      'Nós. O alojamento faz parte do acompanhamento mensal, e no lançamento tratamos também do domínio e do email. [CONFIRMAR O QUE ESTÁ INCLUÍDO]',
  },
  {
    pergunta: 'Posso editar o site depois?',
    resposta:
      'As alterações do dia a dia fazemos nós, dentro do acompanhamento mensal: pedes e fica feito. O site e o código são teus. [CONFIRMAR COMO O CLIENTE EDITA]',
  },
  {
    pergunta: 'E se eu já tiver um site?',
    resposta:
      'Melhor ainda: o diagnóstico começa por aí. Vemos o que vale a pena manter, o que falta e se compensa melhorar o que tens ou fazer de novo.',
  },
];

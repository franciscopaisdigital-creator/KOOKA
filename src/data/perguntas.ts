// As perguntas frequentes, num só sítio: a secção (components/Perguntas.astro) e os dados estruturados
// FAQPage (data/schema.ts) saem desta lista, por isso o Google lê sempre o mesmo texto que está à vista.
// Texto simples, sem HTML. Quem mudar uma frase tem de acrescentar a tradução a scripts/traducoes.json.

export interface Pergunta {
  pergunta: string;
  resposta: string;
}

export const PERGUNTAS: Pergunta[] = [
  {
    pergunta: 'Quanto custa um website?',
    resposta:
      'Depende do que o teu negócio precisa, por isso não temos tabela de preços. Para teres uma ordem de grandeza: um website completo começa nos 1.000 € e o acompanhamento mensal (alojamento e manutenção) nos 60 € por mês. O diagnóstico já te diz quanto costuma custar o que recomendamos. O preço fechado vem na proposta, depois de uma conversa curta.',
  },
  {
    pergunta: 'Quanto custa manter um site?',
    resposta:
      'O acompanhamento mensal começa nos 60 € por mês e inclui o alojamento e a manutenção do site. O valor certo depende do que o teu site tem e do que queres que façamos todos os meses, e fica escrito na proposta.',
  },
  {
    pergunta: 'Quanto tempo demora?',
    resposta:
      'Depende do âmbito do projeto. Um website fica pronto em semanas, não em meses. Se o projeto for além do website, com automações ou software à medida, o prazo depende do que for preciso. Em qualquer caso, fica escrito na proposta.',
  },
  {
    pergunta: 'Quando começo a aparecer no Google?',
    resposta:
      'O site vai para o ar preparado para ser encontrado: rápido, bem estruturado e com o perfil no Google tratado. Subir nas pesquisas e começar a ser recomendado nas respostas da IA já leva mais tempo, normalmente alguns meses de trabalho contínuo. Desconfia de quem te promete o primeiro lugar no Google em poucas semanas. No diagnóstico, dizemos-te o que é realista para o teu caso.',
  },
  {
    pergunta: 'E se eu não gostar do resultado?',
    resposta:
      'Não chegas ao fim sem ver. Mostramos-te logo a versão que achamos melhor para o teu negócio, e tens duas rondas de revisão incluídas: dás-nos todas as notas de uma vez e nós ajustamos. Quase sempre chega. Se precisares de mais, podes pedir rondas extra, pagas à parte.',
  },
  {
    pergunta: 'O site fica mesmo meu? E se eu quiser sair?',
    resposta:
      'Fica. O site e o código são teus. Se preferires tratar dele sozinho, podemos preparar-te uma área simples para editares os textos e as imagens, sem mexer em código. Tem um custo inicial maior, e a manutenção passa a ficar a teu cargo.',
  },
  {
    pergunta: 'Posso fazer isto eu, com IA ou um construtor de sites?',
    resposta:
      'Podes. Hoje qualquer pessoa faz um site. Um site que traz clientes é outra coisa: precisa de ser bem desenhado, de ter texto bem pensado, de aparecer no Google e nas respostas da IA, e de alguém que cuide dele todos os meses. O teu tempo vale mais no teu negócio.',
  },
  {
    pergunta: 'Quem trata do alojamento?',
    resposta:
      'Nós. O alojamento faz parte do acompanhamento mensal, e no lançamento tratamos também do domínio e do email.',
  },
  {
    pergunta: 'Posso editar o site depois?',
    resposta:
      'Como preferires. Podemos tratar nós de todas as alterações, dentro do acompanhamento mensal: pedes e fica feito. Ou preparamos o site para que possas mudar os conteúdos tu mesmo.',
  },
  {
    pergunta: 'E se eu já tiver um site?',
    resposta:
      'Melhor ainda: o diagnóstico começa por aí. Vemos o que vale a pena manter, o que falta e se compensa melhorar o que tens ou fazer de novo.',
  },
];

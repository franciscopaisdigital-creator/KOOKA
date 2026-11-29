// Passos do processo. `icone` é o conteúdo de um <svg viewBox="0 0 30 30">.

export interface Passo {
  titulo: string;
  resumo: string;
  detalhe: string;
  icone: string;
}

export const passos: Passo[] = [
  {
    titulo: 'Pedido de diagnóstico',
    resumo: 'Contas-nos o que tens e o que queres.',
    detalhe:
      'Preenches um formulário curto: o teu negócio, o website que já tens (se tiveres) e o que gostavas de melhorar. É gratuito e sem compromisso.',
    icone:
      '<rect x="6" y="5" width="18" height="22" rx="3"></rect><path d="M11 5V3.5h8V5M10.5 12h9M10.5 16.5h9M10.5 21h5"></path>',
  },
  {
    titulo: 'Análise e chamada',
    resumo: 'Mostramos-te o que encontrámos.',
    detalhe:
      'Analisamos o teu website, o Google Business e a forma como apareces nas pesquisas. Depois marcamos uma chamada para te mostrar o que está bem, o que falta e por onde começar.',
    icone:
      '<circle cx="13" cy="13" r="8"></circle><path d="M19 19l7 7M10 13.5l2.2 2.2L16.5 11"></path>',
  },
  {
    titulo: 'Proposta',
    resumo: 'Um plano à medida, com preço fechado.',
    detalhe:
      'Recebes uma proposta à medida: o que fazemos, quanto custa e quando fica pronto. O preço é fechado, sem horas a somar no fim.',
    icone:
      '<path d="M8 3.5h10l5 5V26a1 1 0 01-1 1H8a1 1 0 01-1-1V4.5a1 1 0 011-1z"></path><path d="M18 3.5V9h5M11 15h8M11 19.5h8M11 24h4"></path>',
  },
  {
    titulo: 'Design, copy e código',
    resumo: 'Fazemos tudo, contigo a acompanhar.',
    detalhe:
      'Definimos os conteúdos, desenhamos, escrevemos e programamos. Vais vendo o site a nascer e dizes o que pensas em cada fase.',
    icone:
      '<path d="M15 4l11 5.5L15 15 4 9.5z"></path><path d="M4 15l11 5.5L26 15M4 20.5L15 26l11-5.5"></path>',
  },
  {
    titulo: 'Lançamento',
    resumo: 'No ar, com tudo a funcionar.',
    detalhe:
      'Testamos tudo antes de publicar e tratamos do domínio, do email, do Google Business e do analytics. Depois do lançamento, continuamos por perto.',
    icone:
      '<circle cx="15" cy="15" r="11"></circle><path d="M4 15h22M15 4c4 3.6 4 18.4 0 22M15 4c-4 3.6-4 18.4 0 22"></path>',
  },
];

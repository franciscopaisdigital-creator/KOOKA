// Todos os pacotes que se podem pedir em /proposta/ (o pedido de proposta), dos três serviços, numa só lista.
// Os nomes e os valores vêm de data/websites.ts, data/automacoes.ts e data/software.ts: aqui não se repete nada.
// Usam esta lista: o formulário em modo proposta (components/Formulario.astro), os botões «Pedir proposta»
// dos cartões e o worker (worker/diagnostico.ts), que só aceita os ids que aqui estão.
import { PACOTES, euros } from './websites';
import { PACOTES_AUTOMACOES } from './automacoes';
import { PACOTES_SOFTWARE } from './software';

export type Servico = 'websites' | 'automacoes' | 'software';

export interface PacoteProposta {
  /** O que vai no endereço: /proposta/?pacote=<id>. */
  id: string;
  servico: Servico;
  /** O nome no cartão, dentro do grupo do seu serviço. */
  nome: string;
  /** O nome fora do grupo: na linha «Pacote: …», nos emails e no Notion. */
  nomeCompleto: string;
  /** O investimento numa linha, em minúsculas: «a partir de 1.000 €», «montagem a partir de 200 € + 29 €/mês»,
      «a partir de 3.000 € + 120 €/mês» (software: investimento e plano mensal). */
  investimento: string;
  /** Onde se troca de pacote: os pacotes da página do serviço. */
  trocar: string;
  destaque: boolean;
}

export const GRUPOS_DE_PACOTES: { servico: Servico; nome: string }[] = [
  { servico: 'websites', nome: 'Websites' },
  { servico: 'automacoes', nome: 'Automações com IA' },
  { servico: 'software', nome: 'Software à medida' },
];

export const PACOTES_PROPOSTA: PacoteProposta[] = [
  ...PACOTES.map((p): PacoteProposta => ({
    id: p.id,
    servico: 'websites',
    nome: p.nome,
    nomeCompleto: p.nomeCompleto ?? p.nome,
    investimento: p.valor ? `a partir de ${euros(p.valor)}` : 'orçamentado',
    trocar: '/websites/#pacotes',
    destaque: !!p.destaque,
  })),
  ...PACOTES_AUTOMACOES.map((p): PacoteProposta => ({
    id: p.id,
    servico: 'automacoes',
    nome: p.nome,
    nomeCompleto: p.nome,
    investimento: `montagem a partir de ${euros(p.montagem)} + ${euros(p.mes)}/mês`,
    trocar: '/automacoes/#pacotes',
    destaque: !!p.destaque,
  })),
  ...PACOTES_SOFTWARE.map((p): PacoteProposta => ({
    id: p.id,
    servico: 'software',
    nome: p.nome,
    nomeCompleto: p.nomeCompleto ?? p.nome,
    investimento: p.valor ? `a partir de ${euros(p.valor)} + ${euros(p.mes!)}/mês` : 'orçamentado',
    trocar: '/software-a-medida/#pacotes',
    destaque: !!p.destaque,
  })),
];

/** O endereço do pedido de proposta de um pacote. */
export const hrefProposta = (id: string) => `/proposta/?pacote=${id}`;

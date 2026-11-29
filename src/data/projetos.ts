// Projetos em destaque na home (só três, sem "Ver mais").
// Cores: `topo` e `base` são as duas versões da cor da marca usadas no gradiente do painel;
// `suave` é a cor do texto secundário e `botao` a do texto do botão "Ver site".
// Capturas: 800px de largura (tiradas a 28/11/2026). TODO: refazer em maior resolução.
import type { ImageMetadata } from 'astro';
import abodom from '../assets/projeto-abodom.jpg';
import intercredito from '../assets/projeto-intercredito.jpg';
import keybusiness from '../assets/projeto-keybusiness.jpg';

export interface Projeto {
  nome: string;
  setor: string;
  descricao: string;
  servicos: string;
  url: string;
  dominio: string;
  captura: ImageMetadata;
  cores: { topo: string; base: string; suave: string; botao: string };
  parceria?: { nome: string; url: string };
}

const colorao = { nome: 'Colorao Digital', url: 'https://colorao.net/' };

export const projetos: Projeto[] = [
  {
    nome: 'Abodom',
    setor: 'Fertilizantes · República Dominicana',
    descricao:
      'Um site com várias páginas para uma grande empresa agrícola, onde se encontram produtos, culturas e serviços sem complicação.',
    servicos: 'Design · Desenvolvimento · Estrutura de conteúdos',
    url: 'https://www.abodom.info/', // TODO: confirmar o endereço
    dominio: 'abodom.info',
    captura: abodom,
    cores: { topo: '#8DB51C', base: '#0F3D22', suave: '#D9E8DD', botao: '#0F3D22' },
    parceria: colorao,
  },
  {
    nome: 'InterCredito',
    setor: 'Financiamento · República Dominicana',
    descricao: 'Um site que explica o crédito em três passos simples e leva o cliente até ao pedido.',
    servicos: 'Design · Desenvolvimento · Bilingue',
    url: 'https://www.intercredito.com.do/', // TODO: confirmar o endereço
    dominio: 'intercredito.com.do',
    captura: intercredito,
    cores: { topo: '#1AB6E6', base: '#0A2A8F', suave: '#D6E0FA', botao: '#0A2A8F' },
    parceria: colorao,
  },
  {
    nome: 'Keybusiness',
    setor: 'Audiovisuais para eventos · Portugal',
    descricao:
      'Um site que apresenta serviços e equipamento a quem organiza eventos, com a confiança de clientes como a TAP e o ACP.',
    servicos: 'Design · Desenvolvimento · Bilingue',
    url: 'https://www.keybusiness.pt/',
    dominio: 'keybusiness.pt',
    captura: keybusiness,
    cores: { topo: '#EC7A30', base: '#9E3809', suave: '#FCE3D4', botao: '#A63C0B' },
  },
];

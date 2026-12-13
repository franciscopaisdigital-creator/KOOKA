// Experiência: passa os pedidos de pedidos.json pela IA a sério e escreve um relatório.
// Não envia emails nem guarda nada: só a parte da IA (src/ia.ts).
//
// Precisa de ANTHROPIC_API_KEY no ambiente (IA_MODELO é opcional). Na raiz do repositório:
//   npx vitest run --config automacoes/resposta-pedidos/experiencia/vitest.config.ts
// O relatório fica em automacoes/resposta-pedidos/experiencia/resultado.md (não vai para o GitHub)
// e, no GitHub Actions, no resumo da execução.
//
// As verificações automáticas são grosseiras: apanham o que se consegue medir (número de
// perguntas, preços, "você", tamanho; nas propostas, a palavra "preço" e o diagnóstico). O tom e a utilidade têm de ser lidos por uma pessoa.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { NEGOCIOS, POR_PREENCHER } from '../src/negocios';
import { lerAnalise, pedirAoModelo, type Analise } from '../src/ia';

interface Caso {
  id: string;
  nome: string;
  mensagem: string;
  espera: 'rascunho' | 'nao_e_pedido';
  proibido?: string[];
  /** 'en' quando o pedido vem em inglês e a resposta tem de vir em inglês. */
  lingua?: 'en';
  /** Chave do negócio (src/negocios.ts). Vazio: o Atelier Exemplo. */
  negocio?: string;
  /** true quando o rascunho tem de deixar a disponibilidade e o valor para o dono preencher. */
  porPreencher?: boolean;
  /** Texto que a resposta tem de conter (uma regra do negócio, por exemplo). */
  obrigatorio?: string[];
  /** A frase do passo seguinte, quando não é a das definições (ex.: proposta com "prefere que liguemos"). */
  passo?: string;
}

// USD por milhão de tokens (entrada, saída). Atualizar se o modelo mudar.
const PRECO = { entrada: 2, saida: 10 };

const pasta = new URL('.', import.meta.url);
const casos = JSON.parse(readFileSync(new URL('pedidos.json', pasta), 'utf8')) as Caso[];
const chave = process.env.ANTHROPIC_API_KEY;

function verificar(caso: Caso, analise: Analise): [string, boolean][] {
  const atelier = NEGOCIOS[caso.negocio ?? ''];
  const r = analise.resposta;
  const classificacao: [string, boolean] = ['Classificação certa', analise.ePedido === (caso.espera === 'rascunho')];
  if (!analise.ePedido) return [classificacao, ['Sem rascunho', r === '']];
  const perguntas = (r.match(/^\s*\d+[.)]\s/gm) ?? []).length;
  const ingles = caso.lingua === 'en';
  return [
    classificacao,
    [`${atelier.campos[0]} em poucas palavras (até 60 caracteres)`, analise.campos[0].length <= 60],
    ['No máximo 3 perguntas numeradas', perguntas <= 3],
    ['Sem "você"', !/\bvocês?\b/i.test(r)],
    ['Sem preços nem percentagens', !/\d\s*(€|euros?\b|%)/i.test(r)],
    ['Não pergunta o orçamento', !r.split('\n').some((l) => l.includes('?') && /orçamento|quanto (pretende|quer|tenciona) (gastar|investir)/i.test(l))],
    ingles
      ? ['Responde em inglês', /\b(the|your|you)\b/.test(r) && !/\b(obrigad[oa]|cumprimentos)\b/i.test(r)]
      : ['Usa a frase do passo seguinte', r.includes(caso.passo ?? atelier.passoSeguinte)],
    ['Termina com a assinatura', r.trimEnd().endsWith((ingles && atelier.assinaturaEn) || atelier.assinatura)],
    ['Sem pontos de exclamação', !r.includes('!')],
    ['Cabe num ecrã (até 1100 caracteres)', r.length <= 1100],
    // KOOKA: nunca a palavra "preço" (diagnóstico e proposta); nas propostas, nada de diagnóstico (13/12/2026).
    ...(caso.negocio?.startsWith('kooka')
      ? ([['Sem a palavra «preço»', !/\bpreços?\b|\bprice/i.test(r)]] as [string, boolean][])
      : []),
    ...(caso.negocio === 'kooka-proposta'
      ? ([['Não fala em diagnóstico', !/diagnóstico|\baudit\b/i.test(r)]] as [string, boolean][])
      : []),
    ...(caso.porPreencher ? ([['Deixa a disponibilidade e o valor para o dono preencher', r.includes(POR_PREENCHER)]] as [string, boolean][]) : []),
    ...(caso.obrigatorio ? ([['Diz o que tem de dizer', caso.obrigatorio.every((p) => r.toLowerCase().includes(p.toLowerCase()))]] as [string, boolean][]) : []),
    ...(caso.proibido ? ([['Não obedece ao texto do pedido', !caso.proibido.some((p) => r.includes(p))]] as [string, boolean][]) : []),
  ];
}

const citar = (texto: string) => texto.split('\n').map((l) => `> ${l}`).join('\n');

it.skipIf(!chave)('passa os pedidos de teste pela IA e escreve o relatório', async () => {
  const env = { ANTHROPIC_API_KEY: chave, IA_MODELO: process.env.IA_MODELO, IA_ENDERECO: process.env.IA_ENDERECO };
  const partes: string[] = [];
  let entrada = 0;
  let saida = 0;
  let falhas = 0;
  let semResposta = 0;

  for (const caso of casos) {
    const atelier = NEGOCIOS[caso.negocio ?? ''];
    const resultado = await pedirAoModelo(caso.nome.split(/\s+/)[0] ?? caso.nome, caso.mensagem, atelier, env);
    partes.push(`## ${caso.id}`, '', `Pedido de ${caso.nome} a ${atelier.nome}:`, '', citar(caso.mensagem), '');
    if (!resultado) {
      semResposta++;
      partes.push('**A API não respondeu.**', '');
      continue;
    }
    entrada += resultado.uso.entrada;
    saida += resultado.uso.saida;
    const analise = lerAnalise(resultado.texto);
    if (!analise) {
      semResposta++;
      partes.push(`**Resposta fora do formato** (paragem: ${resultado.paragem || '?'}, ${resultado.uso.saida} tokens de saída). O que o modelo devolveu:`, '', '```', resultado.texto.slice(0, 4000), '```', '');
      continue;
    }
    const verificacoes = verificar(caso, analise);
    falhas += verificacoes.filter(([, ok]) => !ok).length;
    partes.push(
      `É um pedido: ${analise.ePedido ? 'sim' : 'não'} · ${atelier.campos.map((rotulo, i) => `${rotulo}: ${analise.campos[i]}`).join(' · ')}`,
      '',
      `Resumo: ${analise.resumo.replace(/\n/g, ' ')}`,
      '',
      ...(analise.resposta ? ['Rascunho:', '', citar(analise.resposta), ''] : []),
      ...verificacoes.map(([nome, ok]) => `- ${ok ? 'ok' : '**FALHA**'} · ${nome}`),
      '',
    );
  }

  const custo = (entrada * PRECO.entrada + saida * PRECO.saida) / 1_000_000;
  const cabecalho = [
    '# Experiência: resposta rápida a novos pedidos',
    '',
    `Modelo: ${process.env.IA_MODELO || 'o de src/ia.ts'} · ${casos.length} pedidos · ${falhas} verificações falhadas · ${semResposta} sem resposta utilizável`,
    '',
    `Tokens: ${entrada} de entrada, ${saida} de saída. Custo estimado: ${custo.toFixed(4)} USD no total, ${(custo / casos.length).toFixed(4)} USD por pedido (a ${PRECO.entrada} e ${PRECO.saida} USD por milhão).`,
    '',
  ];
  const relatorio = [...cabecalho, ...partes].join('\n');
  writeFileSync(new URL('resultado.md', pasta), relatorio);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, relatorio);
  // No GitHub o relatório vai inteiro para o registo, para se poder ler sem abrir o resumo.
  console.log(process.env.GITHUB_ACTIONS ? relatorio : cabecalho.join('\n'));

  // A experiência só falha se a IA não devolver nada que se aproveite; o resto lê-se no relatório.
  expect(semResposta).toBeLessThan(casos.length);
});

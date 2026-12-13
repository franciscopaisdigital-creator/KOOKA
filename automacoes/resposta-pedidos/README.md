# Resposta rápida a novos pedidos — versão 1

Protótipo da primeira automação do serviço de IA da KOOKA, pensado para ateliers de arquitetura.
Vive nesta pasta. Desde 10/12/2026 o formulário de diagnóstico do site da KOOKA também a usa (ver "O caso interno"), mas só quando for ligada.

## O que faz

1. O visitante preenche o formulário no site do atelier.
2. O pedido é validado (com as mesmas proteções contra robôs do formulário de diagnóstico) e guardado durante 12 meses.
3. A IA lê o pedido, tira o tipo de obra, a localização e se há terreno, vê o que falta e escreve o rascunho da resposta, com 3 perguntas no máximo.
4. O arquiteto recebe um email com o resumo, o pedido, o rascunho e o botão "Rever e enviar".
5. Na página de revisão lê, corrige se quiser e carrega em "Enviar resposta". Só aí o cliente recebe o email, que sai do endereço do atelier.

Nada chega ao cliente sem uma pessoa a ver. Se a IA falhar, o arquiteto recebe o pedido na mesma, sem rascunho.

## Ficheiros

```
src/
  atelier.ts   o que muda de cliente para cliente: nome, assinatura, perguntas, resposta de exemplo
  ia.ts        as instruções da IA e a chamada à API (só vão o primeiro nome e o texto do pedido)
  pedido.ts    receber o pedido, guardar, avisar o dono, página de revisão e envio ao cliente
  index.ts     o Worker da demonstração
public/        formulário de exemplo ("Atelier Exemplo", inventado) e página de agradecimento
experiencia/   pedidos de teste e o guião que os passa pela IA a sério
```

Os testes estão em `tests/pedido.test.ts`, na raiz do repositório, com a IA, o email e o armazém simulados.

## Correr no computador

```
cd automacoes/resposta-pedidos
cp .dev.vars.example .dev.vars     # e preencher
npx wrangler dev                   # http://localhost:8787
```

Para o caso real de ponta a ponta são precisas três coisas no `.dev.vars`: `ANTHROPIC_API_KEY`, `RESEND_API_KEY` e `SEGREDO_LINKS`, mais o `DONO_EMAIL`.
Sem domínio verificado no Resend, o email só é entregue no endereço da conta do Resend: usa esse endereço como `DONO_EMAIL` e também como email do "cliente" no formulário.

Testes: `npx vitest run tests/pedido.test.ts` (na raiz).

## Demonstrações com o nome de um negócio

O mesmo Worker serve várias demonstrações. Cada uma é um conjunto de definições em `src/negocios.ts` e uma pasta em `public/` com o formulário, que envia para `/api/pedido?n=<chave>`.

- `/`: o Atelier Exemplo, inventado.
- `/paladim-alagoamar/`: reservas para o Paladim & Alagoamar Hotels, um lead verdadeiro. O que a IA sabe do hotel foi lido na página pública dele a 09/12/2026. Não há tarifas nem disponibilidade: o rascunho deixa `[a receção preenche: disponibilidade e valor]` e a resposta não sai enquanto esse texto lá estiver. A página é uma página inicial de demonstração (hero, pedido de reserva e os factos do hotel), com uma ilustração nossa em vez de fotografias; os campos do formulário (datas, pessoas, alojamento) são juntos no navegador num só texto, `mensagem`, que é o que o Worker lê.

Com um negócio verdadeiro, a página, a página de revisão e cada email ao cliente dizem que é uma demonstração da KOOKA (`demonstracao` nas definições). Os pedidos de teste são inventados e as respostas só devem seguir para endereços nossos.

## O caso interno: os pedidos de diagnóstico da KOOKA

As definições `KOOKA`, em `src/negocios.ts`, foram escritas a partir de `kooka/oferta.md` (segundo cérebro, versão de 08/12/2026): a primeira resposta não leva preços e o diagnóstico chega em até 2 dias úteis.

O formulário do site não tem texto livre. `textoDoDiagnostico`, em `worker/diagnostico.ts`, junta os campos num só texto, uma linha por campo, sem o nome, o email nem o telemóvel. Os 8 pedidos de teste `k1` a `k8` usam o mesmo formato.

O que muda no site quando a automação está ligada: depois de guardar o pedido no Notion e de enviar o aviso e a confirmação de sempre, o Worker guarda o pedido no armazém, pede o rascunho à IA e manda-o para o `NOTIFY_EMAIL`, com o botão "Rever e enviar" (`/pedido/rever`). A resposta sai em nome da KOOKA só depois de aprovada.

### Pedidos de proposta (desde 13/12/2026)

O mesmo formulário tem um segundo modo, `/proposta/`, para quem já sabe que pacote quer (`tipo=proposta`, com `pacote`). Estes pedidos não levam diagnóstico, por isso usam outras definições: `KOOKA_PROPOSTA`, também em `src/negocios.ts`, guardadas com a chave `kooka-proposta`.

- `textoDaProposta`, em `worker/diagnostico.ts`, junta os campos num só texto: pacote, serviço, negócio, website (ou "ainda não tem" e o que faz), a tarefa a automatizar (só nos pacotes de automações), "o que devemos saber" e se prefere que liguemos. Sem nome, email nem telemóvel.
- O rascunho confirma o pacote, propõe marcar a conversa de 20 minutos e faz só as perguntas que faltam para a proposta (línguas e materiais nos websites; programas e frequência nas automações). Terceira pessoa, nunca "preço" (diz "investimento" ou "valor"), nenhum valor nem prazo de entrega.
- Quem pediu que liguemos recebe outra frase no fim (`PASSO_SEGUINTE_PROPOSTA_LIGAR`).
- O assunto da resposta é "O seu pedido de proposta · KOOKA".
- Nível de controlo: o mesmo, tudo por aprovação. Nada sai sem o Francisco ou o Diogo carregarem em "Enviar resposta".
- Os pedidos de diagnóstico não mudam.

Os pedidos de teste `p1` a `p8` usam o mesmo formato; nas propostas, a experiência verifica também que não aparece a palavra "preço" nem o diagnóstico.

Este ramo junta o do formulário de proposta (`site/pagina-websites`): esse tem de chegar ao `main` antes deste, ou com ele.

### Ligar

Está desligada por omissão. Para ligar, no Worker `kooka`:

```
npx wrangler secret put ANTHROPIC_API_KEY     # na raiz do repositório
npx wrangler secret put SEGREDO_LINKS         # um texto comprido e aleatório
```

O armazém (`PEDIDOS`) é criado no primeiro deploy depois de este ramo chegar ao `main`. Sem um dos dois segredos, o formulário funciona como antes e `/pedido/rever` não existe.

Antes de ligar: a página de privacidade do site tem de dizer que o texto do pedido passa por um assistente de IA (Anthropic) e fica guardado 12 meses.

## Publicar a demonstração num endereço de teste

```
cd automacoes/resposta-pedidos
npx wrangler deploy                   # cria o armazém (KV) na primeira vez e mostra o endereço workers.dev
npx wrangler secret bulk .dev.vars    # envia as variáveis do .dev.vars como segredos do Worker
```

Depois, para o Turnstile: criar um widget no painel da Cloudflare com o endereço workers.dev como hostname e guardar as duas chaves com `npx wrangler secret put TURNSTILE_SITEKEY` e `npx wrangler secret put TURNSTILE_SECRET`. O widget só aparece no formulário quando as duas existem.

É um Worker à parte (`kooka-pedidos-demo`): não toca no Worker do site da KOOKA.

## Experimentar a IA com pedidos de teste

`experiencia/pedidos.json` tem 35 pedidos inventados: 13 para o atelier, 6 para o hotel, 8 pedidos de diagnóstico e 8 pedidos de proposta para a KOOKA. Os do atelier: completos, vagos, só "quanto custa?", uma remodelação, um comercial, um em inglês, um fornecedor, uma candidatura, um com erros de escrita, um muito completo, uma tentativa de enganar a IA, um que pergunta pelo processo e um de um serviço fora da lista.

`experiencia/correr.test.ts` passa-os pela IA a sério (só a parte da IA: não envia emails nem guarda nada), aplica verificações automáticas a cada rascunho e escreve um relatório com os rascunhos, o que falhou e o custo.

- **No GitHub:** corre sozinho em cada push para um ramo `automacao/**` que mexa nas instruções da IA (`src/ia.ts`, `src/atelier.ts`, `src/negocios.ts`) ou nos pedidos (`.github/workflows/experiencia-pedidos.yml`). Precisa do segredo `ANTHROPIC_API_KEY` no repositório. O relatório fica no resumo da execução.
- **No computador:** com `ANTHROPIC_API_KEY` no ambiente, `npx vitest run --config automacoes/resposta-pedidos/experiencia/vitest.config.ts` (na raiz). O relatório fica em `experiencia/resultado.md`.

As verificações automáticas só medem o que se consegue medir (número de perguntas, preços, "você", tamanho). O tom tem de ser lido por uma pessoa.

## O que ainda não foi verificado

- **Fora do computador.** A 09/12/2026 correu de ponta a ponta com `wrangler dev` (IA, Resend e página de revisão a sério, com pedidos inventados). Falta repetir no endereço publicado.
- **A qualidade das respostas.** Só se vê com pedidos reais; a referência é a resposta de exemplo em `src/atelier.ts`, que ainda não foi validada por um arquiteto.
- **RGPD.** A frase do formulário é um rascunho. Falta o acordo escrito com o atelier e a política de privacidade.

## Fica para depois

Ler a caixa de email do atelier, WhatsApp, envio automático sem aprovação, marcar a chamada numa agenda, follow-up a quem não respondeu, um painel de pedidos.

O Turnstile é verificado no servidor quando `TURNSTILE_SECRET` existe, e o formulário da demonstração mostra o widget quando há também `TURNSTILE_SITEKEY`. No site de um cliente, o widget entra no formulário dele, com as chaves dele.
